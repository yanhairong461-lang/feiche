"""Reopen both source projects and probe actual deformed geometry at sampled poses."""
import sys,json
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from atelier import *
from package_model import MASTER,TEMPLATE,verify

def check(path):
    bpy.ops.wm.open_mainfile(filepath=str(path))
    sc=bpy.context.scene
    arm,=[o for o in sc.objects if o.type=='ARMATURE']
    assert len(arm.data.bones)==37
    assert sc.unit_settings.system=='METRIC' and sc.unit_settings.scale_length==1
    assert len([o for o in sc.objects if o.type=='LIGHT'])==4
    assert sc.camera.data.type=='ORTHO' and sc.render.fps==30
    return sc,arm

scene,arm=check(TEMPLATE)
assert not arm.children
scene,arm=check(MASTER)
parts=[o for o in arm.children if o.type=='MESH']
assert len(parts)==55
packed=[im.name for im in bpy.data.images if im.packed_file]
assert len(packed)==3
assert all(o.find_armature()==arm and o.data.uv_layers.active for o in parts)
assert arm.animation_data.action.name=='huobao_standing_idle'
sculpt=0
for o in parts:
    mod=next(m for m in o.modifiers if m.type=='SUBSURF')
    mod.levels=mod.render_levels
bpy.context.view_layer.update()
dg=bpy.context.evaluated_depsgraph_get()
for o in parts:
    sculpt+=len(o.evaluated_get(dg).data.loop_triangles)
    o.modifiers[0].levels=1
def points(mesh):
    coords=np.empty(3*len(mesh.vertices),np.float32)
    mesh.vertices.foreach_get('co',coords)
    return coords.reshape(-1,3)
def distances(o,dg):
    mesh=o.evaluated_get(dg).data
    edges=np.empty(len(mesh.edges)*2,dtype=np.int32)
    mesh.edges.foreach_get('vertices',edges)
    d=points(mesh)[edges.reshape(-1,2)]
    return np.linalg.norm(d[:,1]-d[:,0],axis=1)
def stretch(objects,frames):
    ext={}
    for f in frames:
        scene.frame_set(f)
        dg=bpy.context.evaluated_depsgraph_get()
        for o in objects:
            distances_now=distances(o,dg)
            assert np.isfinite(distances_now).all()
            if o.name not in ext:ext[o.name]=[distances_now,1,1]
            a=ext[o.name]
            keep=a[0]>.001
            r=distances_now[keep]/a[0][keep]
            a[1]=min(a[1],float(r.min()))
            a[2]=max(a[2],float(r.max()))
    return {k:[round(a[1],4),round(a[2],4)] for k,a in ext.items()}
flex=[o for o in parts if o.name[:2] in ('26','32','40','42','43','02','04')]
edges=stretch(flex,[1,16,30,32,37,46,61,76,91])
assert all(lo>.8 and hi<1.2 for lo,hi in edges.values()),edges
counts={o.name:sum(len(v.groups)>1 for v in o.data.vertices) for o in parts}
assert all(counts[o.name]>0 for o in flex if o.name[:2] in ('26','32','40','02'))
report={'packed':packed,'parts':len(parts),'render_triangles':sculpt,'weighted_transitions':sum(counts.values()),
        'standing_edge_ratios_over_1mm':edges}
print('CHECK',report)
(HERE/'source_check.json').write_text(json.dumps(report,indent=2)+'\n')
verify()
if '--review' in sys.argv:
    import stage
    stage.setup()
    stage.render('hero',False,'runtime')
    bpy.context.scene.frame_set(31)
    stage.render('face',True,'runtime_blink')
