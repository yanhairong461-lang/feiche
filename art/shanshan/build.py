"""Shanshan pilot. Blender 5.3.1. Keep source UV loops, share scanned wheel, pose rigid links."""
import sys, tempfile, math, json, hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from proof import bpy,raw,here,assets,studio,Vector
import numpy as np, bmesh
from mathutils import Quaternion
from math import pi
V=Vector
rim=V((0,-.37,1.381))
def load(stem):
    src=raw/(stem+'.glb')
    print('SOURCE',stem,hashlib.sha256(src.read_bytes()).hexdigest(),flush=True)
    bpy.ops.import_scene.gltf(filepath=str(src))
    o=bpy.context.object
    m=o.data
    a=np.empty((len(m.vertices),3),'f')
    m.vertices.foreach_get('co',a.ravel())
    f=np.empty((len(m.polygons),3),np.int32)
    m.loops.foreach_get('vertex_index',f.ravel())
    u=np.empty((f.size,2),'f')
    m.uv_layers.active.data.foreach_get('uv',u.ravel())
    mat=o.active_material
    mat.name='storm_'+stem.split('_')[1]
    mat.use_backface_culling=False
    for i,node in enumerate(mat.node_tree.nodes):
        if node.type!='TEX_IMAGE':continue
        im=node.image
        color=im.colorspace_settings.name=='sRGB'
        size=(1024 if color else 512) if detail==2 else ((640 if "buggy" in stem else 768) if color else 384)
        im.scale(size,size)
        im.filepath_raw=str(tmp/(stem+str(i)+'.png'))
        im.file_format='PNG'
        im.save()
        node.image=bpy.data.images.load(im.filepath_raw)
        if not color:node.image.colorspace_settings.name='Non-Color'
        node.image.pack()
    bpy.data.objects.remove(o,do_unlink=True)
    return a,f,u.reshape(-1,3,2),mat

def part(name,mask,points,pivot,counts,largest=False):
    ids,faces=np.unique(tri[mask],return_inverse=True)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata((points[ids]-pivot).tolist(),[],faces.reshape(-1,3).tolist())
    mesh.uv_layers.new().data.foreach_set('uv',uv[mask].ravel())
    bm=bmesh.new();bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000005)
    if largest:
        remain=set(bm.verts);groups=[]
        while remain:
            q=[remain.pop()];group=[]
            while q:
                a=q.pop();group.append(a)
                for e in a.link_edges:
                    v=e.other_vert(a)
                    if v in remain:remain.remove(v);q.append(v)
            groups.append(group)
        groups.sort(key=len,reverse=True)
        bmesh.ops.delete(bm,geom=[v for g in groups[1:] for v in g],context='VERTS')
    bm.to_mesh(mesh);bm.free();mesh.update()
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
    o.location=pivot
    mesh.materials.append(mat)
    bpy.context.view_layer.objects.active=o
    d=o.modifiers.new('Local budget','DECIMATE')
    d.ratio=min(1,counts[detail]/len(mesh.polygons))
    d.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=d.name)
    mesh.validate()
    for f in mesh.polygons:f.use_smooth=True
    mesh.update()
    print(name,len(mesh.polygons),flush=True)
    return o

