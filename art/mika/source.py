from pathlib import Path
import sys,os
sys.dont_write_bytecode=True
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/'pilot'))
import inspect_models as io
from inspect_models import bpy,V
io.dest=here.parents[1]/'verification/mika'
raw=Path(os.environ['MIKA'])/'raw'
if __name__=='__main__':
 for k,f in [('driver','mika_raw.glb'),('kart','mika_tech_kart_raw.glb')]:
    io.clean()
    io.load(raw/f)
    o=bpy.context.object
    o.scale*=2.35 if k=='driver' else 2.79
    io.studio(416,386,12)
    for j,v in enumerate(io.angles[:3]+[(0,-.01,1)]):
        io.snap(k+str(j),v,2.85 if k=='driver' else 3.54,(0,0,1.14 if k=='driver' else .78))
