"""Local scenic architecture. None of these ribbons belong to the playable course."""
import bpy,sys,math
from pathlib import Path
from math import pi,tau,sin,cos
from random import Random
import numpy as np
here=Path(__file__).resolve().parent
sys.dont_write_bytecode=True
sys.path[:0]=[str(here.parent/'v21'),str(here.parent/'p1')]
from optix import require_gpu
from build import Mesh,V,X,Y,Z,radial,pack_colors
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
require_gpu(scene)
R=Random(602).uniform
objects=[]
def loc(x,z,h):return V((x,-z,h))
def add(m):objects.append(m.build())
def deck(m,fn,n):
    edge=[fn(i/n,1.5) for i in range(n+1)]
    for j in range(n):
        t=j/n;u=(j+1)/n
        m.quad(fn(t,-1.48),fn(t,1.48),fn(u,1.48),fn(u,-1.48),'74798d')
        if j%2==0:m.quad(fn(t,0)+.031*Z,fn(t,.12)+.031*Z,fn(u,.12)+.031*Z,fn(u,0)+.031*Z,'fff0cf')
        for side in [-1,1]:
            a,b=fn(t,side*1.47),fn(u,side*1.47)
            m.quad(a,b,b-Z*.69,a-Z*.69,'e49a65')
            m.quad(a,b,fn(u,side*1.21),fn(t,side*1.21),'ff706b' if j%2 else 'fff3cb')
            if j%2==0:m.tube([a,a+.53*Z],.082,'b7713a',4)
    for sign in [-1,1]:
        pts=[fn(i/n,1.48*sign) for i in range(n+1)]
        for h,r,c in [(.04,.106,'fff8da'),(.56,.067,'ffd276'),(-.59,.104,'ffdbad')]:
            m.tube([p+Z*h for p in pts],r,c,4)
def vault(m,fn,t0,t1,rise,base):
    def rim(w):
        return [fn(t0+(t1-t0)*(.5-.445*cos(j*pi/10)),w)-Z*(rise+.93-rise*sin(j*pi/10)) for j in range(11)]
    p,q=rim(-1.34),rim(1.34)
    for row in [p,q]:
        m.tube(row,.195,'fff4cd',5)
        for j in range(10):
            a,b=row[j:j+2]
            m.quad(a,b,b+Z*(rise*(1-sin((j+1)*pi/10))+.37),a+Z*(rise*(1-sin(j*pi/10))+.37),'f2c0a7' if j%2 else 'e3b193')
    for j in range(10):m.quad(p[j],p[j+1],q[j+1],q[j],'987185')
    t=fn(t0,0)
    m.spin(t,[(base-t.z,1.44),(-rise-1,1),(-rise-.68,1.21),(-rise*.59,.86),(-.6,1.47)],'ebba95',7)
    m.spin(t,[(-rise-1,1),(-rise-.85,1.45),(-rise-.58,1.35)],'fff0c5',7)
m=Mesh('skyway')
def spiral(t,w):
    a=t*tau*1.57-1.41
    r=24.6-15.85*t+.9*sin(a*2.4)+w
    return loc(-17+r*sin(a),146-r*cos(a),7.1+9.17*t)
deck(m,spiral,84)
for i in range(18):vault(m,spiral,i/18,(i+1)/18,1.97 if i<10 else 1.24,-1.35 if i<13 else 3.4)
add(m)
m=Mesh('arcspan')
def bridge(t,w):return loc(-94+47*t,104+14*t-6.6*sin(pi*t)-w,5.45+4.41*t)
deck(m,bridge,30)
for i in range(5):vault(m,bridge,i/5,(i+1)/5,3.4,-1.7)
add(m)
m=Mesh('marigold','tiles')
for j in range(6):
    a=j*tau/6
    d=Y*cos(a)+Z*sin(a);v=X.cross(d)
    rings=[];pigment=[]
    for i in range(15):
        t=i/14
        p=d*(.38+4.08*t)+v*(2.26*t*t-.54*t)-X*(.12+.55*sin(pi*t))
        w=.058+1.04*sin(pi*t**1.5)**.52
        phi=.69*t-.42
        axis=v*cos(phi)+X*sin(phi)
        rings.append([p+w*axis*cos(k*tau/10)+X*(.06+.168*w)*sin(k*tau/10) for k in range(10)])
        swatch=[('e6376c','fd4786','ff83a9'),('e3781f','ffaf1c','ffda63'),('ec7433','ff923b','ffcd61')][j%3]
        pigment.extend([swatch[0 if i<4 else 2 if k in (0,9) else 1] for k in range(10)])
    m.loft(rings,pigment)
    m.tube([r[0] for r in rings],.042,'ffacc4' if j%3==0 else 'ffdc7c',5)