def driver():
    x,y,z=pts[tri].mean(1).T
    head=(z>.474)|((z>.462)&(y<-.092)&(abs(x)<.116))
    arm=(z>.255)&(z<.461)&(abs(x)>.099+.48*(.41-z))&~head
    arm|=(x<-.17)&(z>.31)&(z<.48)
    fingers=(y<-.084)&(x>.106)&(z>.265)&(z<.402)
    arm|=fingers
    hp=(pts-[.012,-.03,.472])*[1.96,1.87,1.93]+[0,.026,1.522]
    face=part('helmet',head,hp,(0,.026,1.522),(5610,2260,75000))
    # Knees come up in front of the cushion, then the shins descend into the footwell.
    body=(pts-[.008,-.045,.26])*[2.34,2.42,2.52]+[0,.128,.933]
    t=np.clip((.286-pts[:,2])/.149,0,1)
    foot=np.clip((.137-pts[:,2])/.131,0,1)
    body[:,0]*=1-.61*t
    body[:,1]-=.354*t-.035*foot
    body[:,2]+=.411*t+.194*foot
    # Roll both cut edges back inside the shoulder instead of exposing the open scan.
    margin=abs(pts[:,0])-.099-.48*(.41-pts[:,2])
    joint=np.clip((pts[:,2]-.347)/.043,0,1)
    fade=joint*np.clip(1+margin/.037,0,1)
    shoulder=np.array([.198,.126,1.359])
    sockets=np.tile(shoulder,(len(pts),1))
    sockets[:,0]*=np.sign(pts[:,0])
    body+=fade[:,None]*(sockets-body)*.9
    neck=np.clip((pts[:,2]-.413)/.059,0,1)
    body[:,1]-=.115*neck
    body[:,2]+=.112*neck*np.clip((.104-abs(pts[:,0]))/.045,0,1)
    body[:,2]-=.018*np.clip((.26-pts[:,2])/.04,0,1)*np.clip((.095-abs(pts[:,0]))/.031,0,1)
    body[:,1]-=.046*np.clip((pts[:,2]-.39)/.053,0,1)*np.clip((body[:,1]-.178)/.08,0,1)
    body[:,2]+=.075*np.clip((-pts[:,0]-.132)/.041,0,1)*np.clip((.262-pts[:,2])/.084,0,1)
    torso=part('pilot',~(arm|head),body,(0,.128,.933),(1910,805,32000),True)
    # Preserve the fingers and wrap the wrist axis toward the 9/3 o'clock grip.
    fist=np.array([.174,-.100,.331])

    grip=np.array(rim)+[.223,0,0]
    elbow=np.array([.278,-.097,1.248])
    upper=np.clip((pts[:,1]+.084)/.039,0,1)
    u=np.clip((pts[:,1]+.075)/.058,0,1)
    v=np.clip((pts[:,2]-.355)/.078,0,1)*upper
    f=(pts-fist)*1.59+grip
    e=(pts-[.14,-.014,.355])*1.93+elbow
    a=(pts-[.11,-.024,.433])*2.21+shoulder
    hand=(f+(e-f)*u[:,None])*(1-v[:,None])+a*v[:,None]
    hand+=np.clip(1-margin/.031,0,1)[:,None]*(upper*joint)[:,None]*(shoulder-hand)*.92
    left=part('arm_l',arm&(x>0),hand,shoulder,(1060,445,16400),True)
    right=left.copy();right.data=left.data.copy()
    bpy.context.collection.objects.link(right)
    right.name='arm_r';right.location.x*=-1
    from mathutils import Matrix
    right.data.transform(Matrix.Diagonal((-1,1,1,1)))
    right.data.flip_normals()
    return [face,torso,left,right]

def wheel_control():
    # Scan has no clearance between the handwheel rim and the dashboard.
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.mesh.primitive_torus_add(major_radius=.223,minor_radius=.024,major_segments=32,minor_segments=7,location=rim,rotation=(pi/2,0,0))
    o=bpy.context.object
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=False)
    o.name='steering'
    pieces=[o]
    for ang in [0,pi,-pi/2]:
        vec=V((math.cos(ang),0,math.sin(ang)))
        bpy.ops.mesh.primitive_cylinder_add(vertices=7,radius=.019,depth=.214,location=rim+vec*.108,rotation=vec.to_track_quat('Z','Y').to_euler())
        pieces.append(bpy.context.object)
    for offset,length,radius in [(0,.067,.062),(-.084,.162,.029)]:
        bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=radius,depth=length,location=rim+V((0,offset,0)),rotation=(pi/2,0,0))
        pieces.append(bpy.context.object)
    for p in pieces:p.select_set(True)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.join()
    bm=bmesh.new();bm.from_mesh(o.data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces));bm.to_mesh(o.data);bm.free()
    m=bpy.data.materials.new('wheel_leather')
    m.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.027,.021,.018,1)
    o.data.materials.append(m)
    for f in o.data.polygons:f.use_smooth=True
    return o

