"""Turntable setup for the Motor Max hero.
Run headless:  Blender -b motormax-turntable.blend --python setup_turntable.py -- [--save] [--test] [--samples N]
Car turns (root empty yaw) while the camera rig changes height/distance between the six site stations.
Frames land in render/frames/####.png (RGBA, transparent film + shadow catcher)."""
import bpy, math, sys, os

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
HERE = os.path.dirname(bpy.data.filepath)
HDRI = os.path.join(os.path.dirname(HERE), 'pretoria_gardens_4k.exr')
DENSITY = int(argv[argv.index('--density') + 1]) if '--density' in argv else 1  # 2 = 1.25° steps (289 frames)
OUT = os.path.join(HERE, 'frames' if DENSITY == 1 else f'frames_x{DENSITY}', '')
samples = int(argv[argv.index('--samples') + 1]) if '--samples' in argv else 128

# Stations: (frame index from 0, car yaw deg, camera elevation deg, distance, look-at height)
# Frames are spread in proportion to how far the car turns, so the rotation speed is even.
STATIONS = [
    (0,   -38, 7,  9.4, 0.50),   # hero 3/4 front
    (12,   -8, 3,  7.6, 0.50),   # front
    (51,   90, 5,  9.6, 0.50),   # side
    (76,  152, 11, 9.2, 0.50),   # rear 3/4
    (108, 232, 58, 10.2, 0.25),  # above
    (144, 322, 9,  9.8, 0.50),   # close
]
HDRI_ROT_DEG = float(argv[argv.index('--hdri-rot') + 1]) if '--hdri-rot' in argv else 240.0
HDRI_STRENGTH = float(argv[argv.index('--hdri-strength') + 1]) if '--hdri-strength' in argv else 1.0

sc = bpy.context.scene
root = bpy.data.objects['Mercedes-Benz S-Class W223 Brabus']

# ---------- render ----------
sc.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.refresh_devices()
for dev in prefs.devices: dev.use = dev.type == 'METAL'
sc.cycles.device = 'GPU'
sc.cycles.samples = samples
sc.cycles.use_adaptive_sampling = True
sc.cycles.adaptive_threshold = 0.015
sc.cycles.use_denoising = True
sc.cycles.denoiser = 'OPENIMAGEDENOISE'
sc.cycles.max_bounces = 12
sc.cycles.transmission_bounces = 12
sc.cycles.glossy_bounces = 6
sc.cycles.transparent_max_bounces = 16
sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = 1600, 1000, 100
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
sc.render.image_settings.color_depth = '8'
sc.view_settings.view_transform = 'AgX'
sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.filepath = OUT
sc.frame_start, sc.frame_end = 1, STATIONS[-1][0] * DENSITY + 1
sc.render.fps = 25

# ---------- world: the folder's HDRI ----------
w = sc.world
w.use_nodes = True
nt = w.node_tree
for n in list(nt.nodes): nt.nodes.remove(n)
out = nt.nodes.new('ShaderNodeOutputWorld')
bg = nt.nodes.new('ShaderNodeBackground'); bg.inputs['Strength'].default_value = HDRI_STRENGTH
env = nt.nodes.new('ShaderNodeTexEnvironment')
env.image = bpy.data.images.load(HDRI, check_existing=True)
mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[2] = math.radians(HDRI_ROT_DEG)
tc = nt.nodes.new('ShaderNodeTexCoord')
nt.links.new(tc.outputs['Generated'], mp.inputs['Vector'])
nt.links.new(mp.outputs['Vector'], env.inputs['Vector'])
nt.links.new(env.outputs['Color'], bg.inputs['Color'])
nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

# ---------- shadow catcher floor ----------
if 'MM_ShadowCatcher' not in bpy.data.objects:
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, 0))
    floor = bpy.context.active_object; floor.name = 'MM_ShadowCatcher'
else:
    floor = bpy.data.objects['MM_ShadowCatcher']
floor.is_shadow_catcher = True

# ---------- camera rig ----------
def get(name, make):
    return bpy.data.objects.get(name) or make()
def mk_pivot():
    o = bpy.data.objects.new('MM_CamPivot', None); sc.collection.objects.link(o); return o
pivot = get('MM_CamPivot', mk_pivot)
def mk_cam():
    cd = bpy.data.cameras.new('MM_Cam'); o = bpy.data.objects.new('MM_Cam', cd); sc.collection.objects.link(o); return o
cam = get('MM_Cam', mk_cam)
cam.parent = pivot
cam.data.lens = 70
cam.data.sensor_width = 36
cam.data.clip_start = 0.1
cam.rotation_euler = (math.radians(90), 0, 0)   # looks along +Y from -Y
sc.camera = cam

for o in (pivot, cam, root):
    o.animation_data_clear()

for f, yaw, el, dist, ty in STATIONS:
    fr = f * DENSITY + 1
    root.rotation_euler = (0, 0, math.radians(yaw)); root.keyframe_insert('rotation_euler', index=2, frame=fr)
    pivot.location = (0, 0, ty); pivot.keyframe_insert('location', index=2, frame=fr)
    pivot.rotation_euler = (math.radians(-el), 0, 0); pivot.keyframe_insert('rotation_euler', index=0, frame=fr)
    cam.location = (0, -dist, 0); cam.keyframe_insert('location', index=1, frame=fr)

# linear between stations: the site does the easing on scroll
for o in (pivot, cam, root):
    ad = o.animation_data
    if not ad or not ad.action: continue
    fcs = []
    try:
        fcs = list(ad.action.fcurves)
    except AttributeError:  # layered actions (Blender 4.4+)
        for layer in ad.action.layers:
            for strip in layer.strips:
                for cb in strip.channelbags: fcs += list(cb.fcurves)
    for fc in fcs:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

if '--save' in argv:
    bpy.ops.wm.save_mainfile()

if '--test' in argv:
    # render only the station frames
    os.makedirs(os.path.join(HERE, 'test'), exist_ok=True)
    for f, *_ in STATIONS:
        sc.frame_set(f + 1)
        sc.render.filepath = os.path.join(HERE, 'test', f'station_{f:03d}.png')
        bpy.ops.render.render(write_still=True)
