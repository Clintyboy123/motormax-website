import bpy, collections, os, sys
OUT = '/Volumes/Zet/Work/WEBSITES TO DO/MOTORMAX/site/assets/car'
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SCALE = float(argv[0]) if argv else 1.0
# how much of each material's geometry to keep (collapse decimation, by the object's main material)
KEEP = {
  'Brake Disc': 0.03, 'Brakes': 0.15, 'Rubber': 0.22,
  'Leather White': 0.3, 'Matte Plastic Interior': 0.18, 'Satin Interior': 0.2, 'Alcantara White': 0.25,
  'Carbon Fiber Interior': 0.25, 'Leather Black': 0.4, 'Satin Interior Dark': 0.3,
  'Satin Metallic': 0.35, 'Matte Plastic': 0.35, 'Rims 2': 0.4, 'Glossy Plastic': 0.35,
  'Satin Metallic Red': 0.4, 'Carbon Fiber Glossy': 0.5, 'Aluminum': 0.5,
}
for n in ('MM_ShadowCatcher', 'MM_Cam', 'MM_CamPivot'):
    o = bpy.data.objects.get(n)
    if o: bpy.data.objects.remove(o, do_unlink=True)
root = bpy.data.objects['Mercedes-Benz S-Class W223 Brabus']
root.animation_data_clear(); root.rotation_euler = (0, 0, 0)
before = after = 0
for o in bpy.data.objects:
    if o.type != 'MESH': continue
    me = o.data; me.calc_loop_triangles(); t = len(me.loop_triangles); before += t
    mats = [s.material.name if s.material else '-' for s in o.material_slots]
    c = collections.Counter(mats[lt.material_index] if lt.material_index < len(mats) else '-' for lt in me.loop_triangles)
    main = c.most_common(1)[0][0] if c else '-'
    r = min(1.0, KEEP.get(main, 1.0) * SCALE)
    if t > 2000 and r < 0.999:
        m = o.modifiers.new('web_decimate', 'DECIMATE'); m.ratio = r; m.use_collapse_triangulate = True
        after += int(t * r)
    else:
        after += t
print('TRIS before', before, 'after approx', after)
# bake the decimation in and join everything into one object: the GLB then holds one primitive per material
# (~50) instead of 470 meshes, so the browser doesn't have to merge them on the main thread at load
bpy.ops.object.select_all(action='DESELECT')
meshes = [o for o in bpy.data.objects if o.type == 'MESH']
for o in meshes: o.select_set(True)
bpy.context.view_layer.objects.active = meshes[0]
bpy.ops.object.make_single_user(object=True, obdata=True)
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
joined = bpy.context.view_layer.objects.active
joined.name = 'MotorMax_Car'
print('JOINED', joined.name, len(joined.material_slots), 'materials')
for img in bpy.data.images:
    if img.size[0] > 1024 or img.size[1] > 1024:
        k = 1024 / max(img.size); img.scale(max(1, int(img.size[0] * k)), max(1, int(img.size[1] * k)))
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, 'motormax-car.glb'), export_format='GLB',
    export_apply=True, export_cameras=False, export_lights=False, export_animations=False,
    export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=6,
    export_draco_position_quantization=14, export_draco_normal_quantization=10, export_draco_texcoord_quantization=12,
    export_image_format='WEBP')
# the folder's HDRI, cut down for the web (lighting and reflections only, never shown as a background)
env = bpy.data.images.load('/Volumes/Zet/Work/WEBSITES TO DO/MOTORMAX/pretoria_gardens_4k.exr')
env.scale(1024, 512)
env.filepath_raw = os.path.join(OUT, 'pretoria-gardens-1k.hdr'); env.file_format = 'HDR'; env.save()
print('DONE')
