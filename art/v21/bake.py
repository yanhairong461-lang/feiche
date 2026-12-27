"""Bake relief from a displaced dense atlas onto a UV-matched low plane in Cycles."""
from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from stage import *
from optix import require_gpu
import numpy as np
def project(data):
    # Separate each part spatially so the cage never catches accessories or the other LOD.
    import bmesh
    records={}
    groups=[[],[]]
    for level in [0,1]:
        for i,name in enumerate(names):
            reset()
            parts=model(i,level)
            for part,key in [('helmet','shell_'+name),('wheel_front_l','tire_'+name)]:
                src=next(o.data for o in parts if o.name==part)
                idx=list(palette).index(key)
                points=[];faces=[];coords=[];lookup={}
                for face in src.polygons:
                    uv=[tuple(src.uv_layers.active.data[j].uv) for j in face.loop_indices]
                    if int(8*uv[0][0])+8*int(8*uv[0][1])!=idx or len(uv)!=4:continue
                    ids=[]
                    for j in face.vertices:
                        if j not in lookup:
                            lookup[j]=len(points)
                            points.append(tuple(src.vertices[j].co+X*(2*i)+Z*(2 if part=='helmet' else 0)))
                        ids.append(lookup[j])
                    faces.append(ids)
                    coords.extend(uv)
                assert faces,key
                groups[level].append((points,faces,coords))
                records.setdefault(key,[]).append(2*len(faces))
    scene=reset()
    require_gpu(scene)
    scene.cycles.samples=1
    def mesh(parts,label):
        verts=[];polys=[];st=[]
        for points,faces,coords in parts:
            polys.extend([tuple(j+len(verts) for j in face) for face in faces])
            verts.extend(points)
            st.extend(coords)
        obj=bpy.data.meshes.new(label)
        obj.from_pydata(verts,[],polys)
        obj.polygons.foreach_set('use_smooth',[True]*len(polys))
        obj.uv_layers.new().data.foreach_set('uv',[v for xy in st for v in xy])
        if label=='target':
            bm=bmesh.new();bm.from_mesh(obj)
            bmesh.ops.triangulate(bm,faces=list(bm.faces))
            bm.to_mesh(obj);bm.free()
        obj.update()
        node=bpy.data.objects.new(label,obj)
        scene.collection.objects.link(node)
        node.select_set(True)
        return node
    high=mesh(groups[0],'source')
    low=mesh(groups[1],'target')
    bpy.context.view_layer.objects.active=low
    mat=bpy.data.materials.new('transfer')
    low.data.materials.append(mat)
    slot=mat.node_tree.nodes.new('ShaderNodeTexImage')
    slot.image=bpy.data.images.new('projected',256,256,alpha=False)
    slot.image.colorspace_settings.name='Non-Color'
    mat.node_tree.nodes.active=slot
    bpy.ops.object.bake(type='NORMAL',use_selected_to_active=True,cage_extrusion=.032,max_ray_distance=.077,margin=2)
    result=np.array(slot.image.pixels[:]).reshape(256,256,4)[:,:,:3]
    def patch(buf,key):
        j=list(palette).index(key)
        x=(j%8)*32;y=(j//8)*32
        return buf[y:y+32,x:x+32]
    for key,base in tiles.items():
        normal=patch(result,key)*2-1
        contrast=float(normal[3:-3,3:-3,:2].std())
        assert contrast>.0001 and records[key][0]>records[key][1],(key,contrast)
        records[key].append(round(contrast,6))
        # Limit edge rays at the beads, then compose the baked relief in the tangent plane.
        fine=patch(data,base)*2-1
        normal[:,:,:2]=np.clip(normal[:,:,:2],-.33,.33)+fine[:,:,:2]*.78
        normal[:,:,2]=np.maximum(.82,normal[:,:,2])
        normal/=np.linalg.norm(normal,axis=2,keepdims=True)
        patch(data,key)[:]=normal*.5+.5
    (HERE/'checks').mkdir(exist_ok=True)
    (HERE/'checks'/'bake.json').write_text(json.dumps(records,indent=2))
    print('PASS projected',len(records),'high-to-low patches')
def bake():
    atlas()
    scene=reset()
    require_gpu(scene)
    scene.cycles.samples=1
    res=512
    y,x=np.indices((res+1,res+1),float)
    relief=np.zeros_like(x)
    for j,k in enumerate(palette):
        u=x/64-j%8
        v=y/64-j//8
        inside=(u>.02)&(u<.98)&(v>.02)&(v<.98)
        if k=='ruby':
            a=(u*8+.5*np.floor(v*7))%1-.5
            d=np.cos(np.pi*a)*np.sin(np.pi*(v*7%1))**.5
        elif k=='rubber':
            d=-1.*np.maximum(abs((v*5)%1-.5)>.44,abs((u*21+abs(v-.5)*2)%1-.5)>.405)*1.0
        elif k in ('rock','leaf','sand','chair'):
            d=np.sin(129*u)*np.cos(161*v)*.19+np.sin(41*v-17*u)*.27
        else:continue
        relief[inside]=.0021*d[inside]
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=res+1,y_subdivisions=res+1,size=2)
    high=bpy.context.object
    for v in high.data.vertices:
        v.co.z=relief[round((v.co.y+1)*res/2),round((v.co.x+1)*res/2)]
    high.data.update()
    bpy.ops.mesh.primitive_plane_add(size=2)
    low=bpy.context.object
    mat=bpy.data.materials.new('target')
    low.data.materials.append(mat)
    tex=mat.node_tree.nodes.new('ShaderNodeTexImage')
    img=bpy.data.images.new('relief',256,256,alpha=False)
    img.colorspace_settings.name='Non-Color'
    tex.image=img
    mat.node_tree.nodes.active=tex
    high.select_set(True)
    bpy.ops.object.bake(type='NORMAL',use_selected_to_active=True,cage_extrusion=.012,max_ray_distance=.03,margin=0)
    data=np.array(img.pixels[:]).reshape(256,256,4)[:,:,:3]
    assert data[:,:,0].std()>.002
    print('PASS normal bake',len(high.data.vertices),data[:,:,0].std())
    project(data)
    finish.save(finish.TEX/'normal.png',np.rint(data*255))
if __name__=='__main__':bake()
