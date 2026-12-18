"""Parametric retopology over a registered 3D guide. Author coordinates in turnaround pixels, +Z forward."""

import sys, json, struct, math
from pathlib import Path
from functools import lru_cache
from collections import defaultdict
import numpy as np
from scipy.interpolate import CubicSpline, PchipInterpolator
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from math import sin, cos, pi, exp, sqrt

sys.path[:0] = [str(Path(__file__).parent), str(Path("tools").resolve())]
import people as mh
from audit import unpack

A = Path("artifacts/atelier")
G = A / "generated"
V = np.asarray


def norm(a):
    return a / np.maximum(np.linalg.norm(a, axis=-1, keepdims=True), 1e-9)


@lru_cache(None)
def color(x):
    return (np.frombuffer(bytes.fromhex(x), dtype=np.uint8) / 255.0) ** 2.2


def mix(a, b, t):
    return a + (b - a) * t


def blend(a, b, t):
    t = min(1.0, max(0.0, t))
    t = t * t * (3 - 2 * t)
    return {a: 1 - t, b: t}


def curve(ctrl, n):
    return CubicSpline(np.arange(len(ctrl)), ctrl, bc_type="natural")(
        np.linspace(0, len(ctrl) - 1, n)
    )


def source(f):
    v = np.array(mh.V)
    for l in mh.get(
        "targets/macrodetails/asian-" + ("female" if f else "male") + "-young.target"
    ).splitlines():
        a = l.split()
        if len(a) == 4 and a[0].isdigit():
            v[int(a[0])] += V(a[1:], float)
    body = np.unique(mh.faces["body"])
    v[:, 1] -= v[body, 1].min()
    v *= (1.69 if f else 1.78) / v[body, 1].max()
    h = {k: v[mh.rig["joints"][b["head"]]].mean(0) for k, b in mh.rig["bones"].items()}
    return v, h


def wrist_map(s, h):
    key = ".L" if s > 0 else ".R"
    wrist = h["wrist" + key]
    forward = norm(h["finger3-1" + key] - wrist)
    inward = norm(h["finger2-1" + key] - h["finger5-1" + key])
    normal = norm(np.cross(inward, forward))
    inward = np.cross(forward, normal)
    tangent = norm(V([s * 0.49, 0.81, 0.04]))
    thumb = norm(V([-s * 0.81, 0.49, 0.08]))
    out = norm(np.cross(thumb, tangent))
    thumb = np.cross(tangent, out)
    # The turnaround has an inverted vertical axis.
    mat = V([inward, forward, normal]).T @ V([thumb, tangent, -out])
    return lambda p: (p - wrist) @ mat * 525 + V([s * 187, 445, 15])


