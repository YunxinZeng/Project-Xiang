"""UV-space color, flow, pore, cavity and microsurface bake, in linear control space."""

from pathlib import Path
import numpy as np
from PIL import Image
import io

G = Path("artifacts/atelier/generated")


def bake(size=4096):
    name = G / f"base{size}.png"
    if name.exists():
        return
    h = size // 2
    v, u = (np.mgrid[:h, :h].astype(np.float32) + 0.5) / h
    x = (u - 0.5) * 124
    y = v * 162 + 16

    def gauss(x):
        return np.exp(-x * x)

    def bell(x, y):
        return gauss(x) * gauss(y)

    def mix(c, alpha):
        a[:] += (np.asarray(c, np.float32) - a) * np.clip(alpha, 0, 1)[..., None]

    img = Image.new("RGB", (size, size))

    def paste(pos):
        img.paste(Image.fromarray(np.uint8(np.clip(a + 0.5, 0, 255))), pos)

    a = np.empty((h, h, 3), np.float32)
    a[:] = [255, 228, 218]
    mix([237, 167, 165], 0.32 * gauss((y - 135) / 19))
    mix([249, 127, 144], 0.30 * bell((abs(x) - 27) / 13, (y - 130) / 8.4))
    mix([253, 150, 156], 0.35 * bell(x / 6, (y - 131) / 4))
    mix([250, 251, 246], 0.8 * bell((x + 1.35) / 1.1, (y - 130) / 1.25))
    mix([176, 79, 90], 0.5 * bell((abs(x) - 2) / 1.25, (y - 133) / 0.6))
    mix([163, 91, 111], 0.42 * bell((abs(x) - 23) / 12, (y - 108) / 5))
    mix([251, 160, 167], 0.55 * bell((abs(x) - 22) / 12, (y - 120) / 3.7))
    mix(
        [152, 83, 94],
        0.31
        * bell((abs(x) - 22) / 10, (y - 121.6 + 0.017 * (abs(x) - 21) ** 2) / 0.65),
    )
    mix([153, 113, 147], 0.45 * gauss((y - 87) / 18))
    mix([255, 244, 235], 0.38 * bell((abs(x) - 19) / 8, (y - 125) / 1.3))
    mix([237, 139, 147], 0.49 * bell(x / 9, (y - 148) / 3))
    mix([255, 252, 243], 0.81 * bell((x + 2) / 2.3, (y - 150) / 0.63))
    mix([187, 97, 104], 0.18 * bell(x / 5, (y - 153) / 1.35))
    paste((0, 0))
    x = (u - 0.5) * 2.1
    y = (v - 0.5) * 2.1
    r = np.hypot(x, y)
    q = np.arctan2(y, x)
    a[:] = [26, 23, 54]
    mix([85, 134, 213], 0.82 * gauss((r - 0.65) / 0.31))
    mix([136, 217, 255], np.clip((y + 0.22) * 1.32, 0, 1) * gauss((r - 0.69) / 0.35))
    mix(
        [197, 233, 255],
        0.43
        * gauss((r - 0.69) / 0.29)
        * (0.44 + 0.28 * np.sin(39 * q + 3 * np.sin(21 * q)) + 0.23 * np.cos(83 * q)),
    )
    mix([213, 253, 255], 0.57 * gauss((r - 0.75) / 0.04) * np.clip(y + 0.05, 0, 1))
    mix([30, 23, 62], np.clip((r - 0.82) * 8, 0, 1))
    mix([29, 20, 46], np.clip((0.45 - np.hypot(x * 1.15, y + 0.06)) * 14, 0, 1))
    mix([25, 17, 47], np.clip(-y * 1.25 + 0.03, 0, 0.84))
    mix([253, 255, 255], np.clip((0.177 - np.hypot(x + 0.36, y + 0.39)) * 50, 0, 1))
    mix([249, 255, 255], np.clip((0.075 - np.hypot(x - 0.51, y - 0.29)) * 45, 0, 1))
    mix([252, 253, 255], 0.93 * bell((x - 0.22) / 0.115, (y - 0.54) / 0.045))
    mix([211, 234, 255], 0.62 * bell((x + 0.19) / 0.095, (y + 0.24) / 0.048))
    paste((h, 0))
    # Painted anisotropic lobes aligned along continuous UV strips
    t = u + 0.012 * np.sin(v * 6.1 + u * 7) + 0.006 * np.sin(v * 11 + u * 24)
    shine = v + 0.047 * np.cos(7 * t + 1) + 0.017 * np.sin(23 * t + v * 4)
    strands = (
        0.075 * np.sin(37 * t + 3 * np.cos(10 * t))
        + 0.045 * np.sin(154 * t + v * 4)
        + 0.018 * np.sin(411 * t + np.cos(51 * t))
    )
    for blur in (size // 1000,):
        sh = 0.53 + 0.43 * np.sin(np.pi * u) ** 0.55 - 0.18 * v + strands
        sh += (
            0.13 * gauss((shine - 0.26) / 0.125)
            + 0.17 * gauss((shine - 0.32) / 0.027)
            + 0.10 * gauss((shine - 0.67) / 0.047)
        )
        sh -= 0.27 * gauss((u - 0.017) / 0.012) + 0.19 * gauss((u - 0.968) / 0.009)
        a[:] = np.stack([sh * 242 + 4, sh * 234 + 7, sh * 206 + 50], axis=-1)
    paste((0, h))
    s = (
        248
        + 2 * np.cos(702 * u + 5 * np.sin(32 * v))
        + 2 * np.sin(769 * v)
        + 2 * np.cos(736 * (v + u))
    )
    a[:] = s[..., None]
    paste((h, h))
    img.save(name, compress_level=3)
    for k in (1024,):
        img.resize((k, k), Image.Resampling.LANCZOS).save(G / f"base{k}.png")
    v, u = (np.mgrid[:512, :512].astype(np.float32) + 0.5) / 512
    weave = np.sin(2 * np.pi * (u + v) * 94) * np.cos(2 * np.pi * (v - u) * 57)
    f = np.sin(2 * np.pi * (49 * u + 4 * np.sin(2 * np.pi * v)))
    height = np.where((u < 0.5) & (v > 0.5), f, np.where((v < 0.5), 0.0, weave))
    y, x = np.gradient(height)
    n = np.stack([-0.12 * x, -0.12 * y, np.ones_like(x)], axis=-1)
    Image.fromarray(
        np.uint8(127.5 * (n / np.linalg.norm(n, axis=-1, keepdims=True) + 1))
    ).save(G / "normal.png")
    orm = np.stack(
        [0.98 - 0.04 * height**2, 0.88 + 0.105 * height, np.ones_like(x)], axis=-1
    )
    Image.fromarray(np.uint8(255 * orm)).save(G / "orm.png")


if __name__ == "__main__":
    bake()
