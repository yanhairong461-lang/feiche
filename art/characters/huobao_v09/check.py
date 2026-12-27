import sys,json,hashlib
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from atelier import *
from package_model import RUNTIME,MASTER,fix_tangents
import actions,stage
bpy.ops.wm.open_mainfile(filepath=str(MASTER))
arm=next(o for o in bpy.context.scene.objects if o.type=='ARMATURE')
skeleton={b.name:b.parent.name if b.parent else None for b in arm.data.bones}
assert len(skeleton)==37
dg=bpy.context.evaluated_depsgraph_get()
master_parts=[o for o in arm.children if o.type=='MESH']
for o in master_parts:o.modifiers[0].levels=o.modifiers[0].render_levels
bpy.context.view_layer.update()
total=sum(len(o.evaluated_get(dg).data.loop_triangles) for o in master_parts)
report={'blender':bpy.app.version_string,'master_triangles':total,'master_parts':len(master_parts),'lod':[]}
for lod in (0,1):
    path=RUNTIME/('huobao_v09_lod%d.glb'%lod)
    if '--fix' in sys.argv:fix_tangents(path)
    raw=path.read_bytes()
    g=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
    assert len(g['meshes'])==1 and len(g['skins'][0]['joints'])==37 and len(g['images'])==3
    mat=g['materials'][0]
    assert 'normalTexture' in mat and 'occlusionTexture' in mat and 'metallicRoughnessTexture' in mat['pbrMetallicRoughness']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene;scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=str(path),disable_bone_shape=True)
    arm,=[o for o in scene.objects if o.type=='ARMATURE']
    obj,=[o for o in scene.objects if o.type=='MESH']
    assert skeleton=={b.name:b.parent.name if b.parent else None for b in arm.data.bones}
    assert obj.find_armature()==arm
    assert len(obj.data.uv_layers)==2-lod
    assert all(np.isfinite([v.co.x,v.co.y,v.co.z]).all() and 1<=len(v.groups)<=4 and abs(sum(g.weight for g in v.groups)-1)<.0001 for v in obj.data.vertices)
    maps=[list(im.size) for im in bpy.data.images if im.type=='IMAGE']
    assert maps==[[1024,1024]]*3
    triangles=len(obj.data.loop_triangles)
    data=dict(triangles=triangles,sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw),mixed=sum(len(v.groups)>1 for v in obj.data.vertices),clips={})
    report['lod'].append(data)
    acts=list(bpy.data.actions)
    print('CHECK',lod,triangles,[a.name for a in acts],flush=True)
    assert len(acts)==3
    for tr in arm.animation_data.nla_tracks:tr.mute=True
    for ac in acts:
        actions.activate(arm,ac,0)
        assert list(map(round,ac.frame_range))==[0,90]
        poses=[]
        errors=[]
        for f in range(91):
            scene.frame_set(f)
            ob=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
            pos=np.empty(3*len(ob.data.vertices),dtype=np.float32)
            ob.data.vertices.foreach_get('co',pos)
            poses.append(pos.reshape(-1,3)@np.array(ob.matrix_world)[:3,:3].T+np.array(ob.matrix_world.translation))
            if 'drive' in ac.name:
                for s in both:
                    pb=arm.pose.bones['hand'+side(s)]
                    origin=actions.bones_arm(s)[2]+actions.fist(s)[1]
                    grip=arm.matrix_world@pb.matrix@pb.bone.matrix_local.inverted()@origin
                    errors.append((grip-actions.grip(s,.46*sin(tau*f/90))).length)
        xyz=np.array(poses)
        assert np.isfinite(xyz).all()
        delta=np.linalg.norm(xyz-xyz[0],axis=2)
        metrics={'frames':len(xyz),'loop_mm':round(float(delta[-1].max()*1000),5)}
        for name in ('lid.L','hand.L','fore.R','wing.R','tail.06','head','jaw','foot.L'):
            idx=obj.vertex_groups[name].index
            subset=[v.index for v in obj.data.vertices if any(g.group==idx and g.weight>.6 for g in v.groups)]
            metrics[name]=round(float(delta[:,subset].max()*1000),4)
        if errors:metrics['grip_max_mm']=round(max(errors)*1000,4)
        else:metrics['ground_mm']=round(float(abs(xyz[:,:,2].min())*1000),4)
        print('CHECK',ac.name,metrics,flush=True)
        assert metrics['loop_mm']<.2 and metrics['lid.L']>30 and metrics['head']>2
        if errors:assert max(errors)<.005
        else:assert metrics['foot.L']<.1 and metrics['ground_mm']<1
        data['clips'][ac.name]=metrics
    if '--proof' in sys.argv:
        stage.setup(True)
        for ac in acts:
            name='drive' if 'drive' in ac.name else 'victory' if 'victory' in ac.name else 'hero'
            actions.activate(arm,ac,33 if name=='victory' else 0)
            stage.render(name,True,'lod%d_'%lod+name)
(HERE/'checks.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS',total,flush=True)
