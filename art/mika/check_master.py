"""Reopen the packed high mesh and evaluate its animated controls."""
import bpy,sys,json
from pathlib import Path
here=Path(__file__).parent.resolve()
bpy.ops.wm.open_mainfile(filepath=str(here/'mika.blend'))
s=bpy.context.scene
rig=s.objects['mika_controls']
assert len(rig.pose.bones)==9 and rig.animation_data.action
images=[n.image for o in s.objects if o.type=='MESH' for n in o.active_material.node_tree.nodes if n.type=='TEX_IMAGE']
assert all(i.packed_file for i in images)
frames={}
for f in [1,16,46,61]:
    s.frame_set(f)
    deps=bpy.context.evaluated_depsgraph_get()
    frames[f]={}
    for name in ('arm_l','arm_r','helmet','steering'):
        obj=s.objects[name]
        assert len(obj.vertex_groups)==1 and all(v.groups[0].weight==1 for v in obj.data.vertices)
        p=obj.evaluated_get(deps).data.vertices[0].co
        frames[f][name]=[round(v,5) for v in p]
assert all(frames[16][n]!=frames[46][n] for n in frames[16])
result={'bones':len(rig.data.bones),'triangles':sum(len(o.data.loop_triangles) for o in s.objects if o.type=='MESH'),'packed':sorted({i.name for i in images}),'frames':frames}
(here.parents[1]/'verification/mika/master.json').write_text(json.dumps(result,indent=2))
print('PASS packed rig',result['triangles'],flush=True)
