from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from atelier import *
import stage,portrait,wardrobe,appendages,rig
import package_model as pack
args=sys.argv[sys.argv.index('--')+1:]
draft='--draft' in args
if '--publish' in args and '--replace' not in args:
    assert not pack.MASTER.exists() and not any(pack.RUNTIME.glob('huobao_v09*.glb')), 'Archive edits before replacing'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
stage.setup(draft)
texture_maps()
material()
def character(low=False):
    pieces.clear()
    wardrobe.mobile=low
    portrait.portrait()
    wardrobe.tailoring()
    appendages.create()
    return [p.build() for p in pieces]
high=character()
arm=rig.make()
rig.idle(arm)
rig.attach(arm,high)
scene=bpy.context.scene
import actions
idle,drive,victory=actions.build(arm)
if '--publish' in args:
    pack.select([arm])
    bpy.ops.file.pack_all()
    pack.save(pack.MASTER)
for name in args:
    if name in ('drive','victory','turn'):
        is_drive=name!='victory'
        actions.activate(arm,drive if is_drive else victory,1 if name=='drive' else 23 if is_drive else 34)
        if is_drive:prop=actions.steering_prop()
        stage.render('drive' if is_drive else 'victory',draft,name)
        if is_drive:bpy.data.objects.remove(prop,do_unlink=True)
        actions.activate(arm,idle,1)
    elif name=='blink':
        scene.frame_set(32)
        stage.render('face',True,'blink')
        scene.frame_set(1)
    elif not name.startswith('--'):stage.render(name,draft)
if '--publish' in args:
    actions.activate(arm,idle,1)
    for lod in ((0,) if '--near' in args else (1,0)):
        pack.export(arm,character(True),high,lod)
    print('FINISH')
