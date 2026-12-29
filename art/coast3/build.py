"""Blender 5.3: additive coastal modules, X east, -Y south, Z up. No camera/render."""
from pathlib import Path
import bpy,sys,math,json
from math import sin,cos,pi,tau
from random import Random
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'p1'))
sys.dont_write_bytecode=True
from build import Mesh,V,radial,ambient_occlusion,pack_colors,X,Y,Z
OUT=HERE.parents[1]/'web/dist/assets/coast3'
OUT.mkdir(parents=True,exist_ok=True)
if '--replace' not in sys.argv:
    assert not (HERE/'cape.blend').exists() and not list(OUT.glob('*.glb'))
bpy.ops.wm.read_factory_settings(use_empty=True)
rng=Random(9458)
R=rng.uniform
objs=[]
def loc(x,z,h):return V((x,-z,h))
def add(m,at=V()):
    obj=m.build(at)
    objs.append(obj)
    return obj
def sheet(m,rows,colors):
    w=len(rows[0]); faces=[]
    for j in range(len(rows)-1):
        for i in range(w-1):
            k=j*w+i
            faces.append((k,k+1,k+w+1,k+w))
    m.add(sum(rows,[]),faces,colors)
# Asymmetric, undercut shelves with vertical fluting. Separate the
# tilted sediment seams from the rounded, wind-scalloped turf lip.
def shelf(m,p,rx,ry,h,seed,n=36):
    rings=[];paint=[]
    for t,r,c in [(0,1.09,'545470'),(.12,1,'87758a'),(.41,.958,'b0928c'),(.46,.91,'765e70'),
                  (.49,.975,'997680'),(.74,.98,'ceb29e'),(.87,.928,'ac8782'),(.91,.95,'735863'),
                  (.927,.989,'467329'),(.984,.98,'83b525'),(1,.914,'bddd45'),(1.008,.68,'78ae35')]:
        row=[]
        for i in range(n):
            a=i*tau/n
            groove=sin(a*7+seed+.72*t)+.53*cos(a*13-seed)+.37*sin(21*a+t)
            b=a+.032*sin(a*5+seed)+.04*(1-t)
            depth=r*(1+.058*groove+.065*sin(3*a-seed)+.028*cos(9*a+seed+3*t))
            tilt=(sin(3*a+seed)+.4*cos(8*a+t))*(.028+.027*sin(pi*t))
            row.append(p+V((rx*(depth*cos(b)+.038*sin(a*2+t*5)),ry*depth*sin(b),h*(t+tilt))))
            paint.append(c)
        rings.append(row)
    m.loft(rings,paint)
def petal(m,p,d,u,v,l,w,curve,shades,steps=7,fan=4):
    rows=[];colors=[]
    for i in range(steps+1):
        t=i/steps; bell=.015+sin(pi*t**1.32)**.66
        center=p+d*l*t+v*curve*t*t
        row=[]
        for k in range(fan+1):
            a=k*2/fan-1
            row.append(center+w*bell*(a*u+v*(.38*a*a+.12*sin(5*t+2*a))))
            colors.append(shades[0 if t<.29 else 1 if abs(a)<.9 else 2])
        rows.append(row)
    sheet(m,rows,colors)

def leaf(m,p,a,len_,rise,w,col,steps=5):
    d=radial(a);u=Z.cross(d)
    rows=[];colors=[]
    for j in range(steps+1):
        t=j/steps; b=.022+sin(pi*t)**.74
        mid=p+d*(len_*t)+Z*(rise*t+.35*len_*sin(pi*t*.92))
        edge=u*cos(t*.71)+Z*sin(t*.71)
        row=[mid+edge*w*b*k-Z*abs(k)*b*w*.48 for k in [-1,0,1]]
        rows.append(row);colors.extend([col,'b1d637' if j else '417632',col])
    sheet(m,rows,colors)
def hibiscus(m,p,a,col):
    d=(radial(a)+Z*.7).normalized();u=Z.cross(d).normalized();v=d.cross(u)
    for k in range(5):
        t=k*tau/5
        petal(m,p,u*cos(t)+v*sin(t)+d*.64,v*cos(t)-u*sin(t),d,.29,.18,-.132,col,5,4)
    m.tube([p,p+d*.24,p+d*.29+Z*.03],[.032,.013,.018],'ffbd39',5)
    for k in range(5):
        t=tau*k/5
        m.tube([p+d*.23,p+d*.3+Z*.032+(u*cos(t)+v*sin(t))*.05],[.008,.019],'ffe665',4)
for j,palette in enumerate([('96223c','ff5139','ff9767'),('851050','ff459c','ffbbdf'),('dd4825','ffb12d','ffe882')]):
    m=Mesh('hibiscus_'+str(j))
    for i in range(13):
        leaf(m,V(),i*2.4,R(.34,.74),R(.15,.65),R(.09,.195),rng.choice(['237743','3a9e48','89c821']))
    for i in range(3):
        d=radial(i*2.4);p=d*.34+Z*R(.67,.97)
        m.tube([V(),p*.42+d*.1,p],.022,'52842b',4)
        hibiscus(m,p,2.4*i,palette)
    add(m)
