from atelier import *
import json,hashlib

GLB=HERE.parents[2]/'public/assets/characters/huobao.glb'
MASTER=HERE/'huobao_master.blend'
TEMPLATE=HERE.parent/'character_template.blend'
def save(path):
    bpy.ops.wm.save_as_mainfile(filepath=str(path),compress=True,copy=True)

def select(objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]

def triangles(obj):return len(obj.data.loop_triangles)

def limit_cage(o):
    # Project regular quad rings towards their Catmull-Clark limit before simplification.
    mesh=o.data
    count=len(mesh.vertices)
    points=[v.co.copy() for v in mesh.vertices]
    edge=[V() for _ in points]
    face=[V() for _ in points]
    n=[0]*count
    quads=[0]*count
    for e in mesh.edges:
        a,b=e.vertices
        edge[a]+=points[b]
        edge[b]+=points[a]
        n[a]+=1
        n[b]+=1
    for poly in mesh.polygons:
        if len(poly.vertices)!=4:continue
        for j,i in enumerate(poly.vertices):
            face[i]+=points[poly.vertices[(j+2)%4]]
            quads[i]+=1
    for i,p in enumerate(points):
        k=n[i]
        if k==quads[i] and k>2:
            goal=(p*k*k+4*edge[i]+face[i])/(k*(k+5))
            mesh.vertices[i].co=p.lerp(goal,.87)
    mesh.update()

def export(arm,objects):
    GLB.parent.mkdir(exist_ok=True,parents=True)
    bpy.context.scene.frame_set(1)
    arm.data.pose_position='REST'
    fixed=sum(triangles(o) for o in objects if o['lod_ratio']>=1)
    ratio=(9880-fixed)/sum(triangles(o)*o['lod_ratio'] for o in objects if o['lod_ratio']<1)
    for o in objects:
        select([o])
        for m in list(o.modifiers):o.modifiers.remove(m)
        limit_cage(o)
        mod=o.modifiers.new('Screen size budget','DECIMATE')
        mod.ratio=1 if o['lod_ratio']>=1 else o['lod_ratio']*ratio
        mod.use_collapse_triangulate=True
        bpy.ops.object.modifier_apply(modifier=mod.name)
        if o.name.startswith('36 '):
            # Preserve both contact patches against drift from edge collapses.
            for v in o.data.vertices:
                if v.co.z<.009:v.co.z=0.
        if o.data.validate():o.data.update()
        assert not o.data.validate()
    select(objects)
    bpy.ops.object.join()
    body=bpy.context.object
    body.name=body.data.name='huobao'
    body.parent=None
    # Resolve n-gons before MikkTSpace tangent generation.
    tri=body.modifiers.new('Tangent triangles','TRIANGULATE')
    bpy.ops.object.modifier_apply(modifier=tri.name)
    body.data.validate()
    assert not body.data.validate()
    body.data.update()
    bpy.ops.object.vertex_group_normalize_all(lock_active=False)
    print('LOD',triangles(body),flush=True)
    body.modifiers.new('Deform','ARMATURE').object=arm
    arm.data.pose_position='POSE'
    select([body,arm])
    bpy.ops.export_scene.gltf(filepath=str(GLB),use_selection=True,export_format='GLB',
        export_anim_slide_to_zero=True,export_tangents=True,export_skins=True,export_animations=True,export_animation_mode='ACTIONS',
        export_yup=True,export_force_sampling=True,export_frame_range=True)
    print('EXPORTED',GLB.stat().st_size,flush=True)

def verify():
    raw=GLB.read_bytes()
    assert raw[:4]==b'glTF'
    gl=json.loads(raw[20:20+struct.unpack_from('<I',raw,12)[0]])
    assert len(gl['meshes'])==1 and len(gl['skins'])==1 and len(gl['animations'])==1
    assert len(gl['meshes'][0]['primitives'])==1
    m=gl['materials'][0]
    assert 'occlusionTexture' in m and 'normalTexture' in m and 'metallicRoughnessTexture' in m['pbrMetallicRoughness']
    assert len(gl['images'])==3
    assert 'TANGENT' in gl['meshes'][0]['primitives'][0]['attributes']
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=str(GLB),disable_bone_shape=True)
    scene=bpy.context.scene
    print('CHECK',[(o.name,o.type) for o in scene.objects])
    rig,=[o for o in scene.objects if o.type=='ARMATURE']
    obj,=[o for o in scene.objects if o.type=='MESH']
    n=triangles(obj)
    print('CHECK',n,len(rig.data.bones),rig.animation_data.action.frame_range,flush=True)
    assert n<=10000 and len(rig.data.bones)==37
    assert obj.find_armature()==rig
    assert len(obj.data.uv_layers)==1
    assert all(math.isfinite(x) and -.001<=x<=1.001 for a in obj.data.uv_layers[0].data for x in a.uv)
    assert all(1<=len(v.groups)<=4 and abs(1-sum(g.weight for g in v.groups))<.0001 for v in obj.data.vertices)
    maps=[list(im.size) for im in bpy.data.images if im.type=='IMAGE']
    assert maps==[[1024,1024]]*3,maps
    start,end=map(round,rig.animation_data.action.frame_range)
    assert end-start==90
    poses=[]
    for t in range(start,end+1):
        scene.frame_set(t)
        ob=obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
        pos=np.empty(len(ob.data.vertices)*3,dtype=np.float32)
        ob.data.vertices.foreach_get('co',pos)
        poses.append(pos.reshape(-1,3)@np.array(ob.matrix_world)[:3,:3].T+np.array(ob.matrix_world.translation))
    xyz=np.array(poses)
    assert np.isfinite(xyz).all()
    contact=xyz[0,:,2]<.005
    for sign in [-1,1]:
        assert (contact & (xyz[0,:,0]*sign>0)).sum()>=3
    feet=max(float(abs(xyz[:,contact]-xyz[0,contact]).max()),float(abs(xyz[:,:,2].min())))
    repeat=float(abs(xyz[-1]-xyz[0]).max())
    delta=np.linalg.norm(xyz-xyz[0],axis=2)
    movements={}
    for bone in ['head','lid.R','jaw','fore.L','wing.R','tail.06']:
        k=obj.vertex_groups[bone].index
        v=[v.index for v in obj.data.vertices if any(g.group==k and g.weight>.5 for g in v.groups)]
        movements[bone]=round(float(delta[:,v].max())*1000,3)
    assert all(x>1 for x in movements.values())
    print('CHECK feet, loop, height',feet,repeat,xyz[0,:,2].max())
    assert feet<.002 and repeat<.0001 and 1.90<xyz[0,:,2].max()<2.02
    out=dict(blender=bpy.app.version_string,sha256=hashlib.sha256(raw).hexdigest(),bytes=len(raw),
        triangles=n,primitives=1,vertices=len(obj.data.vertices),joints=len(rig.data.bones),
        textures=maps,clip=gl['animations'][0]['name'],frames=end-start+1,
        height_m=round(float(xyz[0,:,2].max()),4),foot_error_mm=round(1000*feet,5),
        loop_error_mm=round(1000*repeat,5),peak_displacement_mm=movements)
    (HERE/'readback.json').write_text(json.dumps(out,indent=2)+'\n')
    scene.frame_set(start)
    print('PASS',out,flush=True)
