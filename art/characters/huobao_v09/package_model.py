from atelier import *
import json,hashlib

RUNTIME=HERE.parents[2]/'web/dist/assets/characters'
MASTER=HERE/'huobao_master.blend'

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

def export(arm,objects,high,lod):
    GLB=RUNTIME/('huobao_v09_lod%d.glb'%lod)
    GLB.parent.mkdir(exist_ok=True,parents=True)
    bpy.context.scene.frame_set(1)
    arm.data.pose_position='REST'
    if lod:
        for o in objects:
            o['lod_ratio']=min(.86,o['lod_ratio'])
    fixed=sum(triangles(o) for o in objects if o['lod_ratio']>=1)
    ratio=((9440 if lod else 16200)-fixed)/sum(triangles(o)*o['lod_ratio'] for o in objects if o['lod_ratio']<1)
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
    if not lod:bake(high,objects)
    select(objects)
    bpy.ops.object.join()
    body=bpy.context.object
    body.name=body.data.name='huobao_v09'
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
    fix_tangents(GLB)
    print('EXPORTED',GLB.stat().st_size,flush=True)
    bpy.data.objects.remove(body,do_unlink=True)

def fix_tangents(path):
    # Some collapsed UV corners have an undefined Mikk tangent. Supply an
    # orthogonal basis in that case, retaining the UV handedness.
    raw=bytearray(path.read_bytes())
    size=struct.unpack_from('<I',raw,12)[0]
    g=json.loads(raw[20:20+size])
    attrs=g['meshes'][0]['primitives'][0]['attributes']
    def array(key,n):
        a=g['accessors'][attrs[key]]
        b=g['bufferViews'][a['bufferView']]
        assert a['componentType']==5126
        start=28+size+b.get('byteOffset',0)+a.get('byteOffset',0)
        return np.ndarray((a['count'],n),'<f4',raw,start,strides=(b.get('byteStride',4*n),4))
    t=array('TANGENT',4);normals=array('NORMAL',3)
    bad=np.where(np.linalg.norm(t[:,:3],axis=1)<.99)[0]
    for i in bad:t[i,:3]=V(normals[i]).orthogonal().normalized()
    if len(bad):path.write_bytes(raw)
    print('CHECK repaired degenerate UV tangents',len(bad))

def bake(high,objects):
    # Explode matched anatomical islands for the bake only, avoiding projection
    # of eyelids into corneas, or sleeves into skin. Geometry returns to bind space.
    scene=bpy.context.scene
    import atelier
    pairs={o.name.split(' •')[0]+(o.name[-2:] if o.name[-2:] in ('.L','.R') else ''):o for o in high}
    target=bpy.data.materials.new('huobao_transfer')
    im=bpy.data.images.new('tangent_transfer',width=1024,height=1024,alpha=False)
    im.colorspace_settings.name='Non-Color'
    nt=target.node_tree
    tex=nt.nodes.new('ShaderNodeTexImage')
    tex.image=im
    nt.nodes.active=tex
    locations={}
    def code(o):
        name=o.name.split('.00')[0]
        return name.split(' •')[0]+(name[-2:] if name[-2:] in ('.L','.R') else '')
    for i,o in enumerate(objects):
        k=code(o)
        k=k.replace('35a','35')
        index=list(pairs).index(k)
        offset=V((3*(index%8),3*(index//8),0))
        locations[o.name]=o.location.copy()
        pairs[k].location=offset
        o.location=offset
        o.data.materials[0]=target
        existing=o.data.uv_layers[0]
        existing.name='UV_Transfer'
        o.data.uv_layers.new(name='UV_Pigment',do_init=True)
        o.data.uv_layers.active_index=0
        o.data.uv_layers[0].active_render=True
    select(objects)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=1.25,island_margin=.00145,area_weight=.33,scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Single target for Cycles, use temporary data so assembly keeps exact rest positions.
    tmp=[]
    for o in objects:
        q=o.copy();q.data=o.data.copy()
        scene.collection.objects.link(q)
        tmp.append(q)
    select(tmp);bpy.ops.object.join()
    dest=bpy.context.object
    select([dest,*high])
    scene.cycles.samples=1
    print('CHECK projecting',len(high),triangles(dest),flush=True)
    result=bpy.ops.object.bake(type='NORMAL',normal_space='TANGENT',use_selected_to_active=True,
        use_clear=True,margin=3,margin_type='EXTEND',cage_extrusion=.016,max_ray_distance=.045)
    assert 'FINISHED' in result
    pixels=np.empty(1024*1024*4,dtype=np.float32)
    im.pixels.foreach_get(pixels)
    pix=pixels.reshape(1024,1024,4)
    xy=pix[:,:,:2]*2-1
    # Reject hits on the reverse side of thin shells and bound glancing artefacts.
    xy[pix[:,:,2]<.78]=0.
    radius=np.linalg.norm(xy,axis=-1,keepdims=True)
    xy*=np.minimum(.82,.37/np.maximum(radius,.0001))
    xyz=np.concatenate([xy,np.sqrt(np.maximum(0,1-(xy**2).sum(axis=-1,keepdims=True)))],axis=-1)
    assert np.isfinite(xyz).all()
    filled=int((radius>.019).sum())
    print('CHECK high low transfer',filled,flush=True)
    assert filled>20000
    normal_path=TEX/'normal_lod0.png'
    png(normal_path,np.rint((xyz+1)*127.5))
    bpy.data.objects.remove(dest,do_unlink=True)
    mat=atelier.mat.copy()
    mat.name='huobao_v09_pbr'
    nt=mat.node_tree
    for node in list(nt.nodes):
        if node.type=='NORMAL_MAP':node.uv_map='UV_Transfer'
        if node.type!='TEX_IMAGE':continue
        is_normal=node.image.name.startswith('normal')
        if is_normal:
            node.image=bpy.data.images.load(str(normal_path))
            node.image.colorspace_settings.name='Non-Color'
        coord=nt.nodes.new('ShaderNodeUVMap')
        coord.uv_map='UV_Transfer' if is_normal else 'UV_Pigment'
        nt.links.new(coord.outputs[0],node.inputs['Vector'])
    for o in high:o.location=(0,0,0)
    for o in objects:
        o.location=locations[o.name]
        o.data.materials[0]=mat
    bpy.context.view_layer.update()
    (HERE/'transfer.json').write_text(json.dumps(dict(source_parts=len(high),target_triangles=sum(triangles(o) for o in objects),
        method='Cycles selected-to-active tangent normals',nonflat_pixels=filled),indent=2))
