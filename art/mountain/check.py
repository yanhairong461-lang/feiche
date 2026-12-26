"""Blender background check of actual GLB road seams, clearance, rails and rotor envelopes."""
import bpy,json
from pathlib import Path
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from collections import defaultdict

root=Path(__file__).resolve().parents[2]
track=json.loads((root/'art/track.json').read_text())
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(root/'web/dist/assets/windmill_mountain.glb'))
meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
print('SCAN',len(meshes),sum(len(m.data.loop_triangles) for m in meshes))
dg=bpy.context.evaluated_depsgraph_get()
trees={m.name:BVHTree.FromObject(m,dg) for m in meshes if m.location.length<.001}
rotors=[(o.location,o.scale.x*5.54) for o in meshes if o.name.startswith('petals_')]
road=trees.pop('Road_Surface_and_Markings')
rail=trees['Timber_Rails_and_Bunting']
hits=defaultdict(list)
points=track['points']
count=0
for i,p in enumerate(points):
    q=points[(i+1)%len(points)]
    for t in (0,.5):
        def field(k):return p[k]*(1-t)+q[k]*t
        origin=V((field('x'),-field('z'),field('y')))
        across=V((field('nx'),-field('nz'),0)).normalized()
        for side in (-1,1):
            if not rail.ray_cast(origin+V((0,0,1.09)),across*side,6.5)[0]:
                hits['rail gap'].append((i,side))
        for j in range(-14,15):
            lateral=j*.4
            pos=origin+across*lateral
            down=V((0,0,-1))
            height=road.ray_cast(pos+V((0,0,1)),down,1.1)[0]
            if height is None or not .09<height.z-origin.z<.205:
                hits['road seam'].append((i,lateral))
            for name,tree in trees.items():
                if tree.ray_cast(pos+V((0,0,4.2)),down,4.0)[0] is not None:
                    hits[name].append((i,lateral))
            if any((pos+V((0,0,2))-center).length<r+2 for center,r in rotors):
                hits['rotor sweep'].append((i,lateral))
            count+=1
for name,records in hits.items():
    print('BLOCKER',name,len(records),'stations',sorted({round(i*track['spacing']) for i,x in records})[:80],
          'lanes',min(x for i,x in records),max(x for i,x in records))
print('ROAD',count,'probes',len(hits),'issues')
assert not hits
