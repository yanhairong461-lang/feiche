"""Two Hunyuan pairs. Preserve scan UVs, separate moving parts and resample rolling surfaces."""
import sys, tempfile, math, json, hashlib
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from pack import compact
from proof import bpy,source,here,assets,studio,Vector
import numpy as np, bmesh
from mathutils import Quaternion, Matrix
from math import pi
V=Vector
def load(kind):
    src=source(key,kind)
    stem=src.stem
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
    mat.name=stem
    mat.use_backface_culling=False
    for i,node in enumerate(mat.node_tree.nodes):
        if node.type!='TEX_IMAGE':continue
        im=node.image
        color=im.colorspace_settings.name=='sRGB'
        size=(1024 if color else 512) if detail==2 else ((544 if kind else 640) if color else 256)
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
    if largest or name in ('helmet','pilot'):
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
        bmesh.ops.delete(bm,geom=[v for g in groups[1:] if largest or len(g)<210 for v in g],context='VERTS')
    if name in ('helmet','arm_l','pilot','tail'):
        # Cap socket cuts before simplification. Use a nearby boundary
        # texel instead of interpolating through unrelated UV islands.
        edges=[e for e in bm.edges if e.is_boundary]
        layer=bm.loops.layers.uv.active
        if edges:
            samples={v:e.link_loops[0][layer].uv.copy() for e in edges for v in e.verts}
            caps=bmesh.ops.holes_fill(bm,edges=edges,sides=0)['faces']
            for face in caps:
                tex=samples[face.verts[0]]
                for loop in face.loops:loop[layer].uv=tex
            bmesh.ops.triangulate(bm,faces=caps)
    bm.to_mesh(mesh);bm.free();mesh.update()
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
    o.location=pivot
    mesh.materials.append(mat)
    bpy.context.view_layer.objects.active=o
    wrap=stone and name=='arm_l' and detail<2
    if wrap:
        # Several hundred tiny overlapping scan patches around the fingers
        # absorb the collapse budget. Rebuild one manifold surface first.
        original=mesh.copy()
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        mesh.remesh_voxel_size=.010
        bpy.ops.object.voxel_remesh()
        mesh=o.data
        bm=bmesh.new();bm.from_mesh(mesh)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        bm.to_mesh(mesh);bm.free();mesh.update()
    d=o.modifiers.new('Local budget','DECIMATE')
    d.ratio=min(1,counts[detail]/len(mesh.polygons))
    d.use_collapse_triangulate=True
    if name=='helmet' or name.endswith('_standing'):
        # Protect eyes, mouth and crest from unnecessary edge collapses.
        local=np.asarray([v.co[:] for v in mesh.vertices])
        x,y,z=local.T
        if name=='helmet':keep=(y<-.08)|(z>.16)
        else:keep=z>(.6 if stone else .56)
        group=o.vertex_groups.new(name='detail')
        group.add(range(len(mesh.vertices)),.36,'REPLACE')
        group.add(np.flatnonzero(keep).tolist(),.72,'REPLACE')
        if name=='helmet':
            face=(y<-.207)&(z>.232)&(z<.543) if stone else (y<-.133)&(z>.19)&(z<.57)
            group.add(np.flatnonzero(face).tolist(),.89,'REPLACE')
        d.vertex_group=group.name
        d.invert_vertex_group=True
        d.vertex_group_factor=1.1
    bpy.ops.object.modifier_apply(modifier=d.name)
    if wrap:
        from mathutils.bvhtree import BVHTree
        surface=BVHTree.FromPolygons([v.co for v in original.vertices],[f.vertices[:] for f in original.polygons])
        layer=mesh.uv_layers.active or mesh.uv_layers.new()
        for f in mesh.polygons:
            center,_,idx,_=surface.find_nearest(f.center)
            src=original.polygons[idx]
            patch=[original.uv_layers.active.data[k].uv.copy() for k in src.loop_indices]
            # Sample the closest triangle, keeping all three corners in one
            # UV chart instead of interpolating across the atlas.
            a,b,c=[original.vertices[k].co for k in src.vertices]
            from mathutils.geometry import barycentric_transform
            for k in f.loop_indices:
                q=mesh.vertices[mesh.loops[k].vertex_index].co
                mapped=barycentric_transform(q,a,b,c,*[v.to_3d() for v in patch]).to_2d()
                layer.data[k].uv=patch[0]+(mapped-patch[0]).normalized()*min(.011,(mapped-patch[0]).length)
        charts={}
        for loop in mesh.loops:
            entry=layer.data[loop.index]
            groups=charts.setdefault(loop.vertex_index,[])
            for g in groups:
                if (g[0]-entry.uv).length<.024:
                    g.append(entry.uv.copy());break
            else:groups.append([entry.uv.copy()])
        for loop in mesh.loops:
            entry=layer.data[loop.index]
            g=next(g for g in charts[loop.vertex_index] if (g[0]-entry.uv).length<.024)
            entry.uv=sum(g[1:],g[0])/len(g)
        bpy.data.meshes.remove(original)
    mesh.validate()
    for f in mesh.polygons:f.use_smooth=True
    mesh.update()
    print(name,len(mesh.polygons),flush=True)
    return o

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
    for offset,length,radius in [(0,.067,.062),(-.046,.102,.028)]:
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