m=Mesh('vine')
for i in range(6):
    h=R(.62,1.9);x=R(-.18,.18);y=(i-2.5)*.23
    path=[V((x-.098*sin(pi*k/8),y+.06*sin(k+i),-k*h/8)) for k in range(9)]
    m.tube(path,[.03-.0026*k for k in range(9)],'45642f',4)
    for k in range(8):
        leaf(m,path[k],pi+(-1)**k*.96,.25-k*.016,-.22,.109,rng.choice(['437827','6aab32','9cad25']),3)
add(m)
m=Mesh('sabre_palm')
path=[X*(.048*k*k)+Y*(.07*sin(k*.81))+Z*(.52*k) for k in range(10)]
m.tube(path,[.295-.018*i for i in range(10)],'9b5b35',9)
for i in range(1,9):
    m.tube([path[i]-Z*.058,path[i]],[.31-.018*i,.3-.018*i],'c78b4e',8)
for k in range(14):
    a=k*2.4;d=radial(a);u=Z.cross(d);l=R(2,3.4);rise=R(-1.36,.92)
    frond=[path[-1]+d*(j*l/11)+Z*(rise*j/11+1.03*sin(j*pi/12)) for j in range(12)]
    m.tube(frond,[.058-j*.005 for j in range(12)],'91ad33',4)
    for j in range(1,11):
        for sign in [-1,1]:
            wid=sin(j*pi/11)**.7
            petal(m,frond[j],u*sign+d*(.55+.052*j),d,Z,.48*wid,.19,-.44*wid,('588629','76b72b','399451'),3,2)
add(m)
# Built-in guardrail lashing fits the existing 14 cm timber posts.
m=Mesh('lash')
m.tube([V((.148*cos(k*pi/7),.148*sin(k*pi/7),.0032*k)) for k in range(43)],.027,'ffdb90',5)
m.tube([V((.13,.12,.043)),V((.2,.08,-.054)),V((.167,.042,-.153))],[.036,.034,.018],'ffbf6e',6)
add(m)
# Interleaved leaves and sprays of colour on turf edges.
m=Mesh('canopy')
for j in range(18):
    origin=radial(j*2.4)*R(.18,1)
    leaf(m,origin,j*2.4,R(.44,1.06),R(.18,.97),R(.15,.36),rng.choice(['5a9a29','82a525','33844a']),4)
    if j%4==0:
        m.spin(origin+Z*.78,[(-.16,.06),(-.06,.22),(.12,.09)],rng.choice(['ff668c','ffab29','fff7c6']),5)
add(m)
m=Mesh('reef')
shelf(m,V(),1,1,1,.31,26)
add(m)
# Far bank. Spillways lie beyond the easternmost racing line.
m=Mesh('headland')
for i,(x,z,y,a,b,h) in enumerate([(196,51,-2,24,24,15),(195,44,10,16,15,11),(194,41,19,10,10,8),
            (180,66,-1,11,10,19),(181,30,-2,11,10,17),(176,50,-1,8,12,19),(203,14,-1,17,17,20)]):
    shelf(m,loc(x,z,y),a,b,h,1.75*i,50)
# A jagged family of strata below the palace and two low springheads.
for i in range(11):
    a=(i-5)*.247
    shelf(m,loc(194-9.1*cos(a),41+10*sin(a),15),R(1.55,3.2),R(1.24,2.46),R(8,11.35),i*1.9,14)
for i in range(19):
    z=26+i*2.55
    shelf(m,loc(174+R(-2,2),z,-1),R(2,5),R(1.6,3.6),R(4,14),i,16)
for j,(z,h) in enumerate([(35,13.3),(46,12.8),(52,11.7),(68,15.2)]):
    shelf(m,loc(170,z,-.9),4.6,5.8,h+.9,j*.73,24)
add(m)
# Curved aqueduct with continuous soffit, keystones and cornice
m=Mesh('arcade')
def viaduct(t,k,h):
    a=t*1.8-1.03
    return loc(194-(24+k)*cos(a),49+(23+k)*sin(a),13+9*t+h)
for i in range(8):
    arc=[]
    for j in range(13):
        a=pi*j/12
        t=(i+.5-.42*cos(a))/8
        arc.append((t,-3.9+2.64*sin(a)))
    arc=[(i/8,-3.9),*arc,((i+1)/8,-3.9)]
    for k in [-1.4,1.4]:
        sheet(m,[[viaduct(t,k,h),viaduct(t,k,0)] for t,h in arc],'ffc597')
    sheet(m,[[viaduct(t,k,h) for k in [-1.4,1.4]] for t,h in arc],'ac7976')
    m.tube([viaduct(t,1.44,h) for t,h in arc[1:-1]],.23,'fff1cb',6)
    for t in [i/8,(i+1)/8] if not i else [(i+1)/8]:
        p=viaduct(t,0,-3.9)
        m.spin(p,[(-p.z-1,1.21),(-1,.83),(-.27,1.08),(.2,1.42)],'efaf8d',9)
