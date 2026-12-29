"""Gulu pilot. Blender 5.3.1. Keep source UV loops, fit measured wheel profile, pose rigid links."""
import sys, tempfile, math, json, hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from proof import bpy,raw,here,assets,studio,Vector
import numpy as np, bmesh
from mathutils import Quaternion
from math import pi
V=Vector
rim=V((0,-.484,1.246))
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
    mat.name='lunar_'+stem.split('_')[1]
    mat.use_backface_culling=False
    for i,node in enumerate(mat.node_tree.nodes):
        if node.type!='TEX_IMAGE':continue
        im=node.image
        color=im.colorspace_settings.name=='sRGB'
        size=(1024 if color else 512) if detail==2 else ((512 if "ufo" in stem else 640) if color else 256)
        if stem=='gulu_raw':
            # Reserve a UV strip for a stable iris across the three levels of detail.
            strip=size//8
            im.scale(size,size-strip)
            pixels=np.empty((size,size,4),'f')
            im.pixels.foreach_get(pixels[strip:].ravel())
            pixels[:strip]=(0.92,.91,.96,1) if color else ((.5,.5,1,1) if any(link.to_node.type=='NORMAL_MAP' for link in node.outputs[0].links) or pixels[strip:,:,2].mean()>.8 else (1,.35,0,1))
            if color:
                v,u0=np.mgrid[:strip,:size]
                u0=(u0+.5-size*.5)/strip
                v=(v+.5-strip*.5)/strip
                r=np.hypot(u0,v)
                green=.53-1.38*v+.045*np.sin(np.arctan2(v,u0)*41)
                for ch,val in enumerate((green*.21,green,green*.048)):
                    pixels[:strip,:,ch]=np.where(r<.128,.004,np.where(r<.216,val,np.where(r<.233,.021,pixels[:strip,:,ch])))
                pixels[:strip,:,:3][np.hypot(u0-.084,v-.113)<.046]=.99
                pixels[:strip,:,:3][np.hypot(u0+.079,v-.073)<.019]=.82
            im.scale(size,size)
            im.pixels.foreach_set(pixels.ravel())
            im.update()
        else:im.scale(size,size)
        im.filepath_raw=str(tmp/(stem+str(i)+'.png'))
        im.file_format='PNG'
        im.save()
        node.image=bpy.data.images.load(im.filepath_raw)
        if not color:node.image.colorspace_settings.name='Non-Color'
        node.image.pack()
    bpy.data.objects.remove(o,do_unlink=True)
    if stem=='gulu_raw':u[:,1]=.125+u[:,1]*.875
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
    if name=='helmet':
        # Close the scar where the right fist touched the cheek. Sample adjacent
        # purple skin, never smear the mouth or white of the eye into the patch.
        edges=[e for e in bm.edges if e.is_boundary and all(v.co.z>-.39 for v in e.verts)]
        if edges:
            layer=bm.loops.layers.uv.active
            texel=edges[0].link_loops[0][layer].uv.copy()
            patch=bmesh.ops.holes_fill(bm,edges=edges,sides=0)['faces']
            for f in patch:
                for l in f.loops:l[layer].uv=texel
            bmesh.ops.triangulate(bm,faces=patch)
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
    if name in ('helmet','gulu_standing'):
        from mathutils import Matrix
        inv=np.array(Matrix.Rotation(.286,3,'Z')).T
        pos=np.array([v.co[:] for v in mesh.vertices])
        if name=='helmet':pos=pos@inv/1.73+[.008,.051,.513]
        a,b,c=(pos-[.108,-.189,.573]).T
        U=.943*a+.333*b
        W=c+.109*b
        idx=np.array([p.vertices[:] for p in mesh.polygons])
        near=(np.hypot(U,W)<.063)&(b<.052)
        sel=near[idx].any(1)&(b[idx].max(1)<.083)
        tex=mesh.uv_layers.active.data
        for k in np.flatnonzero(sel):
            for loop in mesh.polygons[int(k)].loop_indices:
                h=mesh.loops[loop].vertex_index
                tex[loop].uv=(.5+U[h]*.583,.0625+np.clip(W[h]*.583,-.059,.059))

    for f in mesh.polygons:f.use_smooth=True
    mesh.update()
    print(name,len(mesh.polygons),flush=True)
    return o

