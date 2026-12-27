from pathlib import Path
import sys
sys.path.insert(0,str(Path(__file__).resolve().parent))
sys.dont_write_bytecode=True
from cast import *
args=sys.argv[sys.argv.index('--')+1:]
def atlas():
    import numpy as np
    finish.TEX.mkdir(exist_ok=True)
    al=np.zeros((256,256,3),np.uint8)
    orm=np.zeros_like(al);nm=np.zeros_like(al);nm[:]=(128,128,255)
    for j,(k,v) in enumerate(palette.items()):
        y=(j//8)*32;x=(j%8)*32
        al[y:y+32,x:x+32]=list(bytes.fromhex(v))
        k=tiles.get(k,k)
        metal=k in ('metal','gun','chrome')
        orm[y:y+32,x:x+32]=(255,46 if k in ('chrome','glass') else 71 if k in paint or metal else 171 if k in ('rock','sand','rubber','leaf') else 116,237 if metal else 66 if k in paint else 0)
    for name,data in [('base_color',al),('normal',nm),('orm',orm)]:finish.save(finish.TEX/(name+'.png'),data)
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.unit_settings.system='METRIC'
    return scene
def model(i,l):
    w=start(i,l)
    b=board(w)
    head,body=rider(w)
    from coach import detail
    from expression import face
    detail(w,b)
    face(w,head,body)
    from polish import contour
    contour(w,b,head)
    return w.finish()
def render(label,angles,level,trial=False):
    from release import vehicle
    scene=reset()
    studio.setup(scene)
    cam=scene.camera
    cam.data.type='ORTHO'
    cam.data.ortho_scale=20.4
    scene.render.resolution_x=1920 if trial else 3000
    scene.render.resolution_y=(300 if trial else 420)*len(angles)
    height=3.1875 if trial else 2.856
    scene.cycles.samples=4 if trial else 6
    originals=[]
    for row,a in enumerate(angles):
        for i in range(6):
            if row==0:
                originals.append(model(i,level))
            parts=[o.copy() for o in originals[i]]
            for o in parts:scene.collection.objects.link(o)
            if trial:
                pivot=V((0,.127,dims[i][5]))
                scale=[1,1.10,1.15,1.20][row]
                rim=next(o.location for o in parts if o.name.startswith('steering'))
                for o in parts:
                    if vehicle(o):continue
                    base=o.location.copy()
                    o.location=pivot+scale*(base-pivot)
                    if o.name.startswith('arm_'):
                        grip=rim+X*(-.223 if o.name.startswith('arm_l') else .223)
                        o.rotation_euler=(grip-base).rotation_difference(grip-o.location).to_euler()
                        o.scale*=(grip-o.location).length/(grip-base).length
                    else:o.scale*=scale
            turn=Matrix.Rotation(a,3,'Z')
            for o in parts:
                o.location=turn@o.location+V(((i-2.5)*3.4,row*4,0))
                o.rotation_euler=(turn@o.rotation_euler.to_matrix()).to_euler()
                o.name=f'{row}_{i}_{o.name}'
    for group in originals:
        for o in group:bpy.data.objects.remove(o,do_unlink=True)
    # Translate rows vertically for identical orthographic projection.
    for o in scene.objects:
        if o.type=='MESH' and o.name[0].isdigit():
            o.location.z+=(len(angles)-1-int(o.name[0]))*height
    focus=V((0,0,height/2-.10+height/2*(len(angles)-1)))
    cam.location=focus-Y*28
    cam.rotation_euler=(pi/2,0,0)
    for o in scene.objects:
        if o.type=='LIGHT':
            o.location*=3.4
            o.data.energy*=9
            o.data.size*=3
            o.data.size_y*=3
    scene.render.filepath=str(HERE/(label+'.png'))
    bpy.ops.render.render(write_still=True)
    print('VIEW',label,flush=True)
if __name__=='__main__':
    render('review',[0,-pi/2,pi,pi-.58],1)
    if '--trials' in args:
        for label,angle in [('front',0),('side',-pi/2),('rear',pi)]:
            render('scale_'+label,[angle]*4,1,True)
