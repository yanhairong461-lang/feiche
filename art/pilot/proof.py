import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import inspect_models as io
from inspect_models import bpy,V
for name in ('v21','pilot'):
    io.clean()
    for kind in ['kart','driver']:
        io.load(io.base.parents[1]/'web/dist/assets'/name/f'huobao_{kind}0.glb')
    io.studio(676,560,36)
    io.snap(name+'4',(-.68,1,.325),3.72,(0,0,1.226))
    if 'rear' in sys.argv:continue
    for j,v in enumerate(io.angles):
        io.snap(name+str(j),v,3.77,(0,0,1.226))
    io.snap(name+'face',(-.69,-1,.11),1.53,(0,-.035,1.911))
    if name=='pilot':
        bpy.data.objects['helmet'].data.shape_keys.key_blocks['Blink'].value=1
        io.snap('closed',(-.69,-1,.11),1.53,(0,-.035,1.911))
    for o in io.scene.objects:
        if o.type=='MESH' and not o.name.startswith(('coach','steering','wheel','brake','running')):o.hide_render=True
    for j,v in enumerate(io.angles[:3]):
        io.snap(name+'shell'+str(j),v,3.45,(0,0,.85))