def driver():
    from mathutils import Matrix
    x,y,z=pts[tri].mean(1).T
    # One intact clenched palm on the scan. Keep its thumb and finger UVs.
    arm=((x>.158)&(z>.19)&(z<.293))|((x>.227)&(y<.001)&(z>.25)&(z<.39))
    arm|=(x<-.161)&(z>.21)&(z<.423)&((z<.291)|((x<-.181)&(y<-.064)&(x+.54*y<-.261)))
    arm|=(z<.315)&(z>.207)&(abs(x)>.163)
    head=(z>.27)&~arm
    handmask=(x>.217)&(y<-.021)&(z>.228)&(z<.388)
    antenna=(z>.727)&(abs(x)>.097+.22*(.757-z))&((y>.001)|(z>.782))
    hp=(pts-[.008,.051,.513])@np.array(Matrix.Rotation(-.286,3,'Z')).T*1.73+[0,.022,1.858]
    # Taper the original neck seam inside the seated body.
    w=np.clip((.324-pts[:,2])/.053,0,1)
    hp[:,:2]*=(1-.6*w[:,None])
    hp[:,2]-=.015*w
    face=part('helmet',head&~antenna,hp,(0,.022,1.858),(4660,2060,72000),True)
    rods=[]
    for side,sign in [('l',1),('r',-1)]:
        mask=antenna&(sign*x>0)
        pivot=hp[tri[mask&(z<.758)]].mean((0,1))
        rods.append(part('feel_'+side,mask,hp,pivot,(461,184,8000),True))
    torso=(pts-[0,.032,.266])*[1.67,1.77,2.33]+[0,.128,1.479]
    # Keep both original feet and retract them into the open space ahead of the cushion.
    t=np.clip((.215-pts[:,2])/.084,0,1)
    t=t*t*(3-2*t)
    torso[:,0]*=1-.41*t
    torso[:,1]=(1-t)*torso[:,1]+t*(pts[:,1]*.9-.362)
    torso[:,2]=np.interp(pts[:,2],[0,.088,.138,.184,.205,.246,.273],[.752,.912,1.031,1.109,1.165,1.379,1.506])
    torso[:,2]-=.078*np.clip((pts[:,2]-.221)/.046,0,1)*np.clip((abs(pts[:,0])-.115)/.048,0,1)
    torso[:,1]-=.056*np.clip((pts[:,2]-.222)/.047,0,1)
    body=part('pilot',~(head|arm),torso,(0,.071,1.115),(1310,580,27400),True)
    shoulder=np.array([.161,.116,1.235])
    grip=np.array(rim)+[.223,0,0]
    hand=(pts-[.289,-.068,.309])*1.405+grip
    left=part('arm_l',handmask,hand,shoulder,(568,282,12000),True)
    # Sweep a continuous elbow between the scanned fist and the shoulder.
    bm=bmesh.new();bm.from_mesh(left.data)
    layer=bm.loops.layers.uv.active
    patch=uv[(x>.194)&(x<.213)&(z>.252)&(z<.263)][0].mean(0)
    n=[12,8,24][detail]
    rings=[(.115,.099,1.238,.039),(.175,.078,1.231,.077),(.216,-.016,1.237,.079),
           (.245,-.124,1.212,.074),(.261,-.232,1.203,.071),(.258,-.331,1.218,.065),
           (.24,-.422,1.238,.061),(.224,-.473,1.244,.053)]
    prev=None
    for cx,cy,cz,r in rings:
        ring=[bm.verts.new(np.array([cx+r*math.cos(2*pi*i/n),cy,cz+r*math.sin(2*pi*i/n)])-shoulder) for i in range(n)]
        if prev:
            for i in range(n):
                q=bm.faces.new([prev[i-1],prev[i],ring[i],ring[i-1]])
                for loop in q.loops:loop[layer].uv=patch
                q.smooth=True
        prev=ring
    bmesh.ops.triangulate(bm,faces=list(bm.faces))
    bm.to_mesh(left.data);bm.free();left.data.update()
    right=left.copy();right.data=left.data.copy()
    bpy.context.collection.objects.link(right)
    right.name='arm_r';right.location.x*=-1
    right.data.transform(Matrix.Diagonal((-1,1,1,1)))
    right.data.flip_normals()
    return [face,body,left,right]+rods

