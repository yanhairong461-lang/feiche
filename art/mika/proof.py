import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from release import *
for label in ['pilot','v21']:
    io.clean()
    for k in ['driver','kart']:io.load(assets.parent/label/f'mika_{k}0.glb')
    io.studio(520,468,28)
    for j,v in enumerate(io.angles+[(.7,1,.37),(0,-.01,1)]):
        io.snap(label+str(j),v,3.65,(0,0,1.14))
