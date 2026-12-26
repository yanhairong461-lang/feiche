"""Build editable Blender assets from the exact JS renderer geometry.
Run from package: node art/export_geometry.mjs
Then: blender -b -t 6 -P art/build_deluxe_assets.py
No copyrighted assets. Vertex colors faithfully carry the web geometry palette.
"""
from pathlib import Path
import bpy, numpy as np, json, math, sys
from mathutils import Vector
ROOT=Path(__file__).resolve().parent
EX=ROOT/'mesh_exchange'
MAN=json.loads((EX/'manifest.json').read_text())
TR=json.loads((ROOT/'track.json').read_text())
def clear():
 bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
 for c in list(bpy.data.collections):
  if c.name!='Collection' and not c.objects:bpy.data.collections.remove(c)
def collection(name):
 c=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(c);return c
def color_mat(name,roughness=.65,metallic=0):
 m=bpy.data.materials.new(name);m.use_nodes=True;nt=m.node_tree
 bs=nt.nodes.get('Principled BSDF');bs.inputs['Roughness'].default_value=roughness;bs.inputs['Metallic'].default_value=metallic
 a=nt.nodes.new('ShaderNodeVertexColor');a.layer_name='Color';nt.links.new(a.outputs['Color'],bs.inputs['Base Color']);return m
def mesh_group(name,verts,coll,mat):
 # Unique by position, normal, and color; each resulting vertex owns its original shading.
 rounded=np.round(verts,5)
 unique,indices=np.unique(rounded,axis=0,return_inverse=True)
 p=unique[:,:3].copy();p[:,1]=-unique[:,2];p[:,2]=unique[:,1]
 # Eliminate degenerate sphere-pole faces and duplicate triangles before Blender validation.
 tri=indices.reshape((-1,3));a,b,c=(p[tri[:,i]] for i in range(3));ok=(np.linalg.norm(np.cross(b-a,c-a),axis=1)>1e-7)&(tri[:,0]!=tri[:,1])&(tri[:,1]!=tri[:,2])&(tri[:,2]!=tri[:,0]);tri=tri[ok];_,keep=np.unique(np.sort(tri,axis=1),axis=0,return_index=True);indices=tri[np.sort(keep)].ravel()
 normals=unique[:,3:6].copy();normals[:,1]=-unique[:,5];normals[:,2]=unique[:,4]
 rgb=np.clip(unique[:,6:9],0,1);linear=np.where(rgb<=.04045,rgb/12.92,((rgb+.055)/1.055)**2.4)
 rgba=np.concatenate((linear,np.ones((len(linear),1),dtype=np.float32)),axis=1).astype(np.float32)
 me=bpy.data.meshes.new(name+'_Mesh');me.vertices.add(len(p));me.vertices.foreach_set('co',p.astype(np.float32).ravel())
 me.loops.add(len(indices));me.loops.foreach_set('vertex_index',indices.astype(np.int32))
 count=len(indices)//3;me.polygons.add(count);me.polygons.foreach_set('loop_start',np.arange(0,len(indices),3,dtype=np.int32));me.polygons.foreach_set('loop_total',np.full(count,3,dtype=np.int32))
 me.update(calc_edges=True);assert not me.validate(verbose=False), 'Mesh validation changed '+name
 for f in me.polygons:f.use_smooth=True
 try:me.normals_split_custom_set_from_vertices(normals.tolist())
 except Exception as e:print('Normal warning',name,e)
 color=me.color_attributes.new(name='Color',type='FLOAT_COLOR',domain='POINT');color.data.foreach_set('color',rgba.ravel())
 me.materials.append(mat);o=bpy.data.objects.new(name,me);coll.objects.link(o);print('Mesh',name,len(p),count,flush=True)
 return o
def read(entry):
 return np.fromfile(EX/(entry['name']+'.bin'),dtype='<f4').reshape((-1,9))
def camera(name,loc,target,ortho=None):
 d=bpy.data.cameras.new(name);o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=loc;o.rotation_euler=(Vector(target)-o.location).to_track_quat('-Z','Y').to_euler();d.clip_end=1000
 if ortho:d.type='ORTHO';d.ortho_scale=ortho
 else:d.lens=26
 return o
def lights():
 s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False
 s.world.color=(.6,.75,.9);s.world.use_nodes=True;bg=s.world.node_tree.nodes.get('Background');bg.inputs['Color'].default_value=(.40,.65,.91,1);bg.inputs['Strength'].default_value=.5
 sun=bpy.data.lights.new('Warm_Sun','SUN');sun.energy=2.7;sun.angle=.15;o=bpy.data.objects.new('Warm_Sun',sun);bpy.context.collection.objects.link(o);o.rotation_euler=(.39,-.45,-.5)
 s.view_settings.view_transform='AgX';s.view_settings.look='AgX - Medium High Contrast';s.unit_settings.system='METRIC'
 s.render.resolution_percentage=100
def select(items):
 bpy.ops.object.select_all(action='DESELECT')
 for o in items:o.select_set(True)
def glb(path,items):
 select(items);bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_attributes=True)
clear();lights();scene=bpy.context.scene;WORLD_MAT=color_mat('Map_Vertex_Color',.85)
e=MAN['items'][0];v=read(e);objs=[]
for group in e['groups']:
 c=collection(group['name']);a=group['start'];objs.append(mesh_group(group['name'],v[a:a+group['count']],c,WORLD_MAT))
del v
# Keep a curve in Blender as the editable source of the synced playable path.
c=collection('Playable_Track_Centerline');cd=bpy.data.curves.new('Race_Centerline_403m','CURVE');cd.dimensions='3D';sp=cd.splines.new('POLY');sp.points.add(len(TR['points'])-1)
for point,p in zip(sp.points,TR['points']):point.co=(p['x'],-p['z'],p['y']+.15,1)
sp.use_cyclic_u=True;o=bpy.data.objects.new('Shared_Centerline_DoNotMoveWithoutUpdatingJS',cd);c.objects.link(o);o.hide_render=True;o.display_type='WIRE'
scene.camera=camera('Overview', (185,-200,170),(42,-20,8),270);camera('Race_View',(-13,-71,7),(22,-66,5))
scene.render.resolution_x=1000;scene.render.resolution_y=800;scene.render.filepath='//deluxe_overview.png'
select(objs);bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'deluxe_island.blend'));glb(ROOT/'deluxe_island.glb',objs)
if '--preview' in sys.argv:
 scene.render.resolution_x=780;scene.render.resolution_y=620;bpy.ops.render.render(write_still=True)
clear();lights();CAR_MAT=color_mat('Car_Vertex_Color',.38,.07);cars=[]
names=['Huobao_Roadster','Mika_Trike','Shanshan_Buggy','Gulu_UFO','Shidun_Pickup','Paopao_Waterwing']
for i,e in enumerate(MAN['items'][1:]):
 v=read(e);c=collection(names[i]);o=mesh_group(names[i],v,c,CAR_MAT);cars.append(o);glb(ROOT/(names[i]+'.glb'),[o]);o.location.x=(i%3-1)*5;o.location.y=(i//3)*5
scene.camera=camera('Six_Racer_Review',(12,-15,12),(0,2.5,1),18)
scene.render.resolution_x=1000;scene.render.resolution_y=700;scene.render.filepath='//six_racer_preview.png'
select(cars);bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'six_racers.blend'))
print('ALL_ASSETS_EXPORTED',flush=True)
