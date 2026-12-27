import sys,json
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from loft import *
import studio,coachwork,motor,running,finish,fit
from finish import HERE
ROOT=HERE.parents[2]
DIST=ROOT/'web/dist/assets/cars'
BLEND=HERE/'chiyan_master.blend'
args=sys.argv[sys.argv.index('--')+1:]
import proportion
factor=float(next((v.split('=')[1] for v in args if v.startswith('--scale=')),'1'))
stem='chiyan_fit' if factor!=1 else 'chiyan'
if factor!=1:BLEND=HERE/'chiyan_fit.blend'
def create(level):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC';scene.render.fps=30
    ws=Workshop(level,finish.materials())
    coachwork.carriage(ws)
    coachwork.cockpit(ws)
    motor.nose(ws)
    motor.supercharger(ws)
    running.wheels(ws)
    proportion.adjust(ws,factor)
    objects=ws.finish()
    print('MODEL',level,len(objects),sum(len(o.data.loop_triangles) for o in objects),flush=True)
    return objects
def master():
    objects=create(0)
    scene=bpy.context.scene
    studio.setup(scene)
    if '--publish' in args:
        if factor!=1:proportion.mount(fit.rider()[0],factor)
        bpy.ops.object.select_all(action='DESELECT')
        bpy.ops.file.pack_all()
        bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True,copy=True)
    views=[a for a in args if not a.startswith('--')]
    mounted=('front','side','rear','seat','chase') if factor!=1 else ('seat','chase')
    for key in views:
        if key not in mounted:studio.render(scene,key,'--draft' in args)
    if any(v in mounted for v in views):
        if factor==1 or '--publish' not in args:proportion.mount(fit.rider()[0],factor)
        for key in views:
            if key in mounted:studio.render(scene,key,'--draft' in args)
def export(level):
    objects=create(level)
    filepath=DIST/(stem+'_lod%d.glb'%(level-1))
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:obj.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    import bmesh
    for obj in objects:
        bm=bmesh.new()
        bm.from_mesh(obj.data)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bm.to_mesh(obj.data);bm.free();obj.data.update()
        if obj.name in ('wheel_front_r','wheel_back_r'):
            obj.data=bpy.data.objects[obj.name[:-1]+'l'].data
        elif obj.data.materials[0].name!='chiyan_coach':
            obj.data.uv_layers.remove(obj.data.uv_layers[0])
    bpy.ops.export_scene.gltf(filepath=str(filepath),use_selection=True,export_format='GLB',
        export_animations=False,export_yup=True,export_tangents=True)
    import pack
    pack.pack(filepath)
    print('EXPORTED',level,filepath.stat().st_size,flush=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(filepath))
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    stats={o.name:len(o.data.loop_triangles) for o in meshes}
    print('COUNT',stats,flush=True)
    print('CHECK',sum(stats.values()),filepath.stat().st_size,flush=True)
    assert sum(stats.values())<15000 and filepath.stat().st_size<512000
    assert len(meshes)==17
    print('PASS',level)
    if '--review' in args:
        studio.setup(bpy.context.scene)
        studio.render(bpy.context.scene,'hero',True,'level_'+str(level))
if __name__=='__main__':
    if '--publish' in args and '--replace' not in args:
        assert not BLEND.exists() and not any(DIST.glob(stem+'_lod*.glb'))
    bpy.context.preferences.filepaths.save_version=0
    finish.atlas()
    if '--publish' in args:
        DIST.mkdir(parents=True,exist_ok=True)
        for i in (1,2):export(i)
    if '--no-master' not in args:master()