def export(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects:o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    dest=assets/(('lobby/'+key if name=='standing' else 'pilot/'+key+'_'+name+str(detail))+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(dest),use_selection=True,export_format='GLB',export_yup=True,export_tangents=name=="kart",export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_image_format='JPEG',export_jpeg_quality=82 if name=="kart" else 86,export_animations=False)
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
    if name!="kart":d=compact(d)
    dest.write_bytes(d)
    assert len(doc['images'])==3
    n=sum(len(o.data.loop_triangles) for o in objects)
    print('PASS',name,detail,n,len(d),flush=True)

def master(objects):
    arm=bpy.data.armatures.new(key+'_rig')
    rig=bpy.data.objects.new(key+'_rig',arm)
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
    bpy.ops.wm.save_as_mainfile(filepath=str(here/(key+'.blend')),compress=True)

def arm_pair(mask,base,socket,knuckle,shoulder):
    a=V(shoulder);target=rim+V((.223,0,0))
    axis=np.array(knuckle)-socket
    rotation=np.array(V(axis).rotation_difference(target-a).to_matrix())
    # Stretch the elbow, preserve knuckle volume near the rim.
    rel=base-socket
    t=np.clip(rel@axis/(axis@axis),0,1)
    span=(target-a).length
    width=1.27 if stone else 2.13
    posed=rel@rotation.T*width+np.array(a)
    posed+=np.outer(t*t*(3-2*t),np.array((target-a).normalized())*(span-np.linalg.norm(axis)*width))
    if stone:
        # Preserve the fist around the grip, without stretching the fingers
        # along the reach of the whole arm.
        t=np.clip((t-.49)/.4,0,1)
        posed+=(np.array(target)-posed)*(.21*t[:,None])
    else:
        # Round the shoulder into the socket while leaving the hand unchanged.
        posed[:,0]+=.046*(1-t)**2
        posed[:,2]+=.022*(1-t)**2
    arm=part('arm_l',mask,posed,shoulder,(1070,470,16400),True)
    mirror=arm.copy();mirror.data=arm.data.copy()
    bpy.context.collection.objects.link(mirror)
    mirror.name='arm_r';mirror.location.x*=-1
    mirror.data.transform(Matrix.Diagonal((-1,1,1,1)))
    mirror.data.flip_normals()
    return [arm,mirror]

def driver():
    a=pts.astype(float)
    if stone:
        a=a@np.array(Matrix.Rotation(-.55,3,'Z')).T
    if detail==2:
        show=part(key+'_standing',np.ones(len(tri),bool),a,(0,0,0),(0,0,26000))
        show.data.update()
        export('standing',[show])
        show.hide_set(True);show.hide_render=True
    x,y,z=a[tri].mean(1).T
    X,Y,Z=a.T
    if stone:
        hand=(abs(x)>.285)&(z<.502)&(abs(x)>.27+np.maximum(0,.26-z)*.87)
        arm=arm_pair(hand&(x>0),a,[.398,.064,.492],[.427,-.048,.283],[.579,.045,1.78])
        p=a*1.72+[0,-.028,.833]
        # Fold the lower legs into the footwell. Preserve the heavy shoulders.
        t=np.clip((.31-Z)/.235,0,1)
        p[:,1]-=.445*t
        p[:,2]-=.03*t+.205*np.clip((.452-Z)/.188,0,1)
        p[:,1]+=.124*np.clip((.45-Z)/.16,0,1)*(1-t)
        p[:,0]*=1-.25*t
        # Fit the feet and pelvis to the measured floor and raised cushion.
        # Restrict the warp to the lower body and the back of the shoulders.
        leg=np.clip((.31-Z)/.16,0,1)
        p[:,1]+=.036*(1-leg)*np.clip((.44-Z)/.12,0,1)
        p[:,1]=p[:,1]*(1-leg)+(-.31+.57*Y+.09*np.clip(Z/.24,0,1))*leg
        p[:,0]*=1-.15*leg
        p[:,2]+=np.maximum(0,.81-p[:,2])*.62+.012*leg
        seat=np.clip((p[:,1]+.094)/.07,0,1)
        floor=1.116-.03*np.clip((.04-p[:,1])/.10,0,1)
        p[:,2]+=seat*np.maximum(0,floor-p[:,2])*.98
        spine=np.maximum(0,p[:,1]-.055)
        p[:,1]-=spine*(.43-.14*np.clip((p[:,2]-1.53)/.28,0,1))
        boundary=.46
        upper=z>boundary
        top=p.copy()
        top[:,2]-=.054*np.clip((.544-Z)/.073,0,1)
        head=part('helmet',upper&~hand,top,(0,-.018,1.65),(6390,2950,116000))
        chest=part('pilot',~(upper|hand),p,(0,0,1.07),(1370,660,23000))
        return [head,chest]+arm
    # Rearfix has a separate sweep of hair at the nape. Leave it on the head.
    tail=(z<.47)&(y>.015)&((x<-.081)|((y>.043)&(z>.208)))
    hand=(z<.52)&(z>.29)&(y<.015)&((x>.126)|(x<-.039))&~tail
    hand&=(z>.355)|(x<-.102)
    arm=arm_pair(hand&(x>.10),a,[.132,-.091,.48],[.257,-.158,.421],[.135,.108,1.226])
    upper=(z>.527)|((z>.465)&(y>.035))
    p=(a-[.052,-.11,.30])*2.39+[0,.118,.792]
    t=np.clip((.32-Z)/.245,0,1)
    p[:,1]-=.60*t
    p[:,0]*=1-.51*t
    p[:,2]+=.41*t-.116*np.clip((.44-Z)/.16,0,1)
    top=p.copy()
    top[:,2]-=.048*np.clip((.578-Z)/.054,0,1)*np.clip((.025-Y)/.053,0,1)
    shoulder=np.clip((abs(X-.045)-.042)/.04,0,1)*np.clip((Z-.405)/.05,0,1)
    p[:,0]-=np.sign(X-.045)*.044*shoulder
    leg=np.clip((.315-Z)/.108,0,1)
    p[:,1]=(1-leg)*p[:,1]+leg*(-.206+.49*(Y+.095)+.042*Z/.21)
    p[:,2]+=.082*leg-.151*(1-leg)*np.clip((.389-Z)/.105,0,1)
    seat=np.clip((p[:,1]+.074)/.08,0,1)
    p[:,2]+=seat*np.maximum(0,.609-p[:,2])*.98
    face=part('helmet',upper,top,(0,.085,1.36),(4830,2360,103000))
    chest=part('pilot',~(upper|hand|tail),p,(0,.11,.78),(1760,830,32000),True)
    # Route the flexible tail around the left rail of the seat.
    fin=(a-[.052,-.11,.30])*2.39+[0,.118,.792]
    bend=np.clip((.012-X)/.21,0,1)
    fin[:,2]+=.525*bend+.065+.090*np.sin(np.pi*bend)
    fin[:,1]-=.22+.145*bend
    fin[:,0]*=.952
    fluke=part('tail',tail,fin,(-.13,.18,.822),(1080,500,17800),True)
    return [face,chest,fluke]+arm

def kart():
    # Coordinates measured in the source glTF, converted to Blender Z-up.
    x,y,z=pts[tri].mean(1).T
    if stone:
        axles=[-.305,.293]
        rad=.155; outer=.159; wc=.271
        sx,sy,sz=3.23,3.028,3.01
        mount=.885;dy=.006
        spoke=(abs(x)<.11)&(y>-.197)&(y<-.079)&(z>.36) | ((abs(x)<.11)&(y>-.214)&(y<-.18)&(z>.485))
        seat=(abs(x)<.16)&(y>.05)&(y<.159)&(z>.308)
        lamp=(y<-.479)&(abs(abs(x)-.184)<.04)&(abs(z-.359)<.036)
        stop=(y>.476)&(abs(abs(x)-.206)<.028)&(abs(z-.383)<.026)
    else:
        axles=[-.271,.26]
        rad=.151;outer=.155;wc=.273
        sx,sy,sz=3.04,2.93,2.93
        mount=.833;dy=.031
        spoke=(abs(x)<.121)&(y>-.18)&(y<-.019)&(z>.30)
        spoke|=(abs(x)<.139)&(y>-.128)&(y<-.009)&(z>.217)
        seat=(abs(x)<.161)&(y>.115)&(y<.223)&(z>.227)
        lamp=(y<-.423)&(abs(x)>.088)&(abs(x)<.244)&(abs(z-.168-.40*abs(x))<.015)
        stop=(y>.420)&(abs(abs(x)-.162)<.062)&(abs(z-.278)<.011)
    rings=[np.hypot(y-axis,z-rad) for axis in axles]
    tire=(abs(x)>(.155 if stone else .161))&(np.minimum(*rings)<outer)
    shell=pts*[sx,sy,sz]+[0,dy*sy,0]
    # Clear the inboard shoulder of each tyre under steering lock.
    X,Y,Z=shell.T
    arc=np.minimum(*[np.hypot(Y-(axis+dy)*sy,Z-rad*sz) for axis in axles])
    shell[:,0]*=1-.15*np.clip((rad*sz+.075-arc)/.075,0,1)*np.clip((mount-abs(X))/.19,0,1)
    if stone:
        cushion=np.clip((.162-abs(pts[:,0]))/.048,0,1)*np.clip((.136-abs(pts[:,1]-.04))/.068,0,1)
        shell[:,2]+=.184*cushion*np.clip((Z-.62)/.27,0,1)*np.clip((1.48-Z)/.46,0,1)
    if not stone:
        # Lower the headrest to clear the base of the swept-back fins.
        shell[:,2]-=.60*np.maximum(0,Z-.94)*np.clip((.18-abs(pts[:,0]))/.023,0,1)*np.clip((.243-pts[:,1])/.028,0,1)
    keep=~(spoke|tire) & ~((abs(x)>.137)&(z<.087)&(np.minimum(*rings)<.19))
    objects=[]
    for name,m,budget in [('coachwork',~(seat|lamp|stop),(5480,2860,106000)),('seat',seat,(630,284,11400)),('running_lights',lamp,(260,136,3400)),('brake_lights',stop,(230,124,3600))]:
        o=part(name,keep&m,shell,(0,0,0),budget)
        if name.endswith('_lights'):
            o.data.materials[0]=mat.copy()
            bs=o.active_material.node_tree.nodes.get('Principled BSDF')
            bs.inputs['Emission Color'].default_value=(1,.015,.006,1) if name=='brake_lights' else ((1,.56,.14,1) if stone else (.04,.8,1,1))
            bs.inputs['Emission Strength'].default_value=.5 if stone or name=='brake_lights' else .155
        objects.append(o)
    # Retain the actual scanned rim, spokes and UVs; one shared rolling mesh.
    r=rad*sz
    local=(pts-[wc,axles[0],rad])*[sx,sz,sz]
    wheel=part('wheel_front_l',tire&(x>0)&(rings[0]<outer),local,(0,0,0),(1820,824,48000),True)
    for v in wheel.data.vertices:
        radius=math.hypot(v.co.y,v.co.z)
        if radius>r*.92:
            u=np.clip((radius/r-.92)/.061,0,1)
            factor=(1-u)+u*r/radius
            v.co.y*=factor;v.co.z*=factor
    wheel.data.update()
    for label,axis in zip(['front','back'],axles):
        for side,sign in [('l',1),('r',-1)]:
            w=wheel if label=='front' and sign==1 else wheel.copy()
            if w!=wheel:bpy.context.collection.objects.link(w)
            w.name='wheel_'+label+'_'+side
            w.location=(sign*mount,(axis+dy)*sy,r)
            w.rotation_euler.z=0 if sign==1 else pi
            objects.append(w)
    control=wheel_control()
    hub=rim+V((0,-.075,0))
    base=V((0,-.763,1.19) if stone else (0,-.51,.80))
    bpy.ops.mesh.primitive_cylinder_add(vertices=10,radius=.035,depth=(hub-base).length,location=(base+hub)*.5,rotation=(base-hub).to_track_quat('Z','Y').to_euler())
    post=bpy.context.object
    post.name='column'
    bm=bmesh.new();bm.from_mesh(post.data)
    bmesh.ops.triangulate(bm,faces=list(bm.faces));bm.to_mesh(post.data);bm.free()
    post.data.uv_layers.remove(post.data.uv_layers[0])
    post.data.materials.append(control.active_material)
    return objects+[control,post]

for key in ['shidun','paopao']:
    if 'only' in sys.argv and key not in sys.argv:continue
    stone=key=='shidun'
    rim=V((0,-.516,1.502) if stone else (0,-.295,1.115))
    with tempfile.TemporaryDirectory() as temp:
        tmp=Path(temp)
        for detail in ([0] if 'quick' in sys.argv else [0,1,2]):
            bpy.ops.wm.read_factory_settings(use_empty=True)
            pts,tri,uv,mat=load(0)
            rider=driver()
            pts,tri,uv,mat=load(1)
            car=kart()
            if detail==2:master(rider+car)
            else:export('driver',rider);export('kart',car)
