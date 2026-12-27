"""Render a periodic relief tile under a grazing sun for the island material."""
import bpy,math,sys
import numpy as np
from pathlib import Path

here=Path(__file__).parent
dest=here.parents[1]/'web/dist/assets/limestone.png'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
sys.path.insert(0,str(here.resolve()))
from optix import require_gpu
require_gpu(scene)
scene.cycles.samples=5
scene.cycles.use_denoising=True
scene.cycles.max_bounces=2
scene.render.resolution_x=scene.render.resolution_y=512
scene.render.resolution_percentage=100
scene.render.image_settings.color_mode='BW'
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new('sky')
scene.world.color=(.48,)*3
# Periodic distorted Voronoi beds with rounded fractures.
N=448
y,x=np.mgrid[-.125:1.125:complex(N),-.125:1.125:complex(N)]
tau=2*math.pi
u=4*x+.15*np.sin(tau*(2*y+x))+.056*np.sin(tau*(7*y-4*x))
v=9*y+.31*np.cos(tau*x)+.18*np.sin(tau*(3*x+y))+.052*np.cos(tau*(7*x+9*y))
rng=np.random.default_rng(37)
cells=rng.uniform(.13,.87,(9,4,3))
first=second=np.full_like(x,100.)
weight=np.zeros_like(x)
for i in (-1,0,1):
    for j in (-1,0,1):
        a=np.floor(u).astype(int)+i
        b=np.floor(v).astype(int)+j
        offset=cells[b%9,a%4]
        d=(u-a-offset[:,:,0])**2+(v-b-offset[:,:,1])**2
        weight=np.where(d<first,offset[:,:,2],weight)
        second=np.minimum(second,np.maximum(d,first))
        first=np.minimum(d,first)
h=.014*(1+weight)*(1-np.exp(-5*(second-first)))+.001*np.sin(51*tau*x)*np.sin(63*tau*y)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=N-1,y_subdivisions=N-1,size=1.25)
mesh=bpy.context.object.data
assert len(mesh.vertices)==N*N
mesh.vertices.foreach_set('co',np.stack((x-.5,y-.5,h),axis=2).astype('f').ravel())
mesh.update()
bpy.ops.object.shade_smooth()
bpy.ops.object.light_add(type='SUN',rotation=(.84,-.39,.1))
bpy.context.object.data.energy=2.8
bpy.context.object.data.angle=.22
bpy.ops.object.camera_add(location=(0,0,2))
scene.camera=bpy.context.object
scene.camera.data.type='ORTHO'
scene.camera.data.ortho_scale=1
scene.render.filepath=str(dest)
bpy.ops.render.render(write_still=True)
print('PASS',scene.cycles.device,dest)
