import sys
sys.dont_write_bytecode=True
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
from release_pilot import *
from inspect_fit import tree
def check(l):
    io.clean()
    for k in ['driver','kart']:io.load(out/f'huobao_{k}{l}.glb')
    ob=bpy.data.objects
    for o in io.scene.objects:
        assert o.data.materials and len(o.data.vertices)
        o.rotation_mode='XYZ'
    head=ob['helmet'];origin=head.location.copy()
    assert head.data.shape_keys.key_blocks.get('Blink')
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
        lean=.074*turn
        q=Quaternion(Y,.45*turn)
        rim.rotation_euler=q.to_euler()
        for s,a,u in zip([1,-1],arms,grips):
            v=rim.location+q@(X*s*.223)-a.location
            a.rotation_euler=u.rotation_difference(v).to_euler()
            a.scale=(v.length/u.length,)*3
        head.location=origin+V((lean*.61,0,.012*cos(t)))
        head.rotation_euler=(.024*cos(t)+.095*boost,lean,.46*turn)
        ob['tail'].rotation_euler.z=.029*cos(t)
        ob['pilot'].rotation_euler.y=.45*lean
        ob['pilot'].scale.z=1+.009*cos(t)
        wings=[ob['wing_'+s] for s in 'lr']
        for s,w in zip([1,-1],wings):w.rotation_euler.y=-s*(.081*sin(2*t)+.22*boost)
        io.scene.view_layers[0].update()
        wheel=tree(rim);face=tree(head)
        held+=int(all(wheel.overlap(tree(a)) for a in arms))
        for part in [head,*arms,*wings,ob['tail'],ob['pilot']]:
            shape=tree(part)
            for label,other,body in [('coach',hull,ob['coachwork']),('face',face,head),('steer',wheel,rim)]:
                if label=='face' and part in [head,ob['pilot']]:continue
                if label=='steer' and part in arms:continue
                h=other.overlap(shape)
                if part==ob['pilot'] and label=='coach':h=[(a,b) for a,b in h if abs(body.data.polygons[a].center.z-.842)>.009]
                if not h:continue
                name=part.name+'_'+label
                if name not in hits:print('HIT',name,j,[tuple(round(e,3) for e in body.matrix_world@body.data.polygons[a].center) for a,b in h[::max(1,len(h)//3)]])
                hits[name]=hits.get(name,0)+1
    print('FIT',l,bounds,held,hits,flush=True)
    return dict(lod=l,bounds=bounds,held=held,hits=hits)
result=[check(i) for i in (0,1)]
(io.dest/'motion.json').write_text(json.dumps(result,indent=2))
assert all(r['held']==31 and not r['hits'] for r in result)
print('PASS pilot fit')
