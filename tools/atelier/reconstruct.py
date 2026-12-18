"""Local-only ComfyUI inference, no HTTP service, custom nodes, cloud API or package changes."""

import sys, time, hashlib, json, os
from pathlib import Path
from PIL import Image
import numpy as np
import torch
import nodes, folder_paths
from comfy_extras.nodes_video_model import ImageOnlyCheckpointLoader
from comfy_extras.nodes_model_advanced import ModelSamplingAuraFlow
from comfy_extras.nodes_flux import FluxGuidance
from comfy_extras.nodes_hunyuan3d import (
    Hunyuan3Dv2ConditioningMultiView,
    EmptyLatentHunyuan3Dv2,
    VAEDecodeHunyuan3D,
    VoxelToMesh,
)
from comfy_extras.nodes_save_3d import mesh_item_to_glb_bytes

base = Path("artifacts/atelier").resolve()
ckpt = base / "model/hunyuan3d-dit-v2-mv-turbo_fp16.safetensors"
folder_paths.add_model_folder_path("checkpoints", str(ckpt.parent), is_default=True)
out = base / "generated"
out.mkdir(exist_ok=True)
sha = "172d7a989b99f66af760da0080d8c6f6350c72609536cf0c55b87a4afa574e45"


def digest(path):
    with path.open("rb") as f:
        return hashlib.file_digest(f, "sha256").hexdigest()


assert digest(ckpt) == sha
start = time.monotonic()
views = ["front", "left", "back"]
res = int(os.environ.get("XIANG_GRID", 352))
seed = 528364197559477
meta = dict(
    torch=torch.__version__,
    gpu=torch.cuda.get_device_name(0),
    checkpoint=sha,
    seed=seed,
    resolution=res,
    inputs={v: digest(base / f"ref/{v}-input.png") for v in views},
)
print(meta, flush=True)
with torch.inference_mode():
    model, clip, vae = ImageOnlyCheckpointLoader().load_checkpoint(ckpt.name)

    def encode(v):
        rgb = (
            np.array(Image.open(base / f"ref/{v}-input.png").convert("RGB"), np.float32)
            / 255.0
        )
        return nodes.CLIPVisionEncode().encode(
            clip, torch.from_numpy(rgb)[None], "none"
        )[0]

    condition = Hunyuan3Dv2ConditioningMultiView.execute(
        **{v: encode(v) for v in views}
    )
    pos = FluxGuidance.execute(condition[0], 3.5)[0]
    flow = ModelSamplingAuraFlow().patch_aura(model, 1.0)[0]
    latent = EmptyLatentHunyuan3Dv2.execute(3072, 1)[0]
    f = out / "latent.pt"
    key = hashlib.sha256(json.dumps(meta, sort_keys=True).encode()).hexdigest()
    if f.exists() and (out / "latent.key").read_text() == key:
        samples = torch.load(f, weights_only=True)
    else:
        samples = nodes.common_ksampler(
            flow, seed, 20, 4, "euler", "normal", pos, condition[1], latent, denoise=1
        )[0]
        torch.save(samples, f)
        (out / "latent.key").write_text(key)
    print("Decoding geometry", flush=True)
    volume = VAEDecodeHunyuan3D.execute(vae, samples, 8000, res)[0]
    mesh = VoxelToMesh.execute(volume, "surface net", 0.60)[0]
    glb = mesh_item_to_glb_bytes(mesh, 0, {})
    (out / "hunyuan.glb").write_bytes(glb)
    meta.update(
        seconds=time.monotonic() - start,
        peakTorchMiB=torch.cuda.max_memory_allocated() / 1048576,
        vertices=len(mesh.vertices[0]),
        triangles=len(mesh.faces[0]),
        sha256=digest(out / "hunyuan.glb"),
    )
    print(meta)
    (out / "inference.json").write_text(json.dumps(meta, indent=2))