def kart():
    x,y,z=pts[tri].mean(1).T
    fr=np.hypot(y+.299,z-.147)
    bk=np.hypot(y-.249,z-.147)
    tires=(abs(x)>.191)&((fr<.154)|(bk<.152))
    ring=(abs(x)<.113)&(y>-.148+.235*(z-.4))&(y<-.018)&(z>.307)
    seat=(abs(x)<.138)&(y>-.055)&(y<.229)&(z>.25)&((z<.335)|(y>.109+.244*(z-.32)))
    brake=(y>.374)&(abs(abs(x)-.188)<.03)&(abs(z-.36)<.04)
    beams=(y<-.463)&(np.hypot(abs(x)-.155,z-.318)<.039)
    shell=pts*[3.17,3.15,3.04]
    shell[:,1]+=.07
    # Move the upper cage behind the swept lightning crest, maintain joined struts.
    shell[:,1]+=.141*np.clip((pts[:,2]-.438)/.19,0,1)*np.clip((pts[:,1]-.075)/.08,0,1)
    shell[:,1]-=.19*np.clip((-.066-pts[:,1])/.067,0,1)*np.clip((pts[:,1]+.288)/.097,0,1)*np.clip((.183-abs(pts[:,0]))/.052,0,1)
    # Lower the cushion lip. Pull inner wheel tubs away from tread at steering lock.
    X,Y,Z=pts.T
    shell[:,2]-=.09*np.clip((.14-abs(X))/.045,0,1)*np.clip((Y+.108)/.068,0,1)*np.clip((.111-Y)/.078,0,1)*np.clip((Z-.206)/.06,0,1)
    bay=np.clip((.215-abs(Y+.299))/.104,0,1)*np.clip((.307-Z)/.104,0,1)
    shell[:,0]*=1-.245*bay*np.clip((.254-abs(X))/.054,0,1)
    shell[:,1]+=.027*np.clip((.085-abs(Y+.142))/.037,0,1)*np.clip((abs(X)-.195)/.028,0,1)*np.clip((.28-Z)/.075,0,1)
    shell[:,0]*=1-.094*np.clip((.222-abs(X))/.04,0,1)*np.clip((.154-abs(Y-.249))/.059,0,1)*np.clip((.29-Z)/.09,0,1)
    out=[]
    for name,mask,budget in [('coachwork',~(tires|ring|seat|brake|beams),(5790,2780,99700)),('seat',seat,(535,274,9520)),('brake_lights',brake,(148,67,2500)),('running_lights',beams,(148,67,2500))]:
        obj=part(name,mask,shell,(0,0,0),budget)
        if name=='seat':obj.location.z=.032
        if name.endswith('_lights'):
            obj.data.materials[0]=mat.copy()
            bs=obj.active_material.node_tree.nodes.get('Principled BSDF')
            bs.inputs['Emission Color'].default_value=(1,.035,.004,1) if name=='brake_lights' else (1,.76,.48,1)
            bs.inputs['Emission Strength'].default_value=.2
        out.append(obj)
    # One intact front contact patch instanced at all four hubs. The spare stays with the shell.
    rad=.448
    local=(pts-[.275,-.299,.147])*[3.15,3.05,3.05]
    norm=np.linalg.norm(local[:,1:],axis=1)
    local[:,1:]*=(np.minimum(norm,rad)/np.maximum(1e-6,norm))[:,None]
    tire=part('wheel_front_l',(x>.194)&(fr<.153),local,(0,0,0),(1390,628,19800),True)
    for label,depth in [('front',-.872),('back',.854)]:
        for side,sign in [('l',1),('r',-1)]:
            w=tire if label=='front' and sign==1 else tire.copy()
            if w!=tire:bpy.context.collection.objects.link(w)
            w.name='wheel_'+label+'_'+side
            w.location=(sign*.873,depth,rad)
            w.rotation_euler.z=0 if sign==1 else pi
            out.append(w)
    return out+[wheel_control()]

