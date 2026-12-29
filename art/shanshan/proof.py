"""Actual Cycles proofs for raw and retopologized files; no device fallback."""
import sys, os, bpy, math
from pathlib import Path
from mathutils import Vector
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'v21'))
from optix import require_gpu
raw=Path(os.environ.get('SHANSHAN_RAW',Path.home()/'Desktop/TurboIsland_3D_Shanshan/raw'))
out=here.parents[1]/'verification/shanshan'
assets=here.parents[1]/'web/dist/assets'
def studio(scale,aim,w=448):
    scene=bpy.context.scene
    require_gpu(scene)
    scene.cycles.samples=10
    scene.cycles.use_denoising=False
    scene.render.resolution_percentage=100
    scene.render.resolution_x=w
    scene.render.resolution_y=w
    scene.render.image_settings.file_format='PNG'
    world=scene.world=bpy.data.worlds.new('Lightroom')
    world.color=(.62,.68,.83)
    for pos,power in [((2,4,3),290),((-2,-2.7,4),320),((2,-3,1),125)]:
        bpy.ops.object.light_add(type='AREA',location=Vector(pos)*scale)
        l=bpy.context.object
        l.data.energy=power*scale**2;l.data.shape='DISK';l.data.size=2.7*scale
        l.rotation_euler=(aim-l.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add()
    cam=bpy.context.object
    scene.camera=cam;cam.data.type='ORTHO';cam.data.ortho_scale=scale
    return scene,cam
def views(prefix,scale,z,angles):
    aim=Vector((0,0,z))
    scene,cam=studio(scale,aim)
    for name,pos in angles:
        cam.location=aim+Vector(pos)*scale*4
        cam.rotation_euler=(aim-cam.location).to_track_quat('-Z','Y').to_euler()
        scene.render.filepath=str(out/(prefix+'_'+name+'.png'))
        require_gpu(scene)
        if bpy.ops.render.render(write_still=True)!={'FINISHED'}:raise RuntimeError('render failed')
        print('PASS OPTIX',prefix,name,flush=True)
if __name__=='__main__':
    angles=[('front',(0,-1,.015)),('side',(-1,0,.01)),('rear',(0,1,0))]
    if 'final' not in sys.argv:
        for name,src,h in [('raw_driver','shanshan_raw',.515),('raw_car','shanshan_yellow_buggy_raw',.373)]:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            bpy.ops.import_scene.gltf(filepath=str(raw/(src+'.glb')))
            views(name,1.115,h,angles+[('upper',(-.42,-.64,.84))])
    else:
        for name,paths,scale,h in [('kart',['pilot/shanshan_kart0'],3.72,1.13),('seat',['pilot/shanshan_driver0','pilot/shanshan_kart0'],3.74,1.26),('standing',['lobby/shanshan'],1.115,.515)]:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            for path in paths:bpy.ops.import_scene.gltf(filepath=str(assets/(path+'.glb')))
            views(name,scale,h,angles+[('view',(-.57,-1,.25))])