def wheel_control():
    # Handwheel pivot follows the shared steering interface.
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
    for offset,length,radius in [(0,.067,.062),(-.145,.302,.028)]:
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

def bucket():
    # Swept padded bucket, curved liner and floor cover the excised scan interior.
    verts=[];faces=[]
    def loft(rows):
        start=len(verts);n=28
        for j,(w,d,y,z) in enumerate(rows):
            for i in range(n):
                a=2*pi*i/n
                verts.append((w*math.cos(a),y+d*math.sin(a),z))
                if j:
                    k=start+n*(j-1);b=(i+1)%n
                    faces.append((k+i,k+b,k+b+n,k+i+n))
    loft([(.001,.001,0,.564),(.64,.727,0,.578),(.698,.801,0,.721),(.694,.798,0,1.082),(.653,.748,0,1.128),(.611,.699,0,1.112),(.586,.679,0,.716),(.001,.001,0,.693)])
    loft([(.003,.003,.094,.712),(.379,.261,.147,.727),(.41,.252,.155,.816),(.379,.232,.159,1.048),(.301,.196,.156,1.132),(.002,.002,.156,1.157)])
    loft([(.002,.002,.39,.787),(.411,.125,.418,.887),(.456,.119,.398,1.151),(.416,.123,.45,1.34),(.345,.105,.477,1.419),(.278,.076,.48,1.445),(.001,.001,.48,1.454)])
    loft([(.001,.001,-.683,.972),(.115,.096,-.688,1.08),(.097,.076,-.685,1.234),(.073,.062,-.685,1.28),(.001,.001,-.685,1.292)])
    # Joined stationary stub axles terminate inside the steering knuckles.
    for depth in [-.736,.736]:
        for side in (-1,1):
            start=len(verts)
            for x,r in [( .388,.071),(.532,.076),(.558,.055),(.712,.055)]:
                for i in range(16):
                    a=side*2*pi*i/16
                    verts.append((side*x,depth+r*math.cos(a),.313+r*math.sin(a)))
            for k in range(3):
                for i in range(16):
                    a=start+k*16+i;b=start+k*16+(i+1)%16
                    faces.append((a,b,b+16,a+16))
    m=bpy.data.meshes.new('seat');m.from_pydata(verts,[],faces);m.update()
    o=bpy.data.objects.new('seat',m);bpy.context.collection.objects.link(o)
    fabric=bpy.data.materials.new('charcoal_leather')
    bs=fabric.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(.023,.016,.033,1)
    bs.inputs['Roughness'].default_value=.61
    o.data.materials.append(fabric)
    for p in m.polygons:p.use_smooth=True
    return o

def tire_profile():
    # Re-topologize the scan as concentric tyre, recessed luminous rim and domed hub.
    # A single vertex-colour stream keeps all four wheels at one draw per wheel.
    dark=(.022,.018,.029,1); black=(.004,.003,.007,1)
    alloy=(.33,.29,.37,1); violet=(.25,.021,.55,1); glow=(.85,.32,1,1)
    rings=[(-.137,.001,black),(-.148,.249,dark),(-.135,.29,dark),(-.11,.31,dark),
           (-.068,.313,dark),(-.061,.304,black),(-.054,.313,dark),(.054,.313,dark),
           (.061,.304,black),(.068,.313,dark),(.11,.31,dark),(.135,.296,dark),
           (.154,.258,dark),(.155,.174,dark),(.144,.163,black),(.148,.154,violet),
           (.16,.14,glow),(.153,.124,violet),(.139,.107,black),(.154,.092,alloy),
           (.171,.074,alloy),(.181,.001,alloy)]
    n=[32,16,96][detail]
    verts=[];faces=[];colors=[]
    for k,(x,r,c) in enumerate(rings):
        for i in range(n):
            a=2*pi*i/n
            verts.append((x,r*math.cos(a),r*math.sin(a)))
            colors.append(c)
            if k:
                b=(k-1)*n;j=(i+1)%n
                faces.append((b+i,b+j,b+j+n,b+i+n))
    m=bpy.data.meshes.new('lunar_tread');m.from_pydata(verts,[],faces);m.update()
    o=bpy.data.objects.new('wheel_front_l',m);bpy.context.collection.objects.link(o)
    attr=m.color_attributes.new(name='trim',type='FLOAT_COLOR',domain='POINT')
    attr.data.foreach_set('color',np.array(colors,'f').ravel())
    tire=bpy.data.materials.new('lunar_rubber')
    tree=tire.node_tree;bs=tree.nodes.get('Principled BSDF')
    bs.inputs['Roughness'].default_value=.49
    trim=tree.nodes.new('ShaderNodeVertexColor');trim.layer_name='trim'
    tree.links.new(trim.outputs['Color'],bs.inputs['Base Color'])
    m.materials.append(tire)
    for p in m.polygons:p.use_smooth=True
    return o

