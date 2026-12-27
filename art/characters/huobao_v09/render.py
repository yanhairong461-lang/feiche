"""Use identical physical cameras, view transform, lights, and poses at the start of each shot."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from atelier import *
import stage,actions,atelier
from package_model import MASTER
args=sys.argv[sys.argv.index('--')+1:]
def setup(path):
    bpy.ops.wm.open_mainfile(filepath=str(path))
    s=bpy.context.scene
    s.cycles.samples=16
    s.render.resolution_percentage=100
    s.frame_set(1)
    stage.view('hero')
    print('CHECK',path,s.cycles.device,s.view_settings.view_transform,flush=True)
    return next(o for o in s.objects if o.type=='ARMATURE')
before=setup(HERE.parent/'huobao/huobao_master.blend')
lights={o.name:(tuple(o.location),o.data.energy) for o in bpy.context.scene.objects if o.type=='LIGHT'}
for name in ('hero','face'):
    if not args or 'before' in args:stage.render(name,False,'before_'+name)
arm=setup(MASTER)
assert lights=={o.name:(tuple(o.location),o.data.energy) for o in bpy.context.scene.objects if o.type=='LIGHT'}
atelier.mat=next(o for o in arm.children if o.type=='MESH').data.materials[0]
for name in ('hero','front','profile','back','face','drive','victory'):
    if args and name not in args:continue
    ac=bpy.data.actions['huobao_'+(name if name in ('drive','victory') else 'standing_idle')]
    actions.activate(arm,ac,34 if name=='victory' else 1)
    if name=='drive':prop=actions.steering_prop()
    stage.render(name)
    if name=='drive':bpy.data.objects.remove(prop,do_unlink=True)
print('PASS same studio')
