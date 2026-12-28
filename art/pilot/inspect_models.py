import bpy,sys,os,json,math,bmesh
from pathlib import Path
sys.dont_write_bytecode=True
from mathutils import Vector as V
base=Path(__file__).resolve().parent
sys.path.insert(0,str(base.parent/'v21'))
from optix import require_gpu
dest=base.parents[1]/'verification/pilot'
raw=Path(os.environ.get('PILOT_RAW','raw'))
scene=bpy.context.scene
def clean():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    global scene
    scene=bpy.context.scene
def load(path):
    bpy.ops.import_scene.gltf(filepath=str(path))
def studio(width=480,height=448,samples=6):
    require_gpu(scene)
    scene.render.resolution_percentage=100
    scene.render.resolution_x=width
    scene.render.resolution_y=height
    scene.cycles.samples=samples
    scene.cycles.max_bounces=3
    scene.cycles.use_denoising=False
    scene.world=bpy.data.worlds.new('softbox')
    scene.world.color=(.56,.61,.7)
    scene.view_settings.view_transform='AgX'
    scene.view_settings.look='AgX - Medium High Contrast'
    for x,y,z,power,size,col in [(-4,-5,6,680,4,(1,.89,.79)),(4,-3,4,350,3,(.82,.91,1)),(2,4,5,840,3,(1,.94,.83))]:
        bpy.ops.object.light_add(type='AREA',location=(x,y,z))
        l=bpy.context.object
        l.data.energy=power
        l.data.size=size
        l.data.color=col
        l.rotation_euler=(V((0,0,1))-l.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.camera_add()
    scene.camera=bpy.context.object
    scene.camera.data.type='ORTHO'
def snap(name,v,span=3.64,center=(0,0,1.23)):
    c=scene.camera
    c.data.ortho_scale=span
    c.location=V(center)+V(v).normalized()*10
    c.rotation_euler=(-V(v)).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(dest/(name+'.png'))
    require_gpu(scene)
    assert bpy.ops.render.render(write_still=True)=={'FINISHED'}
    print('PASS',name,bpy.app.version_string,flush=True)
angles=[(0,-1,.075),(1,0,.075),(0,1,.075),(-.76,-1,.34)]
if __name__=='__main__':
    reports={}
    for key in ['huobao','chiyan']:
        clean()
        load(raw/(key+'_raw.glb'))
        o=bpy.context.object
        bm=bmesh.new();bm.from_mesh(o.data)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
        unseen=set(bm.verts);regions=[]
        while unseen:
            stack=[unseen.pop()];count=0
            while stack:
                a=stack.pop();count+=1
                for e in a.link_edges:
                    v=e.other_vert(a)
                    if v in unseen:unseen.remove(v);stack.append(v)
            regions.append(count)
        reports[key]=dict(triangles=len(bm.faces),regions=sorted(regions,reverse=True),nonmanifold=sum(not e.is_manifold for e in bm.edges),textures=[list(t.size) for t in bpy.data.images if t.type=='IMAGE'],size=list(o.dimensions))
        bm.free()
        (dest/'raw.json').write_text(json.dumps(reports,indent=2))
        o.scale*=2.56/o.dimensions.z if key=='huobao' else 3.108/o.dimensions.y
        studio()
        for j,v in enumerate(angles):snap(key+str(j),v,3.45,(0,0,1.24 if key=='huobao' else .85))
