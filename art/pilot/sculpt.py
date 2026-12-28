"""Surgical extraction in the high mesh's actual measured frame."""
import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import inspect_models as io
import bmesh,bpy,math
from mathutils import Vector as V
from inspect_models import base,raw
def largest(bm):
    unseen=set(bm.verts)
    groups=[]
    while unseen:
        stack=[unseen.pop()];group=[]
        while stack:
            a=stack.pop();group.append(a)
            for e in a.link_edges:
                v=e.other_vert(a)
                if v in unseen:unseen.remove(v);stack.append(v)
        groups.append(group)
    groups.sort(key=len,reverse=True)
    if len(groups)>1:bmesh.ops.delete(bm,geom=sum(groups[1:],[]),context='VERTS')
def extract():
    io.clean()
    io.load(raw/'huobao_raw.glb')
    source=bpy.context.object
    for name in ['helmet','wing_r']:
        head=name=='helmet'
        bm=bmesh.new();bm.from_mesh(source.data)
        bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000001)
        if head:
            for v in bm.verts:
                x,y,z=v.co
                v.co=(.963*(x-.032)+.27*(y+.018),-.27*(x-.032)+.963*(y+.018),z)
            for point,n in [((0,0,.515),(0,0,-1)),((0,0,0),(1,0,0))]:
                bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),dist=.000001,plane_co=point,plane_no=n,clear_outer=True)
        else:
            def wing(x,y,z):
                return x<-.085 and -.012<y<.115 and .376<z<(.55 if x>-.19 else .65)
            bmesh.ops.delete(bm,geom=[v for v in bm.verts if not wing(*v.co)],context='VERTS')
        largest(bm)
        # Bottom edge of neck enters reconstructed torso. Close the wing's root.
        if not head:bmesh.ops.holes_fill(bm,edges=[e for e in bm.edges if e.is_boundary],sides=0)
        uv=bm.loops.layers.uv.active
        for f in bm.faces:
            x,y,z=f.calc_center_median()
            crest=head and x>-.063 and -.136<y<.081 and z>.791
            for l in f.loops:
                if crest:l[uv].uv=(.125,.03125)
                else:
                    if head and y<-.085 and z>.64:
                        q=l[uv].uv
                        q.x+=.005*max(0,1-((q.x*2048-1118)/56)**2-((q.y*2048-1054)/52)**2)
                    l[uv].uv.y=.0625+l[uv].uv.y*.9375
            f.smooth=True
        for v in bm.verts:
            x,y,z=v.co
            if head:
                # Draw down the supernumerary centre horn into a swept red crest.
                if x>-.063 and -.14<y<.081 and z>.79:
                    y+=.19*(z-.79)
                    z=.79+.26*(z-.79)
                if z<.55 and y>-.09:y+=.018*(.55-z)/.035
                v.co=(2.31*x,2.24*(y+.017),2.30*(z-.692))
            else:
                d=-x-.085
                v.co=(-1.93*d,.87*(y-.02)+1.05*d,1.57*(z-.477)+.069*d)
        bmesh.ops.triangulate(bm,faces=list(bm.faces))
        data=bpy.data.meshes.new(name);bm.to_mesh(data);bm.free();data.update()
        ob=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(ob)
        ob.location=(0,.012,1.913) if head else (-.099,.127,1.417)
        print('EXTRACTED',name,len(data.polygons))
    bpy.data.objects.remove(source,do_unlink=True)
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(os.environ['TEMP'])/'pilot_cut.blend'),compress=True)
def apply(o,m):
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.modifier_apply(modifier=m.name)
def shape(mat,level):
    ret=[]
    with bpy.data.libraries.load(str(Path(os.environ['TEMP'])/'pilot_cut.blend')) as (_,dst):dst.objects=['helmet','wing_r']
    for o in dst.objects:
        bpy.context.collection.objects.link(o)
        head=o.name=='helmet'
        o.data.materials.clear();o.data.materials.append(mat)
        if level:
            target=([0,2700,1480] if head else [0,755,390])[level]
            m=o.modifiers.new('Local curvature budget','DECIMATE')
            m.ratio=target/len(o.data.polygons)
            m.use_collapse_triangulate=True
            if head:
                protect=o.vertex_groups.new(name='mouth_eyes')
                protect.add(range(len(o.data.vertices)),.94,'REPLACE')
                protect.add([v.index for v in o.data.vertices if v.co.y<-.16 and -.34<v.co.z<.14],.72,'REPLACE')
                m.vertex_group=protect.name
                m.vertex_group_factor=.012
            apply(o,m)
        if head:
            for v in o.data.vertices:
                if v.co.x>-.001:v.co.x=0
            m=o.modifiers.new('Bilateral face','MIRROR')
            m.merge_threshold=.001
            m.use_bisect_axis[0]=False
            m.use_bisect_flip_axis[0]=True
            apply(o,m)
            if len(o.data.vertices)<100:raise ValueError('mirror plane')
            from lids import lids
            lids(o,level)
        else:
            other=o.copy();other.data=o.data.copy();other.name='wing_l'
            bpy.context.collection.objects.link(other)
            other.location.x*=-1
            for v in other.data.vertices:v.co.x*=-1
            other.data.flip_normals()
            ret.append(other)
        ret.append(o)
    return ret
import os
if __name__=='__main__':extract()
