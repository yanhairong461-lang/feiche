from loft import *
from finish import HERE
import bpy
def light(scene,name,pos,focus,power,w,h,rgb):
    d=bpy.data.lights.new(name,'AREA')
    d.shape='RECTANGLE';d.size=w;d.size_y=h;d.energy=power;d.color=rgb
    o=bpy.data.objects.new(name,d)
    o.location=pos
    scene.collection.objects.link(o)
    o.rotation_euler=(V(focus)-o.location).to_track_quat('-Z','Y').to_euler()
def setup(scene):
    scene.render.engine='CYCLES'
    prefs=bpy.context.preferences.addons['cycles'].preferences
    try:prefs.compute_device_type='CUDA'
    except TypeError:pass
    prefs.refresh_devices()
    for device in prefs.devices:device.use=device.type=='CUDA'
    if any(d.use for d in prefs.devices):scene.cycles.device='GPU'
    scene.cycles.use_denoising=True
    scene.cycles.samples=18;scene.cycles.max_bounces=6
    scene.view_settings.view_transform='Khronos PBR Neutral'
    scene.view_settings.exposure=-.44
    scene.render.image_settings.file_format='PNG'
    scene.render.resolution_percentage=100
    world=bpy.data.worlds.new('blue_hour');scene.world=world
    nt=world.node_tree; bg=nt.nodes.get('Background')
    bg.inputs[0].default_value=(.55,.68,.94,1);bg.inputs[1].default_value=.48
    light(scene,'honey_key',(3.2,-4.9,5.67),(0,-.88,.9),790,4.2,2.5,(1,.81,.625))
    light(scene,'cool_ribbon',(-3.73,-1.1,3.19),(0,0,.8),478,1.68,4.53,(.57,.76,1))
    light(scene,'ceiling_strip',(0,1.82,5.4),(0,0,.23),440,5.5,1.02,(1,.96,.94))
    light(scene,'golden_rim',(-1,4.2,3.7),(0,.91,1.14),773,2.1,2.1,(1,.59,.342))
    light(scene,'door_card',(4,.6,2.2),(0,0,.45),127,2.82,.57,(.8,.91,1))
    light(scene,'front_strip',(-.9,-4.3,1.35),(0,-1.12,.6),96,3,.35,(1,.86,.74))
    bpy.ops.mesh.primitive_plane_add(size=1400,location=(0,0,-.0005))
    ground=bpy.context.object;ground.name='studio_floor'
    floor=bpy.data.materials.new('sandstone')
    p=floor.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=(.39,.365,.347,1)
    p.inputs['Roughness'].default_value=.62
    ground.data.materials.append(floor)
    cam=bpy.data.objects.new('approval_camera',bpy.data.cameras.new('80mm'))
    scene.collection.objects.link(cam);scene.camera=cam;cam.data.clip_end=1000
    frame(scene,'hero')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
def frame(scene,key):
    cam=scene.camera
    # azimuth, elevation, frame width, target, camera distance
    a,h,w,target,d={
        'hero':(.577,.166,4.22,(0,-.08,.794),8.55),
        'front':(0,.064,3.35,(0,-.07,.855),18),
        'rear':(pi,.135,3.54,(0,0,.792),16),
        'side':(pi/2,.042,4.23,(0,0,.825),30),
        'engine':(.538,.347,2.22,(.035,-1.17,1.01),4.8),
        'pipes':(1.12,.195,1.973,(.603,-.242,.639),4.4),
        'seat':(.76,.224,5.06,(0,-.065,.892),8),
        'chase':(pi-.43,.296,5.2,(0,.17,.834),7.7),
        'dash':(pi-1.214,.756,2.045,(0,-.049,1.13),4.42)
    }[key]
    if key in ('front','rear','side','seat','chase'):
        target=(0,target[1],1.04)
        w*=1.26 if key in ('front','rear') else 1.12
    cam.location=V(target)+V((sin(a)*cos(h),-cos(a)*cos(h),sin(h)))*d
    cam.rotation_euler=(V(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=36*d/w
def render(scene,key,quick,label=None):
    frame(scene,key)
    scene.cycles.samples=5 if quick else 18
    scene.render.resolution_x=720 if quick else 1440
    scene.render.resolution_y=480 if quick else 960
    folder=HERE/('proofs' if quick else 'views')
    folder.mkdir(exist_ok=True)
    scene.render.filepath=str(folder/((label or ('fit_'+key))+'.png'))
    bpy.ops.render.render(write_still=True)
    print('VIEW',key,flush=True)
