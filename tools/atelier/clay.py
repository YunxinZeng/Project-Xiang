import bpy, bmesh, json
from pathlib import Path
from mathutils import Vector
from math import radians

a = Path("artifacts/atelier").resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(a / "generated/hunyuan.glb"))
obj = next(o for o in bpy.context.scene.objects if o.type == "MESH")
bpy.context.view_layer.objects.active = obj
obj.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bm = bmesh.new()
bm.from_mesh(obj.data)
bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=0.00004)
bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
boundary = [e for e in bm.edges if e.is_boundary]
if boundary:
    bmesh.ops.holes_fill(bm, edges=boundary, sides=6)
print(
    "AI high poly",
    len(bm.verts),
    len(bm.faces),
    "open",
    sum(e.is_boundary for e in bm.edges),
)
bm.to_mesh(obj.data)
bm.free()
obj.name = "Reconstruction / unrigged guide"
for p in obj.data.polygons:
    p.use_smooth = True
obj.scale *= 1.71 / obj.dimensions.z
obj.location.z = -min(v.co.z for v in obj.data.vertices) * obj.scale.z
obj.select_set(True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.ops.wm.save_as_mainfile(filepath=str(a / "generated/reference.blend"))
t = bpy.context.scene
t.render.engine = "BLENDER_WORKBENCH"
t.display.shading.light = "STUDIO"
t.display.shading.show_cavity = True
t.display.shading.cavity_type = "BOTH"
t.render.resolution_x = 1000
t.render.resolution_y = 810
t.render.resolution_percentage = 100
for x, ang in [(-0.69, 0), (0.05, 90), (0.68, 180)]:
    o = obj.copy()
    t.collection.objects.link(o)
    o.location.x = x
    o.rotation_mode = "XYZ"
    o.rotation_euler.z = radians(ang)
obj.hide_render = True
bpy.ops.object.camera_add(location=(0, -5, 0.86), rotation=(radians(90), 0, 0))
cam = bpy.context.object
cam.data.type = "ORTHO"
cam.data.ortho_scale = 2.36
t.camera = cam
t.render.filepath = str(a / "clay.png")
bpy.ops.render.render(write_still=True)
