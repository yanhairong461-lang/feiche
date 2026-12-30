"""Shape the verified Poly Haven mesh into an eroded cove. Blender 5.3."""
import bpy, sys, os, hashlib, json, tempfile, bmesh
from pathlib import Path
from math import sin,cos
from mathutils import Vector
import numpy as np
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path[:0]=[str(here.parent/'v21'),str(here.parent/'p1')]
from optix import require_gpu
from build import pack_colors
src=Path(os.getenv('COAST_SOURCE',Path(tempfile.gettempdir())/'coast6_data'))
out=here.parents[1]/'web/dist/assets/coast6'
out.mkdir(exist_ok=True)
for rel,f in json.loads((here/'provenance.json').read_text()).items():
    b=(src/rel).read_bytes()
    assert len(b)==f['size'] and hashlib.md5(b).hexdigest()==f['md5']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
require_gpu(scene)
bpy.ops.import_scene.gltf(filepath=str(src/'coastal_cliff_01_1k.gltf'))
rock=bpy.context.object
rock.name='cove'
print('V6 input',len(rock.data.polygons),rock.dimensions,flush=True)
for node in rock.active_material.node_tree.nodes:
    if node.type=='TEX_IMAGE':
        node.image.scale(512,512)
        node.image.pack()
bm=bmesh.new();bm.from_mesh(rock.data)
bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.0001)
bmesh.ops.delete(bm,geom=[v for v in bm.verts if abs(v.co.x)>35.5],context='VERTS')
bm.to_mesh(rock.data);bm.free()
def reduce(n):
    mod=rock.modifiers.new('Silhouette','DECIMATE')
    mod.ratio=min(1,n/len(rock.data.polygons));mod.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
reduce(32000)
for v in rock.data.vertices:
    x,y,z=v.co
    # Bend around a closed core, leaving the scan's undercuts and shelves.
    a=x*.044
    r=10.2-(y+1.25)*.68+.23*cos(x*.42)+.17*sin(2.3*z+x*.2)
    v.co=(-r*sin(a),r*cos(a),z+.23*sin(x*.26))
rock.data.update()
bpy.ops.object.light_add(type='SUN',location=(-11,-22,32))
sun=bpy.context.object
sun.data.energy=3.1
sun.data.angle=.16
sun.rotation_euler=Vector((.52,-.16,-.84)).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.select_all(action='DESELECT');rock.select_set(True)
bpy.context.view_layer.objects.active=rock
scene.cycles.samples=12
scene.cycles.use_denoising=False
scene.world=bpy.data.worlds.new('Azure');scene.world.color=(.47,.58,.75)
data=rock.data
layer=data.color_attributes.new(name='paint',type='FLOAT_COLOR',domain='POINT')
data.color_attributes.active_color=layer
def bake(t):
    require_gpu(scene)
    kw={'pass_filter':{'DIRECT'}} if t=='DIFFUSE' else {}
    assert bpy.ops.object.bake(type=t,target='VERTEX_COLORS',use_clear=True,**kw)=={'FINISHED'}
    a=np.empty(4*len(layer.data),'f')
    layer.data.foreach_get('color',a)
    l=a.reshape(-1,4)[:,:3].mean(1)
    print('V6 baked',t,len(l),l.min(),l.mean(),l.max(),flush=True)
    assert np.isfinite(l).all() and l.max()-l.min()>.05
    return l
ao=bake('AO');lit=bake('DIFFUSE')
rgb=np.ones((len(ao),4),'f')
rgb[:,:3]=(.49+.41*ao[:,None]+.1*np.clip(lit[:,None],0,1))*np.array([1,.977,.985])
layer.data.foreach_set('color',rgb.ravel())
bpy.context.preferences.filepaths.save_version=0
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(here/'cove.blend'),compress=True)
for label,n in [('near',5300),('low',2400)]:
    reduce(n)
    path=out/(label+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_image_format='JPEG',export_jpeg_quality=86,export_vertex_color='ACTIVE',export_animations=False,use_selection=True)
    pack_colors(path)
    print('PASS cove',label,len(rock.data.polygons),path.stat().st_size)
