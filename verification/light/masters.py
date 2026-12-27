"""Inspect saved BLEND files without rendering or overwriting them."""
import sys, bpy, json
from pathlib import Path
folder=Path(__file__).resolve().parent
source=folder.parents[1]/'art/v21'
sys.dont_write_bytecode=True
sys.path.insert(0,str(source))
from optix import require_gpu
report={}
for name in json.loads((source/'dimensions.json').read_text()):
    bpy.ops.wm.open_mainfile(filepath=str(source/(name+'.blend')),load_ui=False)
    scene=bpy.context.scene
    require_gpu(scene)
    meshes=[o for o in scene.objects if o.type=='MESH' and o.name!='studio_floor']
    maps=[p for p in bpy.data.images if p.source=='FILE' and p.packed_file]
    assert scene.camera and len(maps)>=3
    assert len([o for o in meshes if o.name.startswith('wheel_')])==4
    assert all(o.data.uv_layers and len(o.data.materials) for o in meshes)
    report[name]=dict(maps=len(maps),triangles=sum(len(o.data.loop_triangles) for o in meshes),nodes=[o.name for o in meshes])
(folder/'masters.json').write_text(json.dumps(report,indent=2)+'\n')
print('PASS 6 saved masters, UVs, materials, camera, packed maps and four wheels')
