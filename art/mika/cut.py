"""Split the textured V3.6 scans in their measured local frame. Preserve per-corner UVs."""
import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from source import *
import bmesh,numpy as np
from mathutils import Matrix
cache=Path(os.environ['TEMP'])/'mika_parts.blend'
def arrays(o):
    m=o.data
    points=np.empty((len(m.vertices),3),'f')
    m.vertices.foreach_get('co',points.ravel())
    tri=np.empty((len(m.polygons),3),np.int32)
    m.loops.foreach_get('vertex_index',tri.ravel())
    uv=np.empty((tri.size,2),'f')
    m.uv_layers.active.data.foreach_get('uv',uv.ravel())
    uv[:,1]=.0625+.9375*uv[:,1]
    return points,tri,uv.reshape(-1,3,2)
def part(name,mask,pivot,points,largest=True):
    ids,faces=np.unique(tri[mask],return_inverse=True)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata((points[ids]-pivot).tolist(),[],faces.reshape(-1,3).tolist())
    mesh.uv_layers.new().data.foreach_set('uv',uv[mask].ravel())
    bm=bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.000004)
    if largest:
        remaining=set(bm.verts)
        groups=[]
        while remaining:
            stack=[remaining.pop()];group=[]
            while stack:
                a=stack.pop();group.append(a)
                for e in a.link_edges:
                    v=e.other_vert(a)
                    if v in remaining:
                        remaining.remove(v);stack.append(v)
            groups.append(group)
        groups.sort(key=len,reverse=True)
        bmesh.ops.delete(bm,geom=[v for group in groups[1:] for v in group],context='VERTS')
    bm.to_mesh(mesh);bm.free()
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj.location=pivot
    print('CUT',name,len(mesh.polygons),flush=True)
    return obj
if __name__=='__main__':
    io.clean()
    io.load(raw/'mika_raw.glb')
    original=bpy.context.object
    pts,tri,uv=arrays(original)
    x,y,z=pts[tri].mean(1).T
    head=z>.587
    part('helmet',head,(0,.048,1.872),(pts-[.028,.028,.789])*2.12+[0,.048,1.872])
    arm=(np.abs(x)>.172)&(np.abs(x)-.81*(z-.455)>.211)&(z<.53)&(z>.251)
    # Aim the original gauntlet along the grip and bend the linkage back to the socket.
    start=np.array([.183,.047,.516])
    fist=np.array([.266,-.076,.371])
    shoulder=np.array([.301,.044,1.279])
    grip=np.array([.223,-.37,1.183])
    rotation=np.array(V(fist-start).rotation_difference(V(grip-shoulder)).to_matrix())
    arms=(pts-fist)@rotation.T*1.49+grip
    u=np.clip((pts[:,1]+.014)/.058,0,1)*np.clip((pts[:,2]-.37)/.09,0,1)
    arms+=u[:,None]*(shoulder-((start-fist)@rotation.T*1.49+grip))
    arms[:,0]+=.055*np.sin(u*np.pi)
    # Draw the cut upper tube inwards into the shoulder socket.
    fade=np.clip((.073-((pts[:,0]-.211)-.81*(pts[:,2]-.455)))/.072,0,1)
    arms+=fade[:,None]*([.323,.02,1.238]-arms)*.72
    part('arm_l',arm&(x>0),shoulder,arms)
    seated=(pts-[.008,.012,.255])*[1.84,1.78,2.12]+[0,.033,.718]
    t=np.clip((.277-pts[:,2])/.121,0,1)
    seated[:,1]-=.302*t
    seated[:,2]+=.225*t
    seated[:,0]*=1-.42*t
    part('pilot',~(head|arm),(0,.033,.718),seated)
    bpy.data.objects.remove(original,do_unlink=True)
    io.load(raw/'mika_tech_kart_raw.glb')
    original=bpy.context.object
    pts,tri,uv=arrays(original)
    x,y,z=pts[tri].mean(1).T
    front=np.hypot(y+.304,z-.135)
    rear=np.hypot(y-.298,z-.145)
    tires=(abs(x)>.181)&((front<.145)|(rear<.154))
    hub=(x>.321)&(front<.104)
    part('hub',hub,(0,0,0),(pts-[.28,-.304,.135])*[3,2.92,2.92],False)
    # The lower half of the steering ring was fused into the footwell.
    control=(abs(x)<.121)&(y>-.189)&(y<-.062)&(z>.228)&(y+.33*(z-.33)>-.169)
    chair=(abs(x)<.151)&(y>-.073)&(y<.286)&(z>.171)&((z<.219)|((y>.108)&(y<.126+.37*(z-.21))|(z>.418)))
    lamps=(y>.446)&(z>.232)&(z<.315)
    shell=pts*[2.956,1,2.72]
    shell[:,1]=np.interp(pts[:,1],[-.59258,-.304,.298,.51317],[-1.601,-.873,.85,1.483])
    # Recess the bulkhead behind the driver's boots.
    shell[:,1]-=.055*np.clip((.17-abs(pts[:,0]))/.045,0,1)*np.clip((.31-pts[:,2])/.068,0,1)*np.clip((-pts[:,1]-.065)/.08,0,1)*np.clip((pts[:,1]+.26)/.075,0,1)
    part('coachwork',~(tires|control|chair|lamps),(0,0,0),shell,False)
    part('brake_lights',lamps,(0,0,0),shell,False)
    part('seat',chair,(0,0,0),shell,False)
    # Retain the generated handwheel's outer loop, correcting its rake to the game's spin axis.
    rim=(pts-[0,-.134,.334])@np.array(Matrix.Rotation(-.326,3,'X')).T
    rim*=2.465
    rim+=np.array([0,-.37,1.183])
    part('steering',control,(0,-.37,1.183),rim)
    bpy.data.objects.remove(original,do_unlink=True)
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(cache),compress=True)
