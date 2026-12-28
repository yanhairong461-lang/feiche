import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from build import *
from math import tau,sin
def master():
    rider,kart=assemble(2)
    # Rigid zones in the authoring rig correspond one-to-one to the live joint nodes.
    arm=bpy.data.armatures.new('mika_controls')
    rig=bpy.data.objects.new('mika_controls',arm)
    bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    parts=rider+[o for o in kart if o.name.startswith(('wheel','steering'))]
    for o in parts:
        bone=arm.edit_bones.new(o.name)
        bone.head=o.location;bone.tail=o.location+Y*.125
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in parts:
        if o.name.startswith('wheel_'):o.data=o.data.copy()
        group=o.vertex_groups.new(name=o.name)
        group.add(range(len(o.data.vertices)),1,'REPLACE')
        o.modifiers.new('Drive','ARMATURE').object=rig
    pose=rig.pose.bones
    for frame in range(1,62,3):
        t=(frame-1)/60*tau
        steer=.45*sin(t)
        q=Quaternion(Y,steer)
        pose['steering'].rotation_quaternion=q
        pose['helmet'].rotation_quaternion=Quaternion(Z,.29*sin(t))
        for s,side in [(1,'l'),(-1,'r')]:
            a=pose['arm_'+side]
            rel=bpy.data.objects['steering'].location-bpy.data.objects[a.name].location
            u=rel+X*s*.223;v=rel+q@(X*s*.223)
            a.rotation_quaternion=u.rotation_difference(v)
            a.scale=(v.length/u.length,)*3
        for b in pose:
            for prop in ['rotation_quaternion','scale']:b.keyframe_insert(prop,frame=frame)
    io.scene.frame_end=61;io.scene.frame_set(1)
    io.studio(800,800,32)
    c=io.scene.camera;c.location=(-4,-6,3.1);c.data.ortho_scale=3.95
    c.rotation_euler=(V((0,0,1.24))-c.location).to_track_quat('-Z','Y').to_euler()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'mika.blend'),compress=True)
    print('MASTER',len(parts),sum(len(o.data.loop_triangles) for o in rider+kart))
def compact(target):
    # glTF exports the baked visibility as 16-bit RGBA. Store it at source precision.
    import struct,numpy as np
    buf=target.read_bytes()
    size=struct.unpack_from('<I',buf,12)[0]
    doc=json.loads(buf[20:20+size])
    colors={p['attributes']['COLOR_0'] for m in doc['meshes'] for p in m['primitives'] if 'COLOR_0' in p['attributes']}
    slots={doc['accessors'][i]['bufferView']:doc['accessors'][i] for i in colors}
    data=bytearray()
    for i,view in enumerate(doc['bufferViews']):
        start=28+size+view['byteOffset']
        block=buf[start:start+view['byteLength']]
        if i in slots:
            attr=slots[i]
            assert attr['componentType']==5123 and attr['normalized'] and len(block)==8*attr['count']
            block=np.rint(np.frombuffer(block,'<u2')/257).astype('u1').tobytes()
            attr['componentType']=5121
            view['byteStride']=4
        data.extend(bytes(-len(data)%4))
        view.update(byteOffset=len(data),byteLength=len(block))
        data.extend(block)
    doc['buffers'][0]['byteLength']=len(data)
    h=json.dumps(doc,separators=(',',':')).encode()
    h+=b' '*(-len(h)%4)
    data.extend(bytes(-len(data)%4))
    target.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(h)+len(data),len(h),b'JSON')+h+struct.pack('<I4s',len(data),b'BIN\x00')+data)
def export(lod):
    rider,kart=assemble(lod)
    processed=set()
    for o in rider+kart:
        if o.data not in processed:
            processed.add(o.data)
            bm=bmesh.new();bm.from_mesh(o.data)
            bmesh.ops.triangulate(bm,faces=list(bm.faces))
            bm.to_mesh(o.data);bm.free();o.data.update()
            o.data.validate()
    occlusion(rider+[o for o in kart if not o.name.startswith('wheel_') or o.name=='wheel_front_l'])
    for o in rider+kart:
        if o.name.startswith('wheel_') and o.name!='wheel_front_l':
            o.data=bpy.data.objects['wheel_front_l'].data
    # Both arms use the same original scanned gauntlet. Reflect around the right shoulder.
    right=bpy.data.objects['arm_r']
    right.data=bpy.data.objects['arm_l'].data
    right.scale.x=-1
    bpy.context.view_layer.update()
    for k,objects in [('kart',kart),('driver',rider)]:
        bpy.ops.object.select_all(action='DESELECT')
        for o in objects:o.select_set(True)
        bpy.context.view_layer.objects.active=objects[0]
        target=assets/f'mika_{k}{lod}.glb'
        bpy.ops.export_scene.gltf(filepath=str(target),use_selection=True,export_format='GLB',export_yup=True,export_animations=False,export_tangents=True,export_vertex_color='ACTIVE',export_all_vertex_colors=True,export_morph_normal=False,export_try_sparse_sk=True)
        pack.pack(target)
        compact(target)
        print('COUNT',lod,k,sum(len(o.data.loop_triangles) for o in objects),target.stat().st_size,flush=True)
if __name__=='__main__':
    if 'master' in sys.argv:master()
    else:
        for j in ([1] if 'distant' in sys.argv else [0,1]):export(j)
