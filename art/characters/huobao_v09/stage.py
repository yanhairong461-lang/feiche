from atelier import *
from mathutils import Euler
def look(obj,target):
    obj.rotation_euler=(V(target)-obj.location).to_track_quat('-Z','Y').to_euler()

def setup(draft=False):
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    scene.render.engine='CYCLES'
    scene.render.fps=30
    scene.cycles.samples=6 if draft else 28
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=5
    scene.cycles.transparent_max_bounces=4
    prefs=bpy.context.preferences.addons['cycles'].preferences
    try:prefs.compute_device_type='CUDA'
    except TypeError:prefs.compute_device_type='NONE'
    prefs.refresh_devices()
    for d in prefs.devices:d.use=d.type=='CUDA'
    if any(d.use for d in prefs.devices):scene.cycles.device='GPU'
    scene.view_settings.view_transform='Khronos PBR Neutral'
    scene.view_settings.look='None'
    scene.view_settings.exposure=-.51
    scene.render.resolution_percentage=100
    scene.render.resolution_x=900
    scene.render.resolution_y=1080
    scene.render.image_settings.file_format='PNG'
    scene.world=bpy.data.worlds.new('Cool sky')
    scene.world.color=(.48,.57,.74)
    scene.world.use_nodes=True
    sky=scene.world.node_tree.nodes.get('Background')
    sky.inputs[0].default_value=(.63,.76,1,1)
    sky.inputs[1].default_value=.29
    def softbox(name,xyz,energy,size,rgb):
        light=bpy.data.lights.new(name,'AREA')
        light.energy=energy;light.shape='DISK';light.size=size;light.color=rgb
        obj=bpy.data.objects.new(name,light)
        scene.collection.objects.link(obj)
        obj.location=xyz;look(obj,(0,0,1.18))
    softbox('01 • Apricot key',(-3.25,-4.1,5.6),590,3.2,(1,.81,.66))
    softbox('02 • Skylight fill',(3.32,-2.41,3.62),245,3.6,(.61,.79,1))
    softbox('03 • Golden edge',(1.21,2.57,3.62),510,2.13,(1,.78,.55))
    softbox('04 • Eye card',(-.15,-3.4,1.85),49,1.44,(1,.95,.91))
    bpy.ops.mesh.primitive_plane_add(size=220,location=(0,0,-.003))
    floor=bpy.context.object;floor.name='Studio • warm grey'
    floor.data.materials.append(bpy.data.materials.new('Seamless'))
    m=floor.data.materials[0]
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.53,.59,.68,1)
    camera=bpy.data.objects.new('Turntable • orthographic',bpy.data.cameras.new('Character view'))
    scene.collection.objects.link(camera);scene.camera=camera
    camera.data.type='ORTHO'
    camera.data.clip_end=180
    view('hero')
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False

def view(name):
    scene=bpy.context.scene
    cam=scene.camera
    angle={'front':0,'hero':-.68,'back':pi,'profile':-pi/2,'face':-.57,'other':.7,'drive':-1.02,'victory':-.54}[name]
    z=1.699 if name=='face' else .985
    target=V((0,0,z))
    if name=='profile':target.y=.237
    if name=='hero':target.x=-.151
    if name=='face':target.y=-.035
    if name=='drive':target=V((-.07,.119,1.25))
    if name=='victory':target.z=1.09
    cam.location=target+V((7*sin(angle),-7*cos(angle),1.56 if name=='drive' else .66 if name=='hero' else .18))
    cam.data.ortho_scale=(.92 if name=='face' else 2.46 if name=='drive' else 2.18 if name!='victory' else 2.4)
    look(cam,target)

def render(name,draft=False,label=None):
    scene=bpy.context.scene
    scene.render.resolution_x,scene.render.resolution_y=(580,696) if draft else (1100,1320)
    if name=='face':scene.render.resolution_y=scene.render.resolution_x
    view(name)
    folder=HERE/('proofs' if draft else 'views')
    folder.mkdir(exist_ok=True)
    scene.render.filepath=str(folder/((label or name)+'.png'))
    bpy.ops.render.render(write_still=True)
    print('VIEW',name,flush=True)
