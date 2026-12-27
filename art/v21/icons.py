from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from stage import *
scene=reset()
studio.setup(scene)
cam=scene.camera
cam.data.type='ORTHO'
cam.data.ortho_scale=3.99
cam.location=(0,-10,0)
cam.rotation_euler=(pi/2,0,0)
scene.render.resolution_x=480
scene.render.resolution_y=320
scene.cycles.samples=10
scene.render.film_transparent=True
bpy.data.objects['studio_floor'].hide_render=True
for i in range(6):
    objects=model(i,1)
    for o in objects:
        if o.name not in ('helmet','eyes','feel_r','feel_l','smile'):o.hide_render=True
        mat=Matrix.Rotation(.34,3,'Z')
        o.location=mat@(o.location-Z*dims[i][-1])+V(((i%3-1)*1.33,0,.665-1.33*(i//3)-.064))
        o.rotation_euler=mat.to_euler()
        o.name=names[i]+'_'+o.name
scene.render.image_settings.color_mode='RGBA'
scene.render.filepath=str(ROOT/'web/dist/assets/v21/faces.png')
bpy.ops.render.render(write_still=True)
print('PASS portraits')
