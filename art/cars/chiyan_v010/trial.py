import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
import build as b
for s in (1,1.10,1.15,1.20):
    b.factor=s
    b.create(0)
    scene=b.bpy.context.scene
    b.studio.setup(scene)
    b.proportion.mount(b.fit.rider()[0],s)
    for view in ('chase','seat'):
        b.studio.render(scene,view,True,'fit%d_%s'%(round(s*100),view))
