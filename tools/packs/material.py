"""Periodic asphalt maps made from seeded correlated mineral and binder fields. No photographs."""

from pathlib import Path
import numpy as np
from scipy.ndimage import gaussian_filter
from PIL import Image

root = Path("artifacts/packs")
for size in (2048, 4096):
    dst = root / ("xiang.road" + str(size // 1024) + "k")
    dst.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(5162)

    def noise(sigma):
        a = gaussian_filter(
            rng.standard_normal((size, size), dtype="f4"), sigma=sigma, mode="wrap"
        )
        return a / a.std()

    grain = noise(0.63 * size / 2048)
    pore = noise(1.61 * size / 2048)
    cracks = np.clip((-pore - 1.15) * 0.85, 0, 1)
    bed = noise(5 * size / 2048)
    height = grain * 0.07 + pore * 0.14 + bed * 0.06 - cracks * 0.38
    dx = (np.roll(height, 1, 1) - np.roll(height, -1, 1)) * 0.84 * size / 2048
    dz = (np.roll(height, 1, 0) - np.roll(height, -1, 0)) * 0.84 * size / 2048
    inv = (1 + dx * dx + dz * dz) ** -0.5

    def save(name, channels):
        Image.fromarray(
            np.stack([np.uint8(255 * np.clip(a, 0, 1)) for a in channels], -1)
        ).save(dst / (name + ".webp"), quality=94, method=3)

    save(
        "surface",
        [
            0.96 - cracks * 0.45,
            0.76 + 0.035 * grain + 0.025 * bed + cracks * 0.16,
            0.48 + 0.094 * grain + 0.058 * pore + 0.039 * bed,
        ],
    )
    save("normal", [0.5 + 0.5 * dx * inv, 0.5 + 0.5 * dz * inv, 0.5 + 0.5 * inv])
    print(dst, flush=True)
