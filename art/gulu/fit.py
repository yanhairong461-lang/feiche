"""Inspect intersections on the actual game buffers, in Blender coordinates."""
import sys,bpy
from pathlib import Path
from mathutils import Vector,Quaternion
from mathutils.bvhtree import BVHTree
from math import sin,cos
root=Path(__file__).resolve().parents[2]/'web/dist/assets/pilot'
for lod in range(2):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for k in ['driver','kart']:
        bpy.ops.import_scene.gltf(filepath=str(root/f'gulu_{k}{lod}.glb'))
    obs={o.name:o for o in bpy.context.scene.objects if o.type=='MESH'}
    for o in obs.values():
        if o.name not in ('steering','seat') and not o.name.startswith('wheel_'):assert o.data.uv_layers.active
    rim=obs['steering']
    h=obs['helmet'];rest=h.location.copy()
    for turn in [0,-1,-.7,.7,1]:
        q=Quaternion((0,-1,0),turn*.45)
        for i,side in [(1,'l'),(-1,'r')]:
            a=obs['arm_'+side]
            r=rim.location-a.location
            u=Vector((.223*i,0,0))
            a.rotation_mode='QUATERNION'
            a.rotation_quaternion=(r+u).rotation_difference(r+q@u)
            a.scale=(((r+q@u).length/(r+u).length),)*3
            wheel=obs['wheel_front_'+side]
            wheel.rotation_mode='XYZ'
            wheel.rotation_euler.z=(0 if i==1 else 3.14159)+turn*.43
        rim.rotation_mode='QUATERNION'
        rim.rotation_quaternion=q
        h.location=rest+Vector((.033*turn,0,-.012))
        h.rotation_mode='ZXY';h.rotation_euler=(.056,.064*turn,.318*turn)
        bpy.context.view_layer.update()
        pts={n:[o.matrix_world@v.co for v in o.data.vertices] for n,o in obs.items()}
        faces={n:[p.vertices[:] for p in o.data.polygons] for n,o in obs.items()}
        trees={n:BVHTree.FromPolygons(pts[n],faces[n]) for n in obs}
        print('FIT',lod,turn)
        gap=min((trees['seat'].find_nearest(v)[3] for v in pts['pilot'] if .87<v.z<1.14 and v.y>-.13))
        print('CUSHION_NEAREST_SAMPLED_VERTEX_MM',round(gap*1000,2))
        contacts=set()
        for a in ['arm_l','arm_r','helmet','pilot','wheel_front_l','wheel_front_r','wheel_back_l']:
            for b in ['coachwork','steering','seat','helmet','pilot']:
                if a.startswith('wheel_') and b=='seat':continue  # axle insertion
                if a==b or a=='pilot' and b=='helmet':continue
                hits=trees[a].overlap(trees[b])
                if not hits:continue
                contacts.add((a,b))
                p=[pts[a][v] for k,j in hits for v in faces[a][k]]
                print(a,b,len(hits),[(round(min(d),2),round(max(d),2))for d in zip(*p)])

        assert all((a,'steering') in contacts for a in ('arm_l','arm_r'))
        assert not any(b=='helmet' or a=='helmet' and b!='pilot' for a,b in contacts)
        print('PASS GRIPS AND HEAD',lod,turn)
