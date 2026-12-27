from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from stage import *
from mathutils.bvhtree import BVHTree
def tree(o):
    return BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[p.vertices[:] for p in o.data.polygons])
def check(i,l):
    scene=reset()
    objects=model(i,l)
    def find(n):return bpy.data.objects[n]
    scene.view_layers[0].update()
    body=find('coachwork')
    hull=tree(body)
    for o in objects:
        if o.name.startswith(('arm','helmet','pilot','wing','feel','eyes')):
            hits=hull.overlap(tree(o))
            if hits:
                points=[body.data.polygons[a].center for a,b in hits]
                print('CHECK',i,l,o.name,len(hits),[tuple(round(f,2) for f in v) for v in points[::max(1,len(points)//3)]][:3])
    for side in 'lr':
        arm=find('arm_'+side)
        assert tree(arm).overlap(tree(find('steering')))
if __name__=='__main__':
    for i in range(6):check(i,1)
