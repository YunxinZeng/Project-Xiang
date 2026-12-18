"""Inspect NGX FP16 readback and produce a shared display transform for source and evaluated frames."""

from pathlib import Path
import numpy as np, json, csv
from PIL import Image

root = Path("artifacts/rtx")
summary = {}
for mode in ["probe", "sr", "dlaa"]:
    d = root / mode
    w, h, W, H, n = map(int, (d / "sequence.txt").read_text().split()[:5])
    rows = list(csv.DictReader((d / "evaluation.csv").open()))
    assert len(rows) == n
    times = np.array([float(x["evalGpuMs"]) for x in rows])
    r = summary[mode] = {
        "input": [w, h],
        "output": [W, H],
        "frames": n,
        "p50GpuMs": float(np.median(times[1:])),
        "firstGpuMs": times[0],
        "maxProcessLocalMiB": max(float(x["localProcessMiB"]) for x in rows),
        "outlierMVs": sum(int(x["invalidMotionPixels"]) for x in rows),
    }

    def display(f):
        x = np.maximum(f, 0) * 0.94
        return Image.fromarray(
            np.uint8(
                255
                * np.clip(
                    (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1
                )
                ** (1 / 2.2)
            )
        )

    def read(name, width, height):
        raw = np.fromfile(d / name, "<f2").reshape(height, width, 4)
        img = raw[:, :, :3].astype("f4")
        assert np.isfinite(img).all() and np.std(img) > 0.01
        return img

    for i in [0, n // 2, n - 1]:
        raw = read(str(i) + ".hdr", w, h)
        result = read(str(i) + ".dlss", W, H)
        if i == n - 1:
            display(raw).save(d / "input.png")
            display(result).save(d / "output.png")
            r["readbackMean"] = float(result.mean())
            a = display(raw).resize((W, H), Image.Resampling.BILINEAR)
            b = display(result)
            pair = Image.new("RGB", (1500, 706))
            for j, image in enumerate((a, b)):
                pair.paste(
                    image.crop((W // 2 - 375, H - 706, W // 2 + 375, H)), (750 * j, 0)
                )
            pair.save(d / "comparison.png")
            m = (
                np.fromfile(d / (str(i) + ".motion"), "<f2")
                .reshape(h, w, 4)
                .astype("f4")
            )
            Image.fromarray(
                np.uint8(np.clip(np.log2(1 + np.maximum(m[:, :, 2], 0)) * 22, 0, 255))
            ).save(d / "depth.png")
            Image.fromarray(
                np.uint8(np.clip(np.abs(m[:, :, 0:2]) * [w, h] * 5, 0, 255)).max(2)
            ).save(d / "motion.png")
            cls = np.clip(np.int32(m[:, :, 3] / 256), 0, 4)
            Image.fromarray(
                np.array(
                    [
                        [0, 0, 0],
                        [53, 66, 99],
                        [244, 130, 108],
                        [80, 230, 171],
                        [172, 214, 255],
                    ],
                    "u1",
                )[cls]
            ).save(d / "semantics.png")
            r["maskSamples"] = np.bincount(cls.ravel()).tolist()
        else:
            display(result).resize((720, 360)).save(d / f"check-{i}.jpg", quality=94)
    print(mode, r, flush=True)
(root / "metrics.json").write_text(json.dumps(summary, indent=2))
