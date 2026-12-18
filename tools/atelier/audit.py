"""Audit all authoring and runtime copies. Report geometric and UV degeneracy separately."""

from pathlib import Path
import numpy as np, hashlib, struct, json, sys


def unpack(file):
    d = file.read_bytes()
    ln = struct.unpack_from("<I", d, 12)[0]
    g = json.loads(d[20 : 20 + ln])

    def read(i):
        a = g["accessors"][i]
        v = g["bufferViews"][a["bufferView"]]
        ty = {5121: "u1", 5123: "<u2", 5125: "<u4", 5126: "<f4"}[a["componentType"]]
        width = {"VEC2": 2, "VEC3": 3, "VEC4": 4, "SCALAR": 1}[a["type"]]
        return np.ndarray(
            (a["count"], width),
            ty,
            buffer=d,
            offset=28 + ln + v.get("byteOffset", 0) + a.get("byteOffset", 0),
            strides=(
                v.get("byteStride", width * np.dtype(ty).itemsize),
                np.dtype(ty).itemsize,
            ),
        )

    return g, read


def audit(file):
    g, read = unpack(file)
    stats = dict(
        name=file.name,
        source=g["asset"].get("generator"),
        materials=len(g.get("materials", [])),
        images=len(g.get("images", [])),
        bones=len(g.get("skins", [{"joints": []}])[0]["joints"]),
        clips=[a.get("name") for a in g.get("animations", [])],
        triangles=0,
        vertices=0,
        degenerate=0,
        trianglesWithUV=0,
        zeroWeights=0,
        morphs=[],
        draws=0,
    )
    for mesh in g["meshes"]:
        stats["morphs"] += mesh.get("extras", {}).get("targetNames", [])
        for p in mesh["primitives"]:
            attr = p["attributes"]
            v = read(attr["POSITION"])
            tri = (
                read(p["indices"]).reshape(-1, 3)
                if "indices" in p
                else np.arange(len(v)).reshape(-1, 3)
            )
            assert np.isfinite(v).all() and tri.max() < len(v)
            a, b, c = v[tri].transpose(1, 0, 2)
            stats["degenerate"] += int(
                (np.linalg.norm(np.cross(a - b, c - b), axis=1) < 1.0e-12).sum()
            )
            if "TEXCOORD_0" in attr:
                a, b, c = read(attr["TEXCOORD_0"])[tri].transpose(1, 0, 2)
                s, t = a - b, c - b
                stats["trianglesWithUV"] += int(
                    (abs(s[:, 0] * t[:, 1] - s[:, 1] * t[:, 0]) > 1e-12).sum()
                )
            if "WEIGHTS_0" in attr:
                w = read(attr["WEIGHTS_0"])
                stats["zeroWeights"] += int((w.sum(axis=1) < 0.001).sum())
                assert read(attr["JOINTS_0"]).max() < stats["bones"]
            stats["triangles"] += len(tri)
            stats["vertices"] += len(v)
            stats["draws"] += 1
    return stats


if __name__ == "__main__":
    files = [
        p
        for p in Path(".").rglob("*")
        if p.suffix.lower() in {".blend", ".vrm", ".glb", ".gltf", ".fbx"}
        and p.is_file()
    ]
    catalog = {str(p): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    models = [
        audit(f)
        for f in sorted(files)
        if f.as_posix().startswith("public/people/") and f.suffix == ".glb"
    ]
    for m in models:
        print(
            *[
                m[k]
                for k in (
                    "name",
                    "vertices",
                    "triangles",
                    "trianglesWithUV",
                    "degenerate",
                    "zeroWeights",
                    "draws",
                    "bones",
                    "images",
                )
            ]
        )
    Path("artifacts/atelier/" + sys.argv[1] + ".json").write_text(
        json.dumps(dict(catalog=catalog, models=models), indent=2)
    )