for k in [-1.46,1.46]:
    for h,col in [(-.24,'fff1cf'),(.48,'f79755')]:
        m.tube([viaduct(j/48,k,h) for j in range(49)],.18,col,6)
    for j in range(35):
        m.tube([viaduct(j/34,k,0),viaduct(j/34,k,.56)],.09,'ffefc5',5)
sheet(m,[[viaduct(j/48,k,0) for k in [-1.5,1.5]] for j in range(49)],'af8177')
add(m)
m=Mesh('pavilion')
m.spin(V(),[(0,3.45),(.48,3.49),(.7,3.19),(5.9,3),(6.2,3.32),(6.55,3.15)],'ffad86',28)
for j in range(10):
    d=radial(j*tau/10);u=Z.cross(d);p=d*3.16+Z*1.51
    arch=[p-u*.57]+[p+u*(-.57*cos(k*pi/10))+Z*(2.7+.84*sin(k*pi/10)) for k in range(11)]+[p+u*.57]
    m.add(arch,[tuple(range(len(arch)))],'245491')
    m.tube(arch,.109,'fff2d1',6)
    m.tube([p,p+Z*3.46],.047,'7bcddd',4)
for h,r in [(.64,3.19),(1.5,3.32),(5.82,3.18),(6.39,3.23)]:
    m.spin(V(),[(h-.12,r),(h,r+.13),(h+.19,r)],'fff1ce',28)
profile=[(6.5+3.15*sin(i*pi/18),3.12*cos(i*pi/18)+.031) for i in range(10)]
m.spin(V(),profile,'fb4783',28)
for j in range(10):m.tube([radial(tau*j/10)*(r+.03)+Z*h for h,r in profile],.067,'ffbd3e',5)
m.spin(V(),[(9.56,.24),(9.9,.36),(10.25,.12),(10.95,.02)],'ffbd3e',10)
add(m)
m=Mesh('lantern')
m.spin(V(),[(0,1.96),(.39,2.05),(.6,1.95),(5.6,1.06),(5.91,1.32),(6.14,1.2)],'ffa675',20)
for h,r in [(.59,2),(4.92,1.36),(5.76,1.4)]:
    m.spin(V(),[(h-.12,r-.12),(h,r),(h+.13,r)],'ffedbf',16)
for i in range(6):
    d=radial(i*tau/6)
    m.tube([d*1.78+Z*1.43,d*1.55+Z*3.47,d*1.46+Z*3.76],[.37,.34,.12],'28508d',10)
add(m)
m=Mesh('pinwheel')
for i in range(6):
    a=i*tau/6;d=Y*cos(a)+Z*sin(a);u=X.cross(d)
    rows=[]
    for j in range(10):
        t=j/9;w=.05+.82*sin(pi*t**1.47)**.56
        center=d*(.14+3.82*t)+u*(1.47*t*t)-X*(.15+.42*sin(pi*t))
        rows.append([center+w*(u*cos(k*tau/8)+X*.22*sin(k*tau/8)) for k in range(8)])
    m.loft(rows,'ff4088' if i%2 else 'ffaf1f')
    m.tube([r[4] for r in rows],.052,'ffa4bd' if i%2 else 'ffe790',4)
m.tube([X*1.7,-X*.56],.52,'bb542f',14)
m.oval(-X*.6,(.36,.5,.5),'ffcd42',12,6)
add(m)
# Planar per-face projections for tileable detail. No seams in baked vertex AO.
for obj in objs:
    mesh=obj.data
    uv=mesh.uv_layers.new(name='tile')
    for f in mesh.polygons:
        drop=max(range(3),key=lambda i:abs(f.normal[i]))
        a,b=[i for i in range(3) if i!=drop]
        for i in f.loop_indices:
            p=mesh.vertices[mesh.loops[i].vertex_index].co
            uv.data[i].uv=(p[a],p[b])
    obj.select_set(True)
# Bake in local batches to avoid occlusion between unrelated library pieces.
for obj in objs:
    if obj.name not in ('headland','arcade'):ambient_occlusion([obj],False)
ambient_occlusion([obj for obj in objs if obj.name in ('headland','arcade')],False)
bpy.context.view_layer.objects.active=objs[0]
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(HERE/'cape.blend'),compress=True)
for lod in ['near','low']:
    path=OUT/(lod+'.glb')
    if lod=='low':
        for obj in objs:
            mod=obj.modifiers.new('budget','DECIMATE')
            mod.ratio=.47 if obj.name not in ['hibiscus_0','hibiscus_1','hibiscus_2','sabre_palm'] else .61
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_apply=True,
        export_yup=True,export_texcoords=True,export_animations=False)
    pack_colors(path)
    print('COAST',lod,path.stat().st_size)
for lod in ['near','low']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(OUT/(lod+'.glb')))
    meshes=[o for o in bpy.context.scene.objects if o.type=='MESH']
    assert len(meshes)==len(objs)
    assert all(o.data.uv_layers and o.data.color_attributes for o in meshes)
    print('PASS',lod,sum(len(o.data.loop_triangles) for o in meshes),'triangles')
