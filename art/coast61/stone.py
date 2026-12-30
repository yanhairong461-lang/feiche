"""Original scalloped basalt ledge. A continuous cylindrical chart below the waterline."""
import bpy,sys
import numpy as np
from math import cos,sin,tau,pi
from pathlib import Path
here=Path(__file__).resolve().parent
out=here.parents[1]/'web/dist/assets/coast61'
sys.dont_write_bytecode=True
sys.path.insert(0,str(here.parent/'v21'))
from optix import require_gpu
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
require_gpu(s)
s.cycles.samples=12
s.cycles.use_denoising=False
s.world=bpy.data.worlds.new('Coastal daylight')
s.world.color=(.38,.55,.74)
bpy.ops.object.light_add(type='SUN',location=(-7,-6,10))
sun=bpy.context.object
sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy=3.0
def rock(n,m,label):
    vertices=[];faces=[];uv=[]
    for i in range(m+1):
        t=i/m
        for j in range(n):
            a=tau*j/n
            z=t+.032*sin(2*a+.2)+.02*cos(3*a+2*t)
            r=1-.23*t-.08*t*t+.097*cos(3*a+.6*t)+.059*sin(a*7+1.2)
            r+=.048*cos(5*a+t*3)+.035*sin(13*a+2*t)-.069*max(0,cos(21*z+.33*sin(a*4)))**6
            r*=max(.011,1-max(0,(t-.63)/.37)**3.6)**.5
            if n>80:r+=.009*cos(37*a+22*t)*sin(91*t+7*a)+.008*sin(74*a-9*t)
            vertices.append((r*cos(a)+t*.145,r*sin(a),-.23+1.24*z+.027*sin(a*6+t*4)))
    for i in range(m):
        for j in range(n):
            p=i*n+j;q=i*n+(j+1)%n
            faces.append([p,q,q+n,p+n])
            uv.extend([(.014+.972*u/n,.015+.97*v/m) for u,v in [(j,i),(j+1,i),(j+1,i+1),(j,i+1)]])
    faces.append(list(range(n*m,n*(m+1))))
    uv.extend([(.5+.04*cos(j*tau/n),.994+.004*sin(j*tau/n))for j in range(n)])
    mesh=bpy.data.meshes.new(label);mesh.from_pydata(vertices,[],faces);mesh.update()
    for f in mesh.polygons:f.use_smooth=True
    for name in ('Surface','Lightmap'):
        chart=mesh.uv_layers.new(name=name)
        for loop,v in zip(chart.data,uv):loop.uv=v
    mesh.uv_layers.active_index=0
    o=bpy.data.objects.new(label,mesh)
    s.collection.objects.link(o)
    mat=bpy.data.materials.new('Calcite_'+label);mat.use_nodes=True
    mesh.materials.append(mat)
    return o
hi=rock(224,112,'master')
lo=rock(32,18,'ledge')
def select(o):
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True);bpy.context.view_layer.objects.active=o
def bake(mode):
    select(lo);hi.select_set(True)
    nt=lo.active_material.node_tree
    node=nt.nodes.new('ShaderNodeTexImage')
    img=bpy.data.images.new(mode,512,256,alpha=False,float_buffer=True)
    img.colorspace_settings.name='Non-Color';node.image=img;nt.nodes.active=node
    require_gpu(s)
    kw={'pass_filter':{'INDIRECT'}} if mode=='DIFFUSE' else {}
    assert bpy.ops.object.bake(type=mode,use_selected_to_active=True,cage_extrusion=.12,max_ray_distance=.25,margin=3,**kw)=={'FINISHED'}
    a=np.empty(512*256*4,'f');img.pixels.foreach_get(a)
    a=a.reshape(-1,4)[:,:3].copy()
    print('V61 baked',mode,a.min(),a.max(),a.mean(),a.std(),flush=True)
    assert np.isfinite(a).all() and a.std()>.0001
    np.save(here/(mode+'.npy'),a)
    nt.nodes.remove(node)
    return a
normal,ao,indirect=[np.load(here/(k+'.npy')) if '--reuse' in sys.argv else bake(k) for k in ('NORMAL','AO','DIFFUSE')]
hi.hide_render=True;hi.hide_set(True)
def write(name,channels):
    img=bpy.data.images.new(name,512,256,alpha=True)
    img.colorspace_settings.name='Non-Color'
    img.pixels.foreach_set(np.column_stack([*channels,np.ones(len(ao))]).astype('f').ravel())
    img.filepath_raw=str(out/(name+'.png'));img.file_format='PNG';img.save()
write('strata',normal.T)
write('cavity',[ao[:,0],np.clip(indirect.mean(axis=1)*1.5,0,1),.53+.37*ao[:,0]])
select(lo)
bpy.ops.wm.save_as_mainfile(filepath=str(here/'ledge.blend'),compress=True)
for obj,name in [(lo,'ledge'),(rock(20,11,'ledge'),'shelf')]:
    select(obj);obj.name=name
    tri=obj.modifiers.new("Corners","TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=tri.name)
    assert bpy.ops.export_scene.gltf(filepath=str(out/(name+'.glb')),use_selection=True,export_tangents=True,export_animations=False)=={'FINISHED'}
    print('PASS',name,len(obj.data.loop_triangles),flush=True)