m.tube([X*1.6,X*.32,-X*.52],[.32,.66,.82],'a45035',16)
m.tube([-X*.44,-X*.62,-X*.74],[.86,.86,.64],'ffb42d',22)
m.oval(-X*.72,(.39,.59,.59),'f85372',16,8)
add(m)
# Blue cupola, ribbed crown, balcony and recessed arcaded lantern.
m=Mesh('belvedere')
m.spin(V(),[(0,2.42),(.32,2.58),(.67,2.18),(3.55,2.18),(3.83,2.48),(4.18,2.35)],'ff9668',26)
for i in range(10):
    d=radial(tau*i/10);u=Z.cross(d)
    p=d*2.19+Z*.78
    pts=[p-u*.46]+[p+u*(-cos(j*pi/10)*.46)+Z*(1.88+.52*sin(j*pi/10)) for j in range(11)]+[p+u*.46]
    m.add(pts,[tuple(range(len(pts)))],'18669a')
    m.tube(pts,.088,'ffe0aa',6)
    m.tube([p,p+Z*2.28],.036,'a4dded',4)
    m.tube([p-u*.4+Z*1.72,p+u*.4+Z*1.72],.036,'a4dded',4)
    m.tube([d*2.62+Z*.68,d*2.62+Z*1.26],.084,'ffe7ba',6)
for h,r in [(.68,2.71),(1.26,2.68),(3.47,2.34),(4.23,2.38)]:m.spin(V(),[(h-.09,r-.1),(h,r),(h+.098,r)],'ffeabf',26)
dome=[(4.25+2.37*sin(pi*i/20),2.3*cos(pi*i/20)+.015) for i in range(11)]
m.spin(V(),dome,'4798d5',26)
for i in range(8):m.tube([Z*h+radial(i*tau/8)*(r+.043) for h,r in dome],.073,'ffb354',5)
m.spin(V(),[(6.52,.19),(6.79,.27),(7.04,.14),(7.57,.01)],'ffaf2e',12)
add(m)
# Wind-swept turf crown and broad leaves, including the thin hanging skirt.
m=Mesh('rim')
rings=[];colors=[]
for j,(r,h,c) in enumerate([(.89,-.66,'477539'),(1.035,-.42,'59912b'),(1.046,-.23,'8fc52f'),(.95,.01,'b4d945'),(.48,.082,'79ba32')]):
    ring=[]
    for k in range(48):
        a=k*tau/48
        ring.append(radial(a)*(r+.032*sin(a*7)+.018*sin(a*13))+Z*(h+(.04 if j>2 else .17)*sin(13*a+.23*j)))
        colors.append(c)
    rings.append(ring)
m.loft(rings,colors);add(m)
# Bake actual occlusion/light per component, retain the painted base colour.
scene.world=bpy.data.worlds.new('Sky');scene.world.color=(.38,.53,.75)
bpy.ops.object.light_add(type='SUN',location=(0,0,80))
sun=bpy.context.object;sun.data.energy=2.85
sun.rotation_euler=V((.51,-.34,-.79)).to_track_quat('-Z','Y').to_euler()
scene.cycles.samples=8
scene.cycles.use_denoising=False
for o in objects:
    bpy.ops.object.select_all(action='DESELECT')
    for other in objects:other.hide_render=other!=o
    o.select_set(True);bpy.context.view_layer.objects.active=o
    a=o.data.color_attributes['paint']
    orig=np.empty(4*len(a.data),'f')
    a.data.foreach_get('color',orig)
    require_gpu(scene)
    assert bpy.ops.object.bake(type='AO',target='VERTEX_COLORS')=={'FINISHED'}
    shade=np.empty_like(orig);a.data.foreach_get('color',shade)
    orig.reshape(-1,4)[:,:3]*=.66+.34*shade.reshape(-1,4)[:,:3]
    a.data.foreach_set('color',orig)
    print('V6 ambient',o.name,len(a.data),shade.mean())
for o in objects:o.hide_render=False;o.select_set(True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(here/'terraces.blend'),compress=True)
for lod in ('full','lite'):
    if lod=='lite':
        for o in objects:
            mod=o.modifiers.new('Lod','DECIMATE');mod.ratio=.6 if o.name=='marigold' else .5
    file=here.parents[1]/('web/dist/assets/coast6/'+lod+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(file),use_selection=True,export_apply=True,export_animations=False,export_vertex_color='ACTIVE')
    pack_colors(file)
    print('PASS',lod,file.stat().st_size)

import runpy
runpy.run_path(str(here/'pack.py'),run_name='__main__')
