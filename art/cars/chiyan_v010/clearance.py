import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from build import *
from mathutils.bvhtree import BVHTree as BVH
import numpy as np

def geometry(o):
    mat=o.matrix_world
    return BVH.FromPolygons([mat@v.co for v in o.data.vertices],[tuple(p.vertices) for p in o.data.polygons])
def run():
    mode=next((k for k in ['lod0','lod1'] if '--'+k in sys.argv),'master')
    if mode=='master':car=create(0)
    else:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.scene.render.fps=30
        bpy.ops.import_scene.gltf(filepath=str(DIST/(stem+'_'+mode+'.glb')))
        car=list(bpy.context.scene.objects)
    support={}
    grips=[]
    far='--far-driver' in sys.argv
    arm,rider=fit.rider(int(far))
    if far:mode+='_far'
    proportion.mount(arm,factor)
    parts={o.name:geometry(o) for o in car}
    mesh=rider.data
    index=[tuple(p.vertices) for p in mesh.polygons]
    groups=[rider.vertex_groups[max(v.groups,key=lambda g:g.weight).group].name for v in mesh.vertices]
    from collections import Counter
    metrics={}
    for f in (range(91) if '--full' in sys.argv else (0,22,67)):
        bpy.context.scene.frame_set(f)
        v=fit.vertices(rider)
        if f==0:
            for o in car:
                if not o.name.startswith(('06','07')):continue
                surface=parts[o.name]
                for bone in (['foot.L','foot.R'] if o.name.startswith('06') else ['pelvis']):
                    targets=[surface.find_nearest(V(p))[-1] for p,label in zip(v,groups) if label==bone]
                    support[bone]=round(min(targets)*1000,2)
                    print('CHECK',bone,'to support mm',round(min(targets)*1000,2))
        steering=next(o for o in car if o.name=='steering')
        steering.rotation_euler=Matrix.Rotation(.46*sin(tau*f/90),3,V((0,-3,1))).to_euler()
        bpy.context.view_layer.update()
        parts['steering']=geometry(steering)
        tree=BVH.FromPolygons(v,index)
        for name,bvh in parts.items():
            overlap=bvh.overlap(tree)
            if overlap:
                keys=Counter(groups[index[j][0]] for i,j in overlap)
                if name=='steering' and 'hand.L' in keys and 'hand.R' in keys:grips.append(f)
                for k,n in keys.items():
                    pair=name+' / '+k
                    if pair not in metrics or metrics[pair]['hits']<n:
                        pts=v[[index[j][0] for i,j in overlap if groups[index[j][0]]==k]]
                        metrics[pair]=dict(hits=n,frame=f,point=pts.mean(axis=0).round(3).tolist())
    for k,val in metrics.items():print('CHECK',k,val)
    if '--trial' in sys.argv:return
    folder=HERE/'checks'
    folder.mkdir(exist_ok=True)
    (folder/(stem+'_clearance_'+mode+'.json')).write_text(json.dumps(dict(samples=91 if '--full' in sys.argv else 3,support_mm=support,contacts=metrics,both_grips=len(grips)),indent=2))
    assert not set(metrics)-{'steering / hand.L','steering / hand.R'}
    assert len(grips)==(91 if '--full' in sys.argv else 3)
    print('PASS',mode,len(grips))
if __name__=='__main__':run()
