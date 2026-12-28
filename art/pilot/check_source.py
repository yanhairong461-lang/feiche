from pathlib import Path
import json,bpy
p=Path(__file__).resolve().parent
bpy.ops.wm.open_mainfile(filepath=str(p/'pilot.blend'))
s=bpy.context.scene
rig=bpy.data.objects['pilot_controls']
assert s.camera and len(rig.pose.bones)==13
images=[i for i in bpy.data.images if i.users and i.type=='IMAGE']
assert all(i.packed_file for i in images)
report={'joints':[b.name for b in rig.pose.bones],'packed':[i.name for i in images],'samples':[]}
for fr in [1,16,31,46,61]:
    s.frame_set(fr)
    evaluated=bpy.context.evaluated_depsgraph_get()
    a=bpy.data.objects['arm_l'].evaluated_get(evaluated)
    assert all(any(g.weight==1 for g in v.groups) for v in a.data.vertices)
    lid=bpy.data.objects['helmet'].data.shape_keys.key_blocks['Blink'].value
    assert lid==(1 if fr==31 else 0)
    report['samples'].append([fr,lid,list(a.data.vertices[-1].co)])
assert report['samples'][0][2]!=report['samples'][1][2]
report['triangles']=sum(len(o.data.loop_triangles) for o in s.objects if o.type=='MESH')
(p.parents[1]/'verification/pilot/master.json').write_text(json.dumps(report,indent=2))
print('PASS master',report)
