"""Open each saved master independently and render with its embedded studio."""
from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from stage import *
from optix import require_gpu
folder=HERE/'views'
folder.mkdir(exist_ok=True)
reports={}
for n in names:
    bpy.ops.wm.open_mainfile(filepath=str(HERE/(n+'.blend')),load_ui=False)
    scene=bpy.context.scene
    meshes=[o for o in scene.objects if o.type=='MESH' and o.name!='studio_floor']
    maps=[p for p in bpy.data.images if p.source=='FILE' and p.packed_file]
    assert len(maps)>=3 and len([o for o in meshes if o.name.startswith('wheel_')])==4
    assert all(o.data.uv_layers and len(o.data.materials) for o in meshes)
    reports[n]=dict(maps=len(maps),triangles=sum(len(o.data.loop_triangles) for o in meshes),nodes=[o.name for o in meshes])
    if len(args) and n not in args:continue
    require_gpu(scene)
    scene.render.resolution_x=880
    scene.render.resolution_y=740
    scene.cycles.samples=14
    scene.camera.data.lens=55
    scene.camera.rotation_euler=(V((0,0,1.09))-scene.camera.location).to_track_quat('-Z','Y').to_euler()
    scene.render.filepath=str(folder/(n+'.png'))
    bpy.ops.render.render(write_still=True)
    print('VIEW',n,flush=True)
(HERE/'checks'/'masters.json').write_text(json.dumps(reports,indent=2))
print('PASS masters')
