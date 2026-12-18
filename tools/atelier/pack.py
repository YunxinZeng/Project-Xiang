import sys, os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from loom import *
from portrait import visage, hairstyle
from tailoring import apparel
from pigment import bake
from audit import audit
from scipy.spatial.transform import Rotation
import os

# Linear roughness, metalness and normal gain
PBR = {
    "Face": (0.82, 0, 0),
    "Skin": (0.76, 0, 0),
    "Cornea": (0.37, 0, 0),
    "Iris": (0.26, 0.09, 0),
    "Hair": (0.51, 0.04, 0.68),
    "Metal": (0.29, 0.72, 0.16),
    "Leather": (0.54, 0.08, 0.48),
    "Weave": (0.83, 0, 0.8),
    "Uniform": (0.78, 0, 0.7),
    "Ribbon": (0.57, 0.12, 0.37),
}


def animate(g, t, add):
    g["animations"] = []
    for name, period in [
        ("Idle", 3.6),
        ("Walk", 0.87),
        ("Run", 0.56),
        ("Turn", 0.65),
        ("Jump", 0.69),
        ("Crouch", 0.54),
        ("Enter", 0.67),
        ("Exit", 0.67),
        ("Drive", 2.2),
        ("Phone", 1.3),
        ("Reach", 1.1),
    ]:
        frames = 25
        times = np.linspace(0, period, frames)
        time = add(times, "SCALAR")
        seq = dict(name=name, channels=[], samplers=[])
        tracks = defaultdict(list)
        moved = []
        for frame in range(frames):
            q = frame / (frames - 1)
            a = q * 2 * pi
            w = 1 if name in ["Walk", "Run"] else 0
            run = int(name == "Run")
            r = q * q * (3 - 2 * q)
            seated = {"Drive": 1, "Enter": r, "Exit": 1 - r}.get(name, 0)
            bend = r if name == "Crouch" else 0
            jump = sin(q * pi) if name == "Jump" else 0
            reach = sin(q * pi) ** 2 if name in ("Reach", "Phone") else 0
            moved.append(
                t.convert(t.h["root"])
                + [
                    0,
                    0.005 * sin(a)
                    - 0.026 * w * sin(a) ** 2
                    - 0.32 * bend
                    + 0.31 * jump
                    - 0.37 * seated,
                    0,
                ]
            )
            tracks["spine03"].append(
                [
                    0.045 + 0.16 * run + 0.26 * bend + 0.08 * seated,
                    0.105 * w * sin(a) + (0.55 * sin(pi * q) if name == "Turn" else 0),
                    0.018 * sin(a),
                ]
            )
            tracks["head"].append([-0.04 + 0.32 * reach, 0.06 * sin(a), 0])
            for s, suf in ((1, ".L"), (-1, ".R")):
                swing = w * s * sin(a)
                knee = w * max(0, -s * cos(a))
                tracks["upperleg01" + suf].append(
                    [
                        -0.065
                        - swing * (0.51 + 0.28 * run)
                        - 0.96 * bend
                        - 0.62 * jump
                        - 1.36 * seated,
                        0,
                        -0.022 * s,
                    ]
                )
                tracks["lowerleg01" + suf].append(
                    [
                        0.116
                        + 1.86 * bend
                        + knee * (0.58 + 0.55 * run)
                        + 0.94 * jump
                        + 1.19 * seated,
                        0,
                        0,
                    ]
                )
                tracks["foot" + suf].append(
                    [-0.055 - 0.85 * bend - 0.28 * knee + 0.26 * seated, 0, 0]
                )
                active = reach if s == -1 else 0
                tracks["upperarm01" + suf].append(
                    [
                        0.12
                        + swing * (0.44 + 0.31 * run)
                        - 1.04 * seated
                        - 1.04 * active,
                        0.08 * s,
                        -0.312 * s,
                    ]
                )
                tracks["lowerarm01" + suf].append(
                    [
                        -0.21
                        - 0.74 * run
                        - 0.36 * seated
                        - (1.14 if name == "Phone" else 0.15) * active,
                        0.12 * s,
                        0,
                    ]
                )
                for j in range(4):
                    tracks["tail" + str(j) + suf].append(
                        [
                            0.028 * (1 + w) * sin(a - j * 0.58) + 0.055 * w,
                            0.01 * cos(a),
                            0.026 * s * sin(a - 0.4 * j),
                        ]
                    )
                tracks["flap" + suf].append(
                    [-0.21 * swing - 0.67 * seated - 0.36 * bend, 0, 0.034 * s * w]
                )
        for bone, data in list(tracks.items()) + [("root", moved)]:
            move = bone == "root"
            val = V(data) if move else Rotation.from_euler("XYZ", data).as_quat()
            seq["channels"].append(
                dict(
                    sampler=len(seq["samplers"]),
                    target=dict(
                        node=t.ids[bone], path="translation" if move else "rotation"
                    ),
                )
            )
            seq["samplers"].append(
                dict(
                    input=time,
                    output=add(val, "VEC3" if move else "VEC4"),
                    interpolation="LINEAR",
                )
            )
        g["animations"].append(seq)


