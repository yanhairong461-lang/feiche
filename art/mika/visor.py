"""Re-unwrap the visor. Project each texel onto the original curved display and retain its source UV."""
from pathlib import Path
import sys
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from source import *
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform
import numpy as np
io.clean()
io.load(raw/'mika_raw.glb')
m=bpy.context.object.data
verts=[v.co.copy() for v in m.vertices]
uv=np.empty((len(m.loops),2),'f')
m.uv_layers.active.data.foreach_get('uv',uv.ravel())
faces=[f for f in m.polygons if f.center.z>.57 and f.center.y<-.045]
tree=BVHTree.FromPolygons(verts,[f.vertices[:] for f in faces],all_triangles=True)
grid=np.zeros((256,320,2),'f')
for j in range(256):
    for i in range(320):
        point,normal,index,_=tree.ray_cast((-.19+.44*(i+.5)/320,-.5,.98-.41*(j+.5)/256),(0,1,0))
        if point is None:continue
        f=faces[index]
        a=barycentric_transform(point,*[verts[q] for q in f.vertices],*[V((*uv[q],0)) for q in f.loop_indices])
        grid[j,i]=(a.x,1-a.y)
np.save(Path(os.environ['TEMP'])/'mika_display.npy',grid)
print('UV samples',np.sum(grid[:,:,0]>0))
