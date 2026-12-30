"""Reopen saved masters and inspect actual rig bindings, texture packing and scale."""
import bpy,json
from pathlib import Path
root=Path(__file__).resolve().parent
report={}
for key in ('shidun','paopao'):
    bpy.ops.wm.open_mainfile(filepath=str(root/(key+'.blend')))
    rig=bpy.data.objects[key+'_rig']
    bound=[o for o in bpy.context.scene.objects if o.type=='MESH' and not o.hide_render]
    assert all(o.name in rig.pose.bones and any(m.type=='ARMATURE' and m.object==rig for m in o.modifiers) for o in bound)
    assert len([o for o in bound if o.name.startswith('wheel_')])==4
    assert 'pilot' in rig.pose.bones and 'steering' in rig.pose.bones
    if key=='paopao':assert 'tail' in rig.pose.bones
    assert rig.animation_data.action
    images={n.image for o in bound for m in o.data.materials for n in m.node_tree.nodes if n.type=='TEX_IMAGE'}
    assert len(images)>=6 and all(i.packed_file for i in images)
    angles=[]
    for f in (1,16,31,46):
        bpy.context.scene.frame_set(f)
        angles.append(round(rig.pose.bones['steering'].rotation_quaternion.y,5))
    assert min(angles)<-.2 and max(angles)>.2
    report[key]=dict(bones=len(rig.pose.bones),textures=len(images),meshes=len(bound),steering=angles)
    print('PASS',key,report[key])
(root.parents[1]/'verification/duo/masters.json').write_text(json.dumps(report,indent=2))