def save(t, folder):
    g = dict(
        asset=dict(
            version="2.0", generator="Xiang Atelier / MakeHuman CC0 " + mh.revision
        ),
        scene=0,
        scenes=[dict(nodes=[t.ids["root"]])],
        nodes=[],
        meshes=[],
        accessors=[],
        bufferViews=[],
        materials=[],
        images=[],
        textures=[],
    )
    raw = bytearray()

    def view(buf):
        g["bufferViews"].append(
            dict(buffer=0, byteLength=len(buf), byteOffset=len(raw))
        )
        raw.extend(buf + b"\0" * (-len(buf) % 4))
        return len(g["bufferViews"]) - 1

    def add(a, typ="VEC3", dt=5126):
        v = V(a, dtype={5126: "<f4", 5123: "<u2", 5125: "<u4", 5121: "u1"}[dt])
        assert (
            np.isfinite(v).all()
            and v.size == len(v) * dict(SCALAR=1, VEC2=2, VEC3=3, VEC4=4, MAT4=16)[typ]
        )
        entry = dict(
            bufferView=view(v.tobytes()), componentType=dt, count=len(v), type=typ
        )
        if typ in ["VEC3", "SCALAR"]:
            entry.update(
                min=v.min(0).reshape(-1).tolist(), max=v.max(0).reshape(-1).tolist()
            )
        g["accessors"].append(entry)
        return len(g["accessors"]) - 1

    ib = []
    for n in t.names:
        pos = t.convert(t.h[n])
        par = t.parents[n]
        node = dict(
            name=n.replace(".", "_"),
            translation=(pos - (t.convert(t.h[par]) if par else 0)).tolist(),
        )
        kids = [j for j, k in enumerate(t.names) if t.parents[k] == n]
        if kids:
            node["children"] = kids
        m = np.eye(4)
        m[3, :3] = -pos
        ib.append(m)
        g["nodes"].append(node)
    g["skins"] = [
        dict(
            joints=list(range(len(t.h))),
            inverseBindMatrices=add(ib, "MAT4"),
            skeleton=t.ids["root"],
        )
    ]
    tex = 4096 if not t.lod else 1024
    for name in ["base" + str(tex), "normal", "orm"]:
        g["textures"].append(dict(source=len(g["images"])))
        g["images"].append(
            dict(
                name=name,
                mimeType="image/png",
                bufferView=view((G / (name + ".png")).read_bytes()),
            )
        )
    for name, parts in t.parts.items():
        p = t.convert(np.vstack(parts["pos"]))
        tri = np.vstack(parts["tri"])
        a, b, c = p[tri].transpose(1, 0, 2)
        n = np.cross(b - a, c - a)
        good = np.linalg.norm(n, axis=1) > 1.1e-12
        normal = np.zeros_like(p)
        for j in tri.T:
            np.add.at(normal, j, norm(n))
        # Smooth regular panel seams while keeping material boundaries independent.
        _, indices = np.unique(np.round(p, 6), axis=0, return_inverse=True)
        avg = np.zeros_like(normal)
        np.add.at(avg, indices.flatten(), normal)
        normal = norm(avg[indices.flatten()])
        normal[np.linalg.norm(normal, axis=1) < 0.01] = [0, 0, 1]
        attr = dict(
            POSITION=add(p),
            NORMAL=add(normal),
            TEXCOORD_0=add(np.vstack(parts["uv"]), "VEC2"),
            COLOR_0=add(np.clip(np.vstack(parts["color"]), 0, 1)),
            WEIGHTS_0=add(np.vstack(parts["w"]), "VEC4"),
            JOINTS_0=add(
                np.where(np.vstack(parts["w"]) > 0, np.vstack(parts["j"]), 0),
                "VEC4",
                5121,
            ),
        )
        mtl = len(g["materials"])
        rough, metal, detail = PBR[name]
        mat = dict(
            name="Xiang_" + name,
            doubleSided=True,
            pbrMetallicRoughness=dict(
                baseColorTexture=dict(index=0),
                metallicFactor=metal,
                roughnessFactor=rough,
                metallicRoughnessTexture=dict(index=2),
            ),
            occlusionTexture=dict(index=2, strength=0.65),
        )
        if detail:
            mat["normalTexture"] = dict(index=1, scale=detail)
            # Orthogonalize per-vertex tangent, preserving mirrored UV islands.
            ua, ub, uc = np.vstack(parts["uv"])[tri].transpose(1, 0, 2)
            ds, dt = ub - ua, uc - ua
            side = np.sign(ds[:, 0] * dt[:, 1] - dt[:, 0] * ds[:, 1])[:, None]
            T = norm(((b - a) * dt[:, 1, None] - (c - a) * ds[:, 1, None]) * side)
            B = norm(((c - a) * ds[:, 0, None] - (b - a) * dt[:, 0, None]) * side)
            tt = np.zeros_like(normal)
            bb = np.zeros_like(normal)
            for j in tri.T:
                np.add.at(tt, j, T)
                np.add.at(bb, j, B)
            v = tt - normal * np.sum(tt * normal, axis=1, keepdims=True)
            alt = np.cross(normal, np.eye(3)[np.argmin(abs(normal), axis=1)])
            tan = norm(
                np.where(np.linalg.norm(v, axis=1, keepdims=True) < 1e-7, alt, v)
            )
            parity = np.where(np.sum(np.cross(normal, tan) * bb, axis=1) < 0, -1, 1)
            attr["TANGENT"] = add(np.column_stack([tan, parity]), "VEC4")
        g["materials"].append(mat)
        primitive = dict(
            attributes=attr,
            indices=add(
                tri[good].flatten(), "SCALAR", 5125 if len(p) > 65535 else 5123
            ),
            material=mtl,
        )
        mesh = dict(name=name, primitives=[primitive])
        keys = sorted({k for targets in parts["keys"] for k in targets})
        if keys:
            mesh.update(extras=dict(targetNames=keys), weights=[0.0] * len(keys))
            primitive["targets"] = []
            for k in keys:
                delta = np.vstack(
                    [
                        d[k].reshape(-1, 3) if k in d else np.zeros_like(x)
                        for d, x in zip(parts["keys"], parts["pos"])
                    ]
                )
                primitive["targets"].append(
                    dict(POSITION=add(delta * [t.unit, -t.unit, t.unit]))
                )
        for group in [attr, *primitive.get("targets", [])]:
            for i in group.values():
                g["bufferViews"][g["accessors"][i]["bufferView"]]["target"] = 34962
        g["bufferViews"][g["accessors"][primitive["indices"]]["bufferView"]][
            "target"
        ] = 34963
        g["scenes"][0]["nodes"].append(len(g["nodes"]))
        g["nodes"].append(
            dict(
                name="Resident" if name == "Uniform" else name,
                mesh=len(g["meshes"]),
                skin=0,
            )
        )
        g["meshes"].append(mesh)
    animate(g, t, add)
    g["buffers"] = [dict(byteLength=len(raw))]
    desc = json.dumps(g, separators=(",", ":")).encode()
    desc += b" " * (-len(desc) % 4)
    output = folder / (t.d["id"] + ".glb")
    folder.mkdir(parents=True, exist_ok=True)
    output.write_bytes(
        struct.pack(
            "<4sIIII", b"glTF", 2, 28 + len(desc) + len(raw), len(desc), 0x4E4F534A
        )
        + desc
        + struct.pack("<II", len(raw), 0x004E4942)
        + raw
    )
    report = audit(output)
    print(
        output,
        report["vertices"],
        report["triangles"],
        report["degenerate"],
        report["zeroWeights"],
        flush=True,
    )
    assert not report["degenerate"] and not report["zeroWeights"]


if __name__ == "__main__":
    bake()
    roster = json.loads(Path("public/content/avatars.json").read_text(encoding="utf8"))
    for d in roster:
        if d["id"] not in sys.argv and "--all" not in sys.argv:
            continue
        for lod in [0, 1] if "--lod" in sys.argv else [0]:
            t = Tailor(d, lod)
            visage(t)
            hairstyle(t)
            apparel(t)
            save(t, A / ("mobile" if lod else "pc"))
