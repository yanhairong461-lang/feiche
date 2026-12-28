import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
import inspect_models as io
from inspect_models import bpy,V
out=io.base.parents[1]/'web/dist/cards'
out.mkdir(exist_ok=True)
for key in ['pilot','huobao','mika','mika_pilot','shanshan','gulu','shidun','paopao']:
 if len(sys.argv)>sys.argv.index('--')+1 and key not in sys.argv[sys.argv.index('--')+1:]:continue
 io.clean()
 for part in ['driver','kart']:
  io.load(out.parent/'assets'/('pilot' if key in ('pilot','mika_pilot') else 'v21')/({'pilot':'huobao','mika_pilot':'mika'}.get(key,key)+'_'+part+'0.glb'))
 io.studio(640,960,64)
 s=io.scene
 s.render.image_settings.file_format='WEBP'
 s.render.image_settings.quality=92
 bpy.ops.mesh.primitive_plane_add(size=200)
 mat=bpy.data.materials.new('Lagoon')
 mat.use_nodes=True
 mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=(.042,.28,.49,1)
 mat.diffuse_color=(.07,.42,.64,1)
 bpy.context.object.data.materials.append(mat)
 c=s.camera
 c.location=(-6,-9,5.25)
 c.rotation_euler=(V((0,0,1.16))-c.location).to_track_quat('-Z','Y').to_euler()
 c.data.ortho_scale=5.05
 s.render.filepath=str(out/(key+'.webp'))
 io.require_gpu(s)
 if bpy.ops.render.render(write_still=True)!={'FINISHED'}:raise RuntimeError(key)