class Tailor:
    def __init__(self, design, lod):
        self.d = design
        self.idx = int(design["id"][-2:]) - 1
        self.f = self.idx % 2
        self.lod = lod
        self.unit = (1.708 if self.f else 1.792) / 986
        self.parts = defaultdict(lambda: defaultdict(list))
        self.parents = {k: b["parent"] for k, b in mh.rig["bones"].items()}
        self.base, self.orig = source(self.f)
        h = self.h = {
            k: V([x / self.unit, 1004 - y / self.unit, z / self.unit])
            for k, (x, y, z) in self.orig.items()
        }
        h.update(
            root=[0, 485, 0],
            spine05=[0, 475, 0],
            spine04=[0, 432, 0],
            spine03=[0, 390, 0],
            spine02=[0, 325, 0],
            spine01=[0, 252, 0],
            neck01=[0, 195, 0],
            head=[0, 151, 9],
        )
        for s, side in [(1, ".L"), (-1, ".R")]:
            hand = wrist_map(s, self.orig)
            for k in h:
                if k.endswith(side) and k.startswith(("finger", "metacarpal", "wrist")):
                    h[k] = hand(self.orig[k])
            for k, v in dict(
                upperarm01=[s * 72, 228, 0],
                lowerarm01=[s * 125, 343, 3],
                upperleg01=[s * 44, 490, 1],
                lowerleg01=[s * 46, 670, 15],
                foot=[s * 58, 923, -4],
                eye=[s * 21, 115, 52],
            ).items():
                h[k + side] = v
            # The base skeleton has auxiliary twists in its original rest stance.
            # Track the new elbow and knee, so retargeters see a straight bone chain.
            for start, end in [
                ("upperarm01", "lowerarm01"),
                ("lowerarm01", "wrist"),
                ("upperleg01", "lowerleg01"),
                ("lowerleg01", "foot"),
            ]:
                h[start[:-1] + "2" + side] = mix(
                    V(h[start + side]), V(h[end + side]), 0.5
                )
            for i in (2, 3):
                h["neck0" + str(i)] = mix(V(h["neck01"]), V(h["head"]), (i - 1) / 3)
            parent = "head"
            for i, y in enumerate((60, 145, 226, 301)):
                name = "tail" + str(i) + side
                self.parents[name] = parent
                h[name] = [s * (59 + 7 * i), y, -41 - 7 * i]
                parent = name
            self.parents["flap" + side] = "root"
            h["flap" + side] = [s * 54, 420, -27]
        self.names = list(h)
        self.ids = {n: i for i, n in enumerate(h)}
        self.guide = None
        if (G / "hunyuan.glb").exists() and self.f:
            g, read = unpack(G / "hunyuan.glb")
            p = read(g["meshes"][0]["primitives"][0]["attributes"]["POSITION"]).copy()
            high = p[:, 1].max()
            p *= 986 / np.ptp(p[:, 1])
            p[:, 1] = 1004 - (p[:, 1] - p[:, 1].min())
            p[:, 2] -= 32
            p[:, 0] = np.abs(p[:, 0])
            self.guide = cKDTree(p)
        self.atlas = {"Face": (0, 0), "Iris": (1, 0), "Hair": (0, 1)}

    def fit(self, P, influence):
        if self.guide is None or not influence:
            return P
        sign = np.sign(P[:, 0])
        q = P.copy()
        q[:, 0] = abs(q[:, 0])
        d, j = self.guide.query(q, k=12)
        delta = self.guide.data[j].mean(1) - q
        delta[:, 0] *= sign
        return P + delta * influence * np.exp(-((d[:, 0:1] / 10) ** 2))

    def add(
        self,
        part,
        p,
        tri,
        tint,
        weight,
        uv=None,
        keys=None,
        fit=0,
        reverse=False,
        shade=1,
    ):
        dst = self.parts[part]
        p = V(p, float).reshape(-1, 3)
        n = len(p)
        p = self.fit(p, fit)
        triangles = V(tri).reshape(-1, 3)
        dst["tri"].append(
            (triangles[:, ::-1] if reverse else triangles)
            + sum(len(x) for x in dst["pos"])
        )
        dst["pos"].append(p)
        if isinstance(tint, str):
            tint = color(tint)
        dst["color"].append(np.broadcast_to(tint, (n, 3)) * V(shade).reshape(-1, 1))
        if uv is None:
            uv = np.column_stack(
                [(0.5 + p[:, 0] / 590 + p[:, 2] / 850), p[:, 1] / 1010]
            )
        xy = self.atlas.get(part, (1, 1))
        dst["uv"].append(
            (V(xy) + 0.006 + 0.988 * np.clip(V(uv).reshape(-1, 2), 0, 1)) * 0.5
        )
        if isinstance(weight, (str, dict)):
            weight = [weight] * n
        joints = np.zeros((n, 4), np.uint16)
        ws = np.zeros((n, 4), np.float32)
        for i, w in enumerate(weight):
            if isinstance(w, str):
                joints[i, 0] = self.ids[w]
                ws[i, 0] = 1
                continue
            for j, (k, val) in enumerate(sorted(w.items(), key=lambda q: -q[1])[:4]):
                joints[i, j] = self.ids[k]
                ws[i, j] = val
        assert np.all(ws.sum(1) > 0)
        dst["j"].append(joints)
        dst["w"].append(ws / ws.sum(1, keepdims=True))
        dst["keys"].append(keys or {})

    def N(self, n):
        return max(3, int(round(n * (1, 0.545, 0.37)[self.lod])))

    def grid(self, part, P, tint, b, reverse=False, shade=1, uv=None, keys=None, fit=0):
        P = V(P, float)
        m, n, _ = P.shape
        i = (np.arange(m - 1)[:, None] * n + np.arange(n - 1)).flatten()
        # Increasing v is down on the design sheet
        tri = np.stack([i, i + n, i + 1, i + 1, i + n, i + n + 1], 1).reshape(-1, 3)
        if uv is None:
            uv = np.stack(
                np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, m)), axis=-1
            )
        if callable(b):
            b = [b(*p) for p in P.reshape(-1, 3)]
        self.add(part, P, tri, tint, b, uv, keys, fit, reverse, shade)

    def seam(self, path, r, col, b, part="Metal", count=6, ref=(0, 0, 1), smooth=False):
        p = V(path, float)
        if smooth:
            p = curve(p, self.N(4 * len(p)))
        d = norm(np.gradient(p, axis=0))
        u = norm(np.cross(d, ref))
        v = np.cross(u, d)
        a = np.linspace(-pi, pi, self.N(count) + 1)
        pp = p[:, None, :] + V(r).reshape(-1, 1, 1) * (
            u[:, None, :] * np.sin(a)[None, :, None]
            + v[:, None, :] * np.cos(a)[None, :, None]
        )
        self.grid(part, pp, col, b, reverse=False)

    def convert(self, p):
        q = (V(p) - [0, 1004, 0]) * [self.unit, -self.unit, self.unit]
        # Same transfer for vertices and all joint origins. Broader shoulders for the five male patterns.
        if not self.f:
            y = V(p)[..., 1]
            q[..., 0] *= (
                1
                + 0.158 * np.exp(-(((y - 241) / 100) ** 2))
                + 0.044 * np.exp(-(((y - 367) / 74) ** 2))
            )
        return q

    def shell(
        self,
        part,
        rows,
        col,
        b,
        n=50,
        steps=0,
        fit=0,
        warp=None,
        arc=(-pi, pi),
        shade=1,
    ):
        # panel stations: height down sheet, centre x, depth, half-width, half-depth
        if steps:
            rows = curve(rows, self.N(steps))
        t = np.linspace(*arc, self.N(n) + 1)[None, :]
        y, x, z, w, d = V(rows).T[:, :, None]
        P = np.stack(
            np.broadcast_arrays(x + w * np.sin(t), y, z + d * np.cos(t)), axis=-1
        )
        if warp:
            warp(P, t)
        self.grid(part, P, col, b, shade=shade, fit=fit)
        return P
