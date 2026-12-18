"""Bake the Atelier A-pose into the VRM 1.0 T-pose. Preserve the animated GLB unchanged."""

import json, struct, sys
from pathlib import Path
import numpy as np
from scipy.spatial.transform import Rotation

sys.path.insert(0, str(Path(__file__).resolve().parent))
from audit import unpack

A = Path("artifacts/atelier")


def convert(id):
    file = A / "pc" / (id + ".glb")
    g, read = unpack(file)
    raw = file.read_bytes()
    body = bytearray(raw[28 + struct.unpack_from("<I", raw, 12)[0] :])
    nodes = g["nodes"]
    joints = g["skins"][0]["joints"]
    index = {n["name"]: i for i, n in enumerate(nodes)}
    parents = {j: i for i, n in enumerate(nodes) for j in n.get("children", [])}

    def world(i):
        p = np.asarray(nodes[i]["translation"])
        return p + world(parents[i]) if i in parents else p

    pos = np.asarray([world(i) for i in joints])
    # This exporter deliberately targets our own identity-oriented rest rig only.
    assert joints == list(range(len(joints))) and not any(
        "rotation" in n or "scale" in n for n in nodes
    )
    rot = np.tile(np.eye(3), (len(pos), 1, 1))
    translate = np.zeros_like(pos)

    def setchain(i, r, v):
        rot[i] = r
        translate[i] = v
        for child in nodes[i].get("children", []):
            setchain(child, r, v)

    humanoid = dict(
        hips="root",
        spine="spine05",
        chest="spine03",
        upperChest="spine01",
        neck="neck01",
        head="head",
    )
    springs = []
    for s, side, suffix in [(1, "left", "_L"), (-1, "right", "_R")]:
        for start, end in [("upperarm01", "lowerarm01"), ("lowerarm01", "wrist")]:
            i, j = index[start + suffix], index[end + suffix]
            origin = rot[i] @ pos[i] + translate[i]
            d = pos[j] - pos[i]
            r = Rotation.from_euler("z", -np.arctan2(s * d[1], s * d[0])).as_matrix()
            setchain(i, r, origin - r @ pos[i])
        for name, bone in dict(
            Shoulder="clavicle",
            UpperArm="upperarm01",
            LowerArm="lowerarm01",
            Hand="wrist",
            UpperLeg="upperleg01",
            LowerLeg="lowerleg01",
            Foot="foot",
        ).items():
            humanoid[side + name] = bone + suffix
        for i, name in enumerate(("Thumb", "Index", "Middle", "Ring", "Little"), 1):
            for j, phalanx in enumerate(
                (
                    "Metacarpal" if i == 1 else "Proximal",
                    "Proximal" if i == 1 else "Intermediate",
                    "Distal",
                ),
                1,
            ):
                humanoid[side + name + phalanx] = f"finger{i}-{j}" + suffix
        if id in ("cs04", "cs10") or (id in ("cs02", "cs06", "cs08") and s == 1):
            springs.append(
                dict(
                    name=side + " hair",
                    center=index["head"],
                    joints=[
                        dict(
                            node=index["tail" + str(k) + suffix],
                            hitRadius=0.018,
                            stiffness=1.45,
                            dragForce=0.56,
                            gravityPower=0.06,
                        )
                        for k in range(4)
                    ],
                )
            )
    pose = np.einsum("nij,nj->ni", rot, pos) + translate
    for j in joints:
        nodes[j]["translation"] = (
            pose[j] - (pose[parents[j]] if j in parents else 0)
        ).tolist()

    def put(i, data):
        acc = g["accessors"][i]
        view = g["bufferViews"][acc["bufferView"]]
        ofs = view.get("byteOffset", 0)
        array = np.asarray(data, "<f4")
        assert array.nbytes == view["byteLength"] and np.isfinite(array).all()
        body[ofs : ofs + array.nbytes] = array.tobytes()
        if "min" in acc:
            acc.update(min=array.min(0).tolist(), max=array.max(0).tolist())

    ib = np.tile(np.eye(4), (len(pos), 1, 1))
    ib[:, 3, :3] = -pose
    put(g["skins"][0]["inverseBindMatrices"], ib)

    def unit(p):
        return p / np.maximum(1e-10, np.linalg.norm(p, axis=1, keepdims=True))

    expressions = {}
    for i, node in enumerate(nodes):
        if "mesh" not in node:
            continue
        mesh = g["meshes"][node["mesh"]]
        for j, k in enumerate(mesh.get("extras", {}).get("targetNames", [])):
            key = {
                "Blink": "blink",
                "Smile": "happy",
                "Aa": "aa",
                "LookLeft": "lookLeft",
                "LookRight": "lookRight",
            }[k]
            expressions.setdefault(key, dict(morphTargetBinds=[]))[
                "morphTargetBinds"
            ].append(dict(node=i, index=j, weight=1.0))
        for prim in mesh["primitives"]:
            attr = prim["attributes"]
            w = read(attr["WEIGHTS_0"])
            j = read(attr["JOINTS_0"])
            r = np.einsum("ni,nijk->njk", w, rot[j])
            tr = np.einsum("ni,nij->nj", w, translate[j])

            def turn(ix):
                return np.einsum("nij,nj->ni", r, read(ix)[:, :3])

            put(attr["POSITION"], turn(attr["POSITION"]) + tr)
            n = unit(turn(attr["NORMAL"]))
            put(attr["NORMAL"], n)
            if "TANGENT" in attr:
                ix = attr["TANGENT"]
                t = turn(ix)
                put(
                    ix,
                    np.column_stack(
                        [
                            unit(t - n * np.sum(n * t, axis=1, keepdims=True)),
                            read(ix)[:, 3],
                        ]
                    ),
                )
            for m in prim.get("targets", []):
                put(m["POSITION"], turn(m["POSITION"]))
    # All animation buffers are appended by pack.py. VRM stores the neutral pose only.
    clips = g.pop("animations")
    end = min(s["input"] for anim in clips for s in anim["samplers"])
    first = g["accessors"][end]["bufferView"]
    body = body[: g["bufferViews"][first]["byteOffset"]]
    g["accessors"] = g["accessors"][:end]
    g["bufferViews"] = g["bufferViews"][:first]
    g["buffers"][0]["byteLength"] = len(body)
    meta = dict(
        name="Project Xiang / " + id,
        version="0.6.6",
        authors=["Project Xiang"],
        licenseUrl="https://vrm.dev/licenses/1.0/",
        avatarPermission="onlyAuthor",
        modification="allowModification",
        allowRedistribution=False,
    )
    ext = dict(
        specVersion="1.0",
        meta=meta,
        humanoid=dict(humanBones={k: dict(node=index[v]) for k, v in humanoid.items()}),
        expressions=dict(preset=expressions),
        lookAt=dict(type="expression", offsetFromHeadBone=[0, 0.06, 0.08]),
    )
    g["extensions"] = {"VRMC_vrm": ext}
    if springs:
        g["extensions"]["VRMC_springBone"] = dict(specVersion="1.0", springs=springs)
    g["extensionsUsed"] = list(g["extensions"])
    desc = json.dumps(g, separators=(",", ":")).encode()
    desc += b" " * (-len(desc) % 4)
    dest = A / "vrm" / (id + ".vrm")
    dest.parent.mkdir(exist_ok=True)
    dest.write_bytes(
        struct.pack(
            "<4sIIII", b"glTF", 2, 28 + len(desc) + len(body), len(desc), 0x4E4F534A
        )
        + desc
        + struct.pack("<II", len(body), 0x004E4942)
        + body
    )
    print(id, len(humanoid), len(springs), dest.stat().st_size)


if __name__ == "__main__":
    for row in json.loads(
        Path("public/content/avatars.json").read_text(encoding="utf8")
    ):
        if "--all" in sys.argv or row["id"] in sys.argv:
            convert(row["id"])
