import bpy,sys,math,hashlib,json
from pathlib import Path
from mathutils import Vector
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'v21'))
from optix import require_gpu
out=here.parents[1]/'verification/duo'
assets=here.parents[1]/'web/dist/assets'
sources={'shidun':['shidun_raw','shidun_green_pickup_raw'],'paopao':['paopao_rearfix_raw','paopao_blue_racer_raw']}
def source(key,kind):
    stem=sources[key][kind]
    path=here/'raw'/(stem+'.glb')
    known=json.loads((here/'sources.json').read_text())[stem]
    if hashlib.sha256(path.read_bytes()).hexdigest()!=known['sha256']:
        raise ValueError('Unexpected high-poly source '+stem)
    return path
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
angles=[('front',(0,-1,0)),('side',(-1,0,0)),('rear',(0,1,0))]
if __name__=='__main__':
    for key in sources:
        if 'final' in sys.argv:
            bpy.ops.wm.read_factory_settings(use_empty=True)
            for part in ['kart','driver']:
                bpy.ops.import_scene.gltf(filepath=str(assets/'pilot'/(key+'_'+part+'0.glb')))
            views(key,3.65,1.25,angles+[('fit',(-.6,-1,.55))])
            continue
        for i in range(2):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            path=source(key,i)
            bpy.ops.import_scene.gltf(filepath=str(path))
            m=bpy.context.object
            print('RAW',path.name,len(m.data.polygons),list(m.dimensions),list(m.bound_box[0]),list(m.bound_box[6]),hashlib.sha256(path.read_bytes()).hexdigest(),flush=True)
            views(path.stem,max(m.dimensions)*1.07,m.location.z+(m.bound_box[6][2]+m.bound_box[0][2])/2,angles+[('upper',(0,-.08,1))])
