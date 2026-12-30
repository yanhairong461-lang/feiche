from pathlib import Path
import sys,json
from mathutils.bvhtree import BVHTree
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from proof import bpy,sources,out,assets
report={}
for key in sources:
    report[key]=[]
    for lod in (0,1):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        for part in ['kart','driver']:
            bpy.ops.import_scene.gltf(filepath=str(assets/'pilot'/(key+'_'+part+str(lod)+'.glb')))
        bpy.context.view_layer.update()
        coords={}
        trees={}
        for o in bpy.context.scene.objects:
            if o.type!='MESH':continue
            verts=coords[o.name]=[o.matrix_world@p.co for p in o.data.vertices]
            trees[o.name]=BVHTree.FromPolygons(verts,[f.vertices[:] for f in o.data.polygons])
        row={}
        for piece in ['pilot','helmet','arm_l','arm_r','tail','wheel_front_l','wheel_back_l','wheel_front_r','wheel_back_r']:
            if piece not in trees:continue
            for obj in ['seat','coachwork','steering']:
                contact=trees[piece].overlap(trees[obj])
                if not lod and contact and not piece.startswith('arm'):
                    from mathutils import Vector
                    pts=[sum([coords[piece][i] for i in bpy.data.objects[piece].data.polygons[j].vertices],Vector())/3 for j,k in contact]
                    print('REGION',key,piece,obj,[(round(min(v),3),round(max(v),3)) for v in zip(*pts)])
                d=min(trees[obj].find_nearest(p)[-1] for p in coords[piece])
                row[piece+'_'+obj]=[len(contact),round(d,5)]
        print(key,lod,{k:v for k,v in row.items() if v[0] or k=='pilot_seat'})
        report[key].append(row)
(out/'fit.json').write_text(json.dumps(report,indent=2))

# Hands wrap around the steering wheel. All other tested surfaces must clear.
for key,levels in report.items():
    for level,row in enumerate(levels):
        for pair,(overlaps,gap) in row.items():
            grip=pair in ('arm_l_steering','arm_r_steering')
            assert bool(overlaps)==grip,(key,level,pair,overlaps)
        assert row['pilot_coachwork'][1]<.012,(key,level,'footwell or seat gap')
        print('PASS static fit',key,level)