def export(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    dest=assets/(('lobby/shanshan' if name=='standing' else 'pilot/shanshan_'+name+str(detail))+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest),use_selection=True,export_format='GLB',export_yup=True,export_tangents=True,export_image_format='JPEG',export_jpeg_quality=82 if name=="kart" else 86,export_animations=False)
    d=bytearray(dest.read_bytes());doc=json.loads(d[20:20+int.from_bytes(d[12:16],'little')])
    # UV seams collapsed to points can yield a zero tangent. Complete the
    # orthonormal basis only for those vertices, retaining handedness.
    base=28+int.from_bytes(d[12:16],'little')
    def vec(idx,dim):
        access=doc['accessors'][idx]
        view=doc['bufferViews'][access['bufferView']]
        assert access['componentType']==5126 and view.get('byteStride',4*dim)==4*dim
        return np.frombuffer(d,'<f4',count=access['count']*dim,offset=base+view.get('byteOffset',0)+access.get('byteOffset',0)).reshape(-1,dim)
    for m in doc['meshes']:
        for p in m['primitives']:
            a=p['attributes']
            if 'TANGENT' not in a:continue
            tang=vec(a['TANGENT'],4)
            bad=np.linalg.norm(tang[:,:3],axis=1)<.01
            if not bad.any():continue
            normals=vec(a['NORMAL'],3)[bad]
            axis=np.eye(3)[np.argmin(abs(normals),axis=1)]
            basis=np.cross(normals,axis)
            tang[bad,:3]=basis/np.linalg.norm(basis,axis=1)[:,None]
            print('REPAIRED',name,detail,bad.sum())
    dest.write_bytes(d)
    assert len(doc['images'])==3
    n=sum(len(o.data.loop_triangles) for o in objects)
    print('PASS',name,detail,n,len(d),flush=True)

def master(objects):
    arm=bpy.data.armatures.new('lightning_rig')
    rig=bpy.data.objects.new('lightning_rig',arm)
    bpy.context.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='EDIT')
    for o in objects:
        bone=arm.edit_bones.new(o.name)
        bone.head=o.location;bone.tail=o.location+V((0,.13,0))
    bpy.ops.object.mode_set(mode='OBJECT')
    for o in objects:
        if o.data.users>1:o.data=o.data.copy()
        g=o.vertex_groups.new(name=o.name)
        g.add(range(len(o.data.vertices)),1,'REPLACE')
        o.modifiers.new('Drive','ARMATURE').object=rig
    pose=rig.pose.bones
    for frame in range(1,62,3):
        t=(frame-1)/60*2*pi
        q=Quaternion((0,-1,0),.45*math.sin(t))
        pose['steering'].rotation_quaternion=q
        pose['helmet'].rotation_quaternion=Quaternion((0,0,1),.29*math.sin(t))
        for side,s in [('l',1),('r',-1)]:
            a=pose['arm_'+side]
            v=rim-bpy.data.objects[a.name].location
            u=V((s*.223,0,0))
            a.rotation_quaternion=(v+u).rotation_difference(v+q@u)
            a.scale=(((v+q@u).length/(v+u).length),)*3
        for bone in pose:
            for prop in ['rotation_quaternion','scale']:bone.keyframe_insert(prop,frame=frame)
    scene,c=studio(3.95,V((0,0,1.24)))
    scene.frame_end=61;scene.frame_set(1)
    c.location=(-4,-6,3.1);c.rotation_euler=(V((0,0,1.24))-c.location).to_track_quat('-Z','Y').to_euler()
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'shanshan.blend'),compress=True)

with tempfile.TemporaryDirectory() as temp:
    tmp=Path(temp)
    for detail in ([2] if 'master' in sys.argv else [0] if 'quick' in sys.argv else [0,1,2]):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        pts,tri,uv,mat=load('shanshan_raw')
        if detail==2 and 'master' not in sys.argv:
            show=part('shanshan_standing',np.ones(len(tri),bool),pts,(0,0,0),(0,0,27600))
            if 'rider' not in sys.argv:export('standing',[show])
            show.hide_set(True);show.hide_render=True
        rider=driver()
        if detail<2 and 'rider' in sys.argv:
            export('driver',rider)
            continue
        pts,tri,uv,mat=load('shanshan_yellow_buggy_raw')
        car=kart()
        if detail==2:
            master(rider+car)
        else:export('driver',rider);export('kart',car)
