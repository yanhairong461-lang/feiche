from pathlib import Path
import bpy,numpy as np
from mathutils import Vector as V
ROOT=Path(__file__).resolve().parents[3]
def rider(level=0):
    before=set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=str(ROOT/f'web/dist/assets/characters/huobao_v09_lod{level}.glb'),disable_bone_shape=True)
    nodes=set(bpy.context.scene.objects)-before
    arm=next(o for o in nodes if o.type=='ARMATURE')
    mesh=next(o for o in nodes if o.type=='MESH')
    for tr in arm.animation_data.nla_tracks:tr.mute=True
    arm.animation_data.action=bpy.data.actions['huobao_drive']
    bpy.context.scene.frame_set(0)
    return arm,mesh
def vertices(obj):
    m=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return np.array([tuple(m.matrix_world@v.co) for v in m.data.vertices])
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps=30
    arm,o=rider()
    xyz=vertices(o)
    for k in ('foot.R','shin.R','foot.L','shin.L','thigh.L','pelvis','fore.L','hand.L','wing.L','fan.L','tail.01','tail.02','tail.03','tail.04','tail.05','tail.06','head'):
        j=o.vertex_groups[k].index
        a=xyz[[v.index for v in o.data.vertices if any(g.group==j and g.weight>.49 for g in v.groups)]]
        print('CHECK',k,a.min(axis=0).round(3),a.max(axis=0).round(3))
    for y in np.arange(-.9,1.26,.1):
        a=xyz[abs(xyz[:,1]-y)<.05]
        if len(a):print('CHECK',round(y,2),a[:,2].min().round(3),a[:,2].max().round(3))
