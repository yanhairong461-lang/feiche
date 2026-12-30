from pathlib import Path
import bpy,sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).resolve().parent.parent/'v21'))
from optix import require_gpu
s=bpy.context.scene
require_gpu(s)
devices=bpy.context.preferences.addons['cycles'].preferences.devices
for d in devices:print('V61 device',d.type,d.name,d.use)
assert all(not d.use or d.type=='OPTIX' for d in devices)
s.render.resolution_percentage=100
s.render.resolution_x=s.render.resolution_y=96
s.cycles.samples=8
s.cycles.use_denoising=False
assert bpy.ops.render.render()=={'FINISHED'}
print('PASS probe',bpy.app.version_string,s.cycles.device)
