import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from release import *
from math import cos
from inspect_fit import tree
def check(l):
    io.clean()
    for k in ['driver','kart']:io.load(assets/f'mika_{k}{l}.glb')
    ob=bpy.data.objects
    for o in io.scene.objects:
        assert o.data.materials and len(o.data.vertices)
        o.rotation_mode='XYZ'
    head=ob['helmet'];origin=head.location.copy()
    chair=tree(ob['seat'])
    near=[chair.find_nearest(ob['pilot'].matrix_world@v.co)[3] for v in ob['pilot'].data.vertices if abs(v.co.x)<.177 and v.co.y>-.08 and (ob['pilot'].matrix_world@v.co).z<.80]
    print('GAP',min(near))
    hull=tree(ob['coachwork'])
    rim=ob['steering'];arms=[ob['arm_'+s] for s in 'lr']
    grips=[rim.location+X*s*.223-a.location for s,a in zip([1,-1],arms)]
    hits={};held=0;points=[]
    for o in io.scene.objects:
        if o.name.startswith(('coach','wheel','running','brake','steering')):points.extend(o.matrix_world@v.co for v in o.data.vertices)
    bounds=[[round(min(v[i] for v in points),5),round(max(v[i] for v in points),5)] for i in range(3)]
    for j in range(31):
        t=j*tau/30
        turn=sin(t);boost=j>=15
        lean=.087*turn
        q=Quaternion(Y,.45*turn)
        rim.rotation_euler=q.to_euler()
        for s,a,u in zip([1,-1],arms,grips):
            v=rim.location+q@(X*s*.223)-a.location
            a.rotation_euler=u.rotation_difference(v).to_euler()
            a.scale=V((s,1,1))*(v.length/u.length)
        head.location=origin+V((lean*.61,0,.012*cos(t)))
        head.rotation_euler=(.024*cos(t)+.095*boost,lean,.46*turn)
        ob['pilot'].rotation_euler.y=.45*lean
        ob['pilot'].scale.z=1+.009*cos(t)
        tires=[o for o in io.scene.objects if o.name.startswith('wheel_')]
        for tire in tires:
            tire.rotation_mode='ZXY'
            tire.rotation_euler.z=(pi if tire.name.endswith('_r') else 0)+(.39*turn if 'front' in tire.name else 0)
            tire.rotation_euler.x=t
        io.scene.view_layers[0].update()
        wheel=tree(rim);face=tree(head)
        held+=int(all(wheel.overlap(tree(a)) for a in arms))
        for tire in tires:
            contact=hull.overlap(tree(tire))
            if contact:
                if tire.name not in hits:print('HIT',tire.name,j,[tuple(round(e,3) for e in ob['coachwork'].data.polygons[a].center) for a,b in contact[::max(1,len(contact)//4)]])
                hits[tire.name]=hits.get(tire.name,0)+1
        for part in [head,*arms,ob['pilot']]:
            shape=tree(part)
            for label,other,body in [('seat',chair,ob['seat']),('coach',hull,ob['coachwork']),('face',face,head),('steer',wheel,rim)]:
                if label=='face' and part in [head,ob['pilot']]:continue
                if label=='steer' and part in arms:continue
                h=other.overlap(shape)

                if not h:continue
                name=part.name+'_'+label
                if name not in hits:print('HIT',name,j,[tuple(round(e,3) for e in body.matrix_world@body.data.polygons[a].center) for a,b in h[::max(1,len(h)//3)]])
                hits[name]=hits.get(name,0)+1
    print('FIT',l,bounds,held,hits,flush=True)
    return dict(lod=l,cushionGap=min(near),bounds=bounds,held=held,hits=hits)
result=[check(i) for i in (0,1)]
(io.dest/'motion.json').write_text(json.dumps(result,indent=2))
assert all(r['held']==31 and not r['hits'] for r in result)
print('PASS pilot fit')
