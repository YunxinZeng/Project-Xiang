"""Run in Blender with -b --factory-startup -P tools/atelier/studio.py -- cs10 face ..."""

import bpy, sys, json, math
from mathutils import Vector
from math import sin, cos, pi
from pathlib import Path

a = Path("artifacts/atelier").resolve()
args = sys.argv[sys.argv.index("--") + 1 :]
name = args[0]
lod = "mobile" if "mobile" in args else "pc"
out = a / "studio" / name
out.mkdir(exist_ok=True, parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 30
if "vrm" in args:
    lod = "vrm"
    bpy.ops.preferences.addon_enable(module="io_scene_vrm")
    assert bpy.ops.import_scene.vrm(
        filepath=str(a / lod / (name + ".vrm")), use_addon_preferences=False
    ) == {"FINISHED"}
else:
    bpy.ops.import_scene.gltf(
        filepath=str(a / lod / (name + ".glb")),
        merge_vertices=False,
        bone_heuristic="BLENDER",
        import_pack_images=True,
    )
arm = next(o for o in scene.objects if o.type == "ARMATURE")
print("Rig", len(arm.data.bones), "actions", [i.name for i in bpy.data.actions])
for ob in list(scene.objects):
    if ob.animation_data:
        ob.animation_data.action = None
    if ob.type == "MESH":
        print(ob.name, len(ob.data.vertices), ob.data.uv_layers.keys())
        # Tangent basis imported from glTF is kept, retain flat color under glancing light.
        for polygon in ob.data.polygons:
            polygon.use_smooth = True
        for m in ob.data.materials:
            nt = m.node_tree
            pr = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
            base = pr.inputs["Base Color"]
            if base.links:
                nt.links.new(base.links[0].from_socket, pr.inputs["Emission Color"])
            pr.inputs["Emission Strength"].default_value = (
                0.24 if ob.name in ("Face", "Skin", "Iris", "Hair") else 0.12
            )
            pr.inputs["Specular IOR Level"].default_value = (
                0.17 if ob.name not in ("Metal", "Iris") else 0.35
            )
for p in arm.pose.bones:
    p.matrix_basis.identity()
arm.data.pose_position = "REST"
scene.render.engine = "CYCLES"
scene.cycles.samples = 8 if "proof" in args else 20
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 3
prefs = bpy.context.preferences.addons["cycles"].preferences
prefs.compute_device_type = "OPTIX"
prefs.get_devices()
for d in prefs.devices:
    d.use = d.type == "OPTIX"
if any(d.use for d in prefs.devices):
    scene.cycles.device = "GPU"
print("Device", scene.cycles.device, [(d.name, d.type) for d in prefs.devices if d.use])
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
world = bpy.data.worlds.new("Porcelain")
scene.world = world
world.use_nodes = True
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.68, 0.71, 0.85, 1)
bg.inputs[1].default_value = 0.43


def card(title, where, power, width, color):
    bpy.ops.object.light_add(type="AREA", location=where)
    l = bpy.context.object
    l.name = title
    l.data.energy = power
    l.data.shape = "DISK"
    l.data.size = width
    l.data.color = color
    l.rotation_euler = (
        (Vector((0, 0, 1.07)) - l.location).to_track_quat("-Z", "Y").to_euler()
    )


card("Key", (-2.5, -3.4, 4.5), 160, 4, (1, 0.89, 0.86))
card("Fill", (2, -3, 1.9), 88, 3.6, (0.85, 0.92, 1))
card("Rim", (1, 1.5, 2.9), 122, 2.6, (0.78, 0.84, 1))
bpy.ops.object.camera_add()
cam = bpy.context.object
scene.camera = cam
cam.data.type = "ORTHO"


def aim(yaw, target, height, w, h):
    theta = yaw * pi / 180
    cam.location = Vector(target) + Vector((sin(theta), -cos(theta), 0)) * 4
    cam.rotation_euler = (
        (Vector(target) - cam.location).to_track_quat("-Z", "Y").to_euler()
    )
    cam.data.ortho_scale = height * max(1, w / h)
    scene.render.resolution_x = w
    scene.render.resolution_y = h


def guides():
    coll = bpy.data.collections.new("Reference • orthographic / hidden")
    scene.collection.children.link(coll)
    for label, angle, loc in [
        ("front", 0, (0, 0.65, 0.858)),
        ("back", pi, (0, -0.65, 0.858)),
        ("left", pi / 2, (-0.65, 0, 0.858)),
        ("details", 0, (1.35, 0.65, 0.91)),
    ]:
        obj = bpy.data.objects.new(label, None)
        coll.objects.link(obj)
        obj.empty_display_type = "IMAGE"
        obj.data = bpy.data.images.load(str(a / "ref" / (label + ".png")))
        obj.empty_display_size = 1.94
        obj.rotation_euler = (pi / 2, 0, angle)
        obj.location = loc
        obj.color[3] = 0.54
        obj.use_empty_image_alpha = True
    with bpy.data.libraries.load(str(a / "generated/reference.blend")) as (
        data,
        targets,
    ):
        targets.objects = [x for x in data.objects if x.startswith("Reconstruction")]
    for obj in targets.objects:
        coll.objects.link(obj)
    coll.hide_render = True
    coll.hide_viewport = True


def shot(label, yaw, target, height, w, h):
    if label not in args and "all" not in args:
        return
    if "proof" in args:
        w = w // 2
        h = h // 2
    aim(yaw, target, height, w, h)
    scene.render.filepath = str(out / (lod + "-" + label + ".png"))
    bpy.ops.render.render(write_still=True)


scale = 1 if int(name[-2:]) % 2 == 0 else 1.792 / 1.708
if "save" in args and lod == "pc":
    if name == "cs10":
        guides()
    aim(0, (0, 0, 0.865 * scale), 1.89 * scale, 900, 1500)
    bpy.ops.object.select_all(action="DESELECT")
    bpy.context.view_layer.objects.active = arm
    arm.select_set(True)
    arm.data.pose_position = "POSE"
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(out / (name + ".blend")), compress=True)
    arm.data.pose_position = "REST"
shot("rig", 0, (0, 0, 0.858 * scale), 1.84 * scale, 1550, 1440)
shot("face", 0, (0, -0.06, 1.545 * scale), 0.34, 1080, 1080)
shot("front", 0, (0, 0, 0.858 * scale), 1.84 * scale, 1000, 1680)
shot("angle", 45, (0, 0, 0.858 * scale), 1.84 * scale, 1000, 1680)
shot("side", 90, (0, 0, 0.858 * scale), 1.84 * scale, 1000, 1680)
shot("back", 180, (0, 0, 0.858 * scale), 1.84 * scale, 1000, 1680)
shot("hair", 148, (0, 0, 1.384 * scale), 0.73, 1080, 1350)
shot("hand", 21, (0.352, -0.037, 0.917), 0.275, 960, 1080)
shot("costume", 21, (0, -0.09, 1.158), 0.68, 1080, 1350)
shot("boots", 52, (0, -0.04, 0.155), 0.356, 1080, 960)
