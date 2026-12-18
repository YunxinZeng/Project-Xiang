"""Headless file roundtrip check, factory settings only. Optional -- vrm needs the VRM addon."""

import sys, json, bpy
from pathlib import Path

a = Path("artifacts/atelier").resolve()
vr = "vrm" in sys.argv
kind = "vrm" if vr else "blend"
evidence = {}
if vr:
    bpy.ops.preferences.addon_enable(module="io_scene_vrm")
for row in json.loads(Path("public/content/avatars.json").read_text(encoding="utf8")):
    id = row["id"]
    if vr:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.preferences.addon_enable(module="io_scene_vrm")
        status = bpy.ops.import_scene.vrm(
            filepath=str(a / "vrm" / (id + ".vrm")), use_addon_preferences=False
        )
        assert status == {"FINISHED"}
    else:
        bpy.ops.wm.open_mainfile(filepath=str(a / "studio" / id / (id + ".blend")))
    objects = bpy.context.scene.objects
    arm = next(o for o in objects if o.type == "ARMATURE")
    meshes = [o for o in objects if o.type == "MESH" and o.find_armature() == arm]
    images = [
        i
        for i in bpy.data.images
        if i.source == "FILE" and (i.filepath or i.packed_file)
    ]
    shapes = [
        k.name
        for o in meshes
        if o.data.shape_keys
        for k in o.data.shape_keys.key_blocks[1:]
    ]
    d = dict(
        bones=len(arm.data.bones),
        meshes=len(meshes),
        actions=[x.name for x in bpy.data.actions],
        shapes=shapes,
        packed=sum(i.packed_file is not None for i in images),
        external=[i.name for i in images if not i.packed_file],
        guides=[
            o.name
            for o in objects
            if o.type == "EMPTY" or o.name.startswith("Reconstruction")
        ],
    )
    if vr:
        v = arm.data.vrm_addon_extension.vrm1
        d.update(
            hips=v.humanoid.human_bones.hips.node.bone_name,
            head=v.humanoid.human_bones.head.node.bone_name,
            blink=len(v.expressions.preset.blink.morph_target_binds),
            springs=len(arm.data.vrm_addon_extension.spring_bone1.springs),
        )
    evidence[id] = d
    print("Checked", kind, id, d, flush=True)
    (a / (kind + "-check.json")).write_text(json.dumps(evidence, indent=2))
    assert len(meshes) >= 10 and len(arm.data.bones) >= 173 and len(set(shapes)) >= 5
    if vr:
        assert d["hips"] and d["head"] and d["blink"] > 0
    else:
        assert (
            len(d["actions"]) >= 11
            and d["packed"] >= 3
            and not d["external"]
            and (id != "cs10" or len(d["guides"]) >= 5)
        )
