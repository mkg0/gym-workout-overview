# Step 1 of 2 in rebuilding ../../body.js. Runs inside Blender (tested with 5.1), no window needed.
#
# Renders the Écorché 3D model from the front and from the back as flat images: one where every
# structure has its own colour ("id") and one with the model's tissue colours ("tint", which tells
# muscle belly from tendon). trace.py turns those images into outlines. A last pass renders the
# model in plain white under soft light ("shade"), which becomes the shading layer in ../../img/.
#
# Get the model (CC BY-SA 4.0) from https://github.com/Charleeh/ecorche:
#   model/ecorche.glb and model/ecorche.structures.json
# Then:
#   blender --background --factory-startup --python bake.py -- ecorche.glb outdir
#   python3 trace.py outdir ecorche.structures.json ../../body.js
import bpy, sys, re, json, math
from mathutils import Vector
glb, out = sys.argv[sys.argv.index('--') + 1:][:2]
UNITS_H, TOP, BOTTOM, W_UNITS, PX = 445, 8, 434, 200, 8      # figure box in body.js units; pixels per unit

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
objs = sorted((o for o in bpy.context.scene.objects if o.type == 'MESH'), key=lambda o: o.name)
lo = Vector((1e9,) * 3); hi = Vector((-1e9,) * 3)
for o in objs:
    for c in o.bound_box:
        w = o.matrix_world @ Vector(c)
        lo = Vector(map(min, lo, w)); hi = Vector(map(max, hi, w))
m_per_unit = (hi.z - lo.z) / (BOTTOM - TOP)

LEVELS = 9
def id_colour(i):
    i += 1
    return tuple(((i // LEVELS ** k) % LEVELS) / (LEVELS - 1) for k in range(3)) + (1,)
for i, o in enumerate(objs):
    o.color = id_colour(i)
json.dump({'names': [o.name for o in objs], 'levels': LEVELS, 'px': PX}, open(f'{out}/objects.json', 'w'))

sc = bpy.context.scene
sc.render.engine = 'BLENDER_WORKBENCH'
sh = sc.display.shading
sh.light = 'FLAT'; sh.show_cavity = False; sh.show_shadows = False; sh.show_object_outline = False
sh.show_specular_highlight = False; sh.show_backface_culling = False
sc.display.render_aa = 'OFF'
sc.render.dither_intensity = 0
sc.view_settings.view_transform = 'Raw'
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '8'
sc.render.resolution_x = W_UNITS * PX; sc.render.resolution_y = UNITS_H * PX; sc.render.resolution_percentage = 100
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.type = 'ORTHO'; cam.data.ortho_scale = UNITS_H * m_per_unit; cam.data.clip_end = 50
cz = lo.z + (BOTTOM - UNITS_H / 2) * m_per_unit

PASSES = {
    'main': None,
    # Extra passes with structures hidden, for what lies under the sheets of tendon that cover
    # the abs (front) and the lower back (back).
    'abs': r'oblique|transversus abdominis',
    'lowback': r'latissimus dorsi|trapezius|thoracolumbar|serratus posterior|rhomboid',
}
for name, hide in PASSES.items():
    for o in objs:
        o.hide_render = bool(hide and re.search(hide, o.name, re.I))
    for view, y, rz in (('front', -5, 0), ('back', 5, math.pi)):
        if (name, view) in (('abs', 'back'), ('lowback', 'front')): continue
        cam.location = (0, y, cz); cam.rotation_euler = (math.pi / 2, 0, rz)
        for mode in ('OBJECT', 'VERTEX'):
            sh.color_type = mode
            sc.render.filepath = f'{out}/{name}-{view}-{"id" if mode == "OBJECT" else "tint"}.png'
            bpy.ops.render.render(write_still=True)
# Shading pass: the whole model in plain white under soft studio light, for the layer that gives
# the flat colours their form. Same camera, so it lines up with the outlines.
for o in objs: o.hide_render = False
sh.light = 'STUDIO'; sh.color_type = 'SINGLE'; sh.single_color = (1, 1, 1)
sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.cavity_ridge_factor = 0.6; sh.cavity_valley_factor = 1.6
sh.curvature_ridge_factor = 0.6; sh.curvature_valley_factor = 1.2
sh.show_specular_highlight = False
sc.display.render_aa = '16'
sc.view_settings.view_transform = 'Standard'
sc.render.resolution_percentage = 50
for view, y, rz in (('front', -5, 0), ('back', 5, math.pi)):
    cam.location = (0, y, cz); cam.rotation_euler = (math.pi / 2, 0, rz)
    sc.render.filepath = f'{out}/shade-{view}.png'
    bpy.ops.render.render(write_still=True)
print('BAKED', len(objs), 'objects; m/unit', m_per_unit, 'x', lo.x, hi.x)