def kart():
    x,y,z=pts[tri].mean(1).T
    x+=.008;y+=.0175
    fr=np.hypot(y+.292,z-.124)
    bk=np.hypot(y-.292,z-.124)
    tires=(abs(x)>.224)&((fr<.128)|(bk<.128))
    # Remove the Hunyuan phantom hands, backrest and floor; preserve the metallic rim.
    cockpit=((x/.257)**2+(y/.3)**2<1.02)&(z>.224)
    lamp=(y<-.46)&(np.hypot(np.maximum(0,abs(abs(x)-.182)-.061),z-.279-.08*(abs(x)-.182))<.014)
    brake=(y>.456)&((np.hypot(abs(x)-.216,z-.286)<.027)|(np.hypot(np.maximum(0,abs(x)-.084),z-.286)<.016))
    shell=(pts+[.008,.0175,0])*[2.499,2.524,2.58]
    X,Y,Z=shell.T.copy()
    # Tuck front wheel wells inwards for lock clearance.
    shell[:,0]*=1-.155*np.clip((.465-abs(Y+.736))/.188,0,1)*np.clip((.682-Z)/.215,0,1)*np.clip((.748-abs(X))/.113,0,1)
    out=[bucket()]
    for name,mask,budget in [('coachwork',~(tires|cockpit|brake|lamp),(4350,2100,92000)),('brake_lights',brake,(351,145,5400)),('running_lights',lamp,(270,124,4400))]:
        obj=part(name,mask,shell,(0,0,0),budget)
        if name.endswith('_lights'):
            obj.data.materials[0]=mat.copy()
            bs=obj.active_material.node_tree.nodes.get('Principled BSDF')
            bs.inputs['Emission Color'].default_value=(1,.09,.64,1) if name=='brake_lights' else (.83,.21,1,1)
            bs.inputs['Emission Strength'].default_value=.65
        out.append(obj)
    rad=.313
    tire=tire_profile()
    for label,depth in [('front',-.736),('back',.736)]:
        for side,sign in [('l',1),('r',-1)]:
            w=tire if label=='front' and sign==1 else tire.copy()
            if w!=tire:bpy.context.collection.objects.link(w)
            w.name='wheel_'+label+'_'+side
            w.location=(sign*.753,depth,rad)
            w.rotation_euler.z=0 if sign==1 else pi
            out.append(w)
    return out+[wheel_control()]

def export(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    dest=assets/(('lobby/gulu' if name=='standing' else 'pilot/gulu_'+name+str(detail))+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest),use_selection=True,export_format='GLB',export_yup=True,export_tangents=True,export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_image_format='JPEG',export_jpeg_quality=82 if name=="kart" else 86,export_animations=False)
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
    arm=bpy.data.armatures.new('lunar_rig')
    rig=bpy.data.objects.new('lunar_rig',arm)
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
    bpy.ops.wm.save_as_mainfile(filepath=str(here/'gulu.blend'),compress=True)

with tempfile.TemporaryDirectory() as temp:
    tmp=Path(temp)
    for detail in ([2] if 'master' in sys.argv else [0] if 'quick' in sys.argv else [0,1,2]):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        pts,tri,uv,mat=load('gulu_raw')
        if detail==2 and 'master' not in sys.argv:
            show=part('gulu_standing',np.ones(len(tri),bool),pts,(0,0,0),(0,0,24400))
            export('standing',[show])
            show.hide_set(True);show.hide_render=True
        rider=driver()
        if detail<2 and 'rider' in sys.argv:
            export('driver',rider)
            continue
        pts,tri,uv,mat=load('gulu_ufo_kart_raw')
        car=kart()
        if detail==2:
            master(rider+car)
        else:export('driver',rider);export('kart',car)
