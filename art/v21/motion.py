from pathlib import Path
import sys,json
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from inspect_fit import *
from mathutils import Quaternion
def test(index,level):
    scene=reset()
    name=names[index]
    for kind in ['driver','kart']:
        bpy.ops.import_scene.gltf(filepath=str(ROOT/f'web/dist/assets/v21/{name}_{kind}{level}.glb'))
    find=lambda n:bpy.data.objects[n]
    for o in scene.objects:o.rotation_mode='XYZ'
    hull=tree(find('coachwork'))
    arms=[find('arm_'+s) for s in 'lr']
    rim=find('steering')
    basis=[V((s*.223,0,0))+rim.location-arm.location for s,arm in zip((1,-1),arms)]
    head=find('helmet')
    origin=head.location.copy()
    hits={}
    held=0
    for j in range(31):
        steer=sin(j*tau/30)
        q=Quaternion(Z,.45*steer)
        rim.rotation_euler=q.to_euler()
        for s,o,base in zip((1,-1),arms,basis):
            target=q@V((s*.223,0,0))+rim.location-o.location
            o.rotation_euler=base.rotation_difference(target).to_euler()
            o.scale=(target.length/base.length,)*3
        head.location=origin+V((.053*steer,0,.012*cos(j*.25)))
        head.rotation_euler=(.09,0,.38*steer)
        wings=[o for o in scene.objects if o.name.startswith('wing_')]
        for o in wings:o.rotation_euler.y=-math.copysign(1,o.location.x)*(.081*sin(j*.57)+(.22 if j>15 else 0))
        scene.view_layers[0].update()
        wheel=tree(rim)
        touching=0
        for o in [*arms,head,*wings]:
            sample=tree(o)
            overlap=hull.overlap(sample)
            if overlap:
                if o.name not in hits:
                    print('HIT',name,level,o.name,j,[tuple(round(x,3) for x in find('coachwork').data.polygons[k].center) for k,b in overlap[::max(1,len(overlap)//3)]])
                hits[o.name]=hits.get(o.name,0)+1
            if o in arms and wheel.overlap(sample):touching+=1
        if touching==2:held+=1
    seat=dims[index][5]
    mesh=find('coachwork')
    pelvis=tree(find('pilot'))
    conflicts=[a for a,b in hull.overlap(pelvis) if abs(mesh.data.polygons[a].center.z-seat)>.008]
    print('CHECK',name,level,held,hits,len(conflicts),flush=True)
    return dict(held=held,intersections=hits,offSeat=len(conflicts))
results={n:[test(i,l) for l in [0,1]] for i,n in enumerate(names)}
(HERE/'checks'/'motion.json').write_text(json.dumps(results,indent=2))
assert all(a['held']==31 and not a['intersections'] and not a['offSeat'] for pair in results.values() for a in pair)
print('PASS grips and driver envelope')
