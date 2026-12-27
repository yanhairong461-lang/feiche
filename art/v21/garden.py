"""Small reusable clusters for the outside of Windmill Island's guard rails."""
import bpy,random,math,sys
from pathlib import Path
from mathutils import Vector as V
from math import sin,cos,pi,tau
random.seed(593)
here=Path(__file__).parent
bpy.ops.wm.read_factory_settings(use_empty=True)
up=V((0,0,1))
points=[]
faces=[]
colors=[]

def strip(rows):
    start=len(points)
    n=len(rows[0])
    for row in rows:
        for p,color in row:
            points.append(p)
            colors.append((*color,1))
    for j in range(len(rows)-1):
        for i in range(n-1):
            k=start+j*n+i
            faces.append((k,k+1,k+n+1,k+n))

def save(name):
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    mesh.polygons.foreach_set('use_smooth',[True]*len(faces))
    attr=mesh.color_attributes.new(name='baked',type='BYTE_COLOR',domain='POINT')
    for c,color in zip(attr.data,colors):c.color=color
    mesh.color_attributes.active_color=attr
    o=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(o)
    print('COUNT',name,len(faces)*2)
    points.clear()
    faces.clear()
    colors.clear()

def blade(root,axis,width,normal,arc,color):
    rows=[]
    for t,w in [(0,.02),(.32,.91),(.69,1),(1,.022)]:
        c=root+axis*t+normal*arc*sin(pi*t)
        shade=color*(.26+.74*t)
        rows.append([(c+width*w*u+normal*(.038*w*(1-abs(u))),shade*(1-.12*u)) for u in [-1,0,1]])
    strip(rows)

def flower(center,face,r,color):
    a=face.orthogonal().normalized()
    b=face.cross(a).normalized()
    for j in range(5):
        angle=j*tau/5
        d=a*cos(angle)+b*sin(angle)
        tangent=face.cross(d)
        rows=[]
        for t,w in [(0,.08),(.48,.43),(.84,.52),(1,.25)]:
            row=[]
            for u in [-1,0,1]:
                pos=center+r*(d*(t-.078*abs(u))+tangent*w*(u+.23)+face*(.36*t*t+.087*abs(u)))
                row.append((pos,V((1,.37,.012)).lerp(color,min(1,t*1.49))*(.56+.45*t-.09*u)))
            rows.append(row)
        strip(rows)
    strip([[(center+r*(face*h+w*(a*cos(j*tau/7)+b*sin(j*tau/7))),V((1,.79,.055))) for j in range(8)] for h,w in [(0,.16),(.43,.115),(.51,.002)]])

for k,color in enumerate([(1,.044,.128),(1,.41,.014),(.96,.079,.57)]):
    for j in range(16):
        a=j*2.399
        axis=V((cos(a),sin(a),0))
        length=.8+random.random()*.41
        reach=(.86-.029*j)*length
        blade(axis*.075,axis*reach+up*(.31+j*.06),up.cross(axis)*(.12+random.random()*.114),up,.25,
              V(random.choice([(.24,.68,.034),(.048,.47,.082),(.46,.79,.037),(.025,.32,.113)])))
    for j in range(3):
        angle=j*tau/3+k*.65
        axis=V((cos(angle),sin(angle),0))
        flower(axis*.36+up*(1.21-j*.16),(axis+.64*up).normalized(),.39-.044*j,V(color))
    save('bloom_'+str(k))
# Segmented shelves have different bevel depths, tilted beds and recessed basal bands.
for layer in range(3):
    rows=[]
    for height,r,shade in [(0,.03,.38),(.036,.85,.57),(.16,1,.84),(.243,.94,.99),(.288,.684,1),(.307,.012,.9)]:
        row=[]
        for j in range(13):
            a=tau*j/12
            radius=r*(1+.085*sin(3*a+layer)+.037*sin(a*5))
            z=height+.314*layer+.038*sin(a*2+layer)*r+.041*r*cos(a)
            pos=V((radius*cos(a),radius*sin(a),z))
            row.append((pos,V((.52,.344,.287))*(shade*(1+.093*cos(j+layer)))))
        rows.append(row)
    strip(rows)
save('ledge')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'garden.blend'),compress=True)
bpy.ops.object.select_all(action='SELECT')
dest=here.parents[1]/'web/dist/assets/garden.glb'
bpy.ops.export_scene.gltf(filepath=str(dest),use_selection=True,export_format='GLB',export_vertex_color='ACTIVE')
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(dest))
assert len(bpy.data.objects)==4 and all(o.data.color_attributes for o in bpy.data.objects)
print('PASS',dest.stat().st_size)
