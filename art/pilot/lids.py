"""Conformal lid strips. Trace the open socket in UV, animate over the actual surface."""
from mathutils import Vector as V,geometry
from mathutils.bvhtree import BVHTree
import bmesh,math
def lids(o,level):
    mesh=o.data
    mesh.calc_loop_triangles()
    uv=mesh.uv_layers.active.data
    pts=[];surface=[]
    for f in mesh.loop_triangles:
        v=[mesh.vertices[i].co.copy() for i in f.vertices]
        if v[0].x>0 or v[0].y>-.078:continue
        st=[V((uv[i].uv.x*2048,(1-uv[i].uv.y)*2048/.9375,0)) for i in f.loops]
        if min((p-V((1100,1040,0))).length for p in st)>118:continue
        if geometry.area_tri(*st)<.00001:continue
        pts.extend(st);surface.append(v)
    tree=BVHTree.FromPolygons(pts,[(i*3,i*3+1,i*3+2) for i in range(len(surface))],all_triangles=True)
    bm=bmesh.new();bm.from_mesh(mesh)
    layer=bm.loops.layers.uv.active
    targets=[]
    N,M=[(36,18),(18,10),(12,8)][level]
    for side in [-1,1]:
        grid=[]
        for i in range(N+1):
            row=[]
            u=-.999+1.998*i/N
            x=1101+65*u
            for j in range(M+1):
                k=j/M
                vertical=math.sqrt(1-u*u)
                y=1045+7*u+(2*k-1)*65*vertical
                p,_,a,_=tree.find_nearest((x,y,0))
                vertex=geometry.barycentric_transform(p,*pts[a*3:a*3+3],*surface[a])
                vertex.x*=-side
                direction=V((side*.52,-.85,.025))
                d=math.sin(math.pi*k)*vertical
                # Rim emerges first and rolls over the iris. No motion of the cheek or brow.
                v=bm.verts.new(vertex-direction*(.005+.015*d))
                targets.append((v,vertex+direction*(.005+.008*d)))
                row.append(v)
                if j and i:
                    loop=[grid[-1][j-1],row[j-1],v,grid[-1][j]]
                    f=bm.faces.new(loop if side==1 else loop[::-1]);f.smooth=True
                    for l in f.loops:
                        a1,b1=divmod(loop.index(l.vert),2)
                        a2=1 if loop.index(l.vert) in (1,2) else 0
                        l[layer].uv=(.755+.236*(i-1+a2)/N,.007+.047*(j-1+a1)/M)
            grid.append(row)
    bm.verts.index_update()
    targets=[(v.index,point) for v,point in targets]
    bm.to_mesh(mesh);bm.free();mesh.update()
    o.shape_key_add(name='Basis')
    blink=o.shape_key_add(name='Blink',from_mix=False)
    for idx,co in targets:blink.data[idx].co=co
    blink.value=0
    o.active_shape_key_index=0
