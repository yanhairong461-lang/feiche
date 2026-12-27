import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from atelier import *
import package_model as pack
args=sys.argv[sys.argv.index('--')+1:]
publish='--publish' in args
if publish and '--replace' not in args:
    assert not any(p.exists() for p in (pack.MASTER,pack.TEMPLATE,pack.GLB)), 'Archive hand edits before --replace'
import stage,portrait
draft='--draft' in sys.argv
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
stage.setup(draft)
if '--replace' in args or not all((TEX/f).exists() for f in ['base_color.png','normal.png','orm.png']):
    texture_maps()
material()
portrait.portrait()
import wardrobe
wardrobe.tailoring()
import appendages
appendages.create()
import rig
arm=rig.make()
if publish: pack.save(pack.TEMPLATE)
rig.idle(arm)
objects=[part.build() for part in pieces]
rig.attach(arm,objects)
print('MODEL',len(objects),sum(len(o.data.loop_triangles) for o in objects),flush=True)
if publish:
    bpy.ops.file.pack_all()
    pack.save(pack.MASTER)
for name in args:
    if name=='blink':
        bpy.context.scene.frame_set(32)
        stage.render('face',True,'blink')
        bpy.context.scene.frame_set(1)
    elif not name.startswith('--'):stage.render(name,draft)
if publish:
    # Author the runtime rings independently of the master for clean colour seams.
    for o in objects:bpy.data.objects.remove(o,do_unlink=True)
    pieces.clear()
    wardrobe.mobile=True
    portrait.portrait()
    wardrobe.tailoring()
    appendages.create()
    objects=[part.build() for part in pieces]
    rig.attach(arm,objects)
    pack.export(arm,objects)
    pack.verify()
    if '--review' in args:
        stage.setup(draft)
        stage.render('hero',draft,'runtime')
        bpy.context.scene.frame_set(31)
        stage.render('face',True,'runtime_blink')
