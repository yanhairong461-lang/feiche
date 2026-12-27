"""Quad section tools and authored UV swatches for the standing character."""
import bpy, math, os, struct, zlib
import numpy as np
from math import cos,sin,tau,pi,copysign,atan2
from mathutils import Vector as V, Matrix
from pathlib import Path
HERE=Path(__file__).resolve().parent
TEX=HERE/'textures'
TEX.mkdir(exist_ok=True)
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
both=(-1,1)
def side(s):return '.L' if s>0 else '.R'
def clamp(x):return min(1,max(0,x))
def smooth(x):
    x=clamp(x)
    return x*x*(3-2*x)
def blend(a,b,t):
    f=smooth(t)
    return {a:1-f,b:f}
def signed(x,p):return copysign(abs(x)**p,x)
def lerp(a,b,t):return V(a).lerp(V(b),t)
def chunk(tag,data):
    return struct.pack('>I',len(data))+tag+data+struct.pack('>I',zlib.crc32(tag+data))
def png(name,p):
    h,w,_=p.shape
    raw=b''.join(b'\x00'+r.tobytes() for r in np.asarray(p[::-1],dtype='uint8'))
    (TEX/name).write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(raw,7))+chunk(b'IEND',b''))

# Pigment at each end of the cross section, roughness, metal, relief family.
palette={
 'hide':('981e25','e95635',.56,0,'scute'),'cheek':('bb2121','ef4828',.54,0,'peach'),
 'garnet':('7a1724','ce2125',.58,0,'peach'),'cream':('de8f57','ffe0ab',.62,0,'peach'),
 'gold':('d57b2a','ffdc89',.42,.18,'keratin'),'ivory':('f6c88a','fff8da',.32,0,'plain'),
 'sclera':('ffdbb4','fffaf2',.25,0,'plain'),'black':('100d19','261323',.2,0,'plain'),
 'brow':('21151c','43262a',.69,0,'peach'),'gums':('360c20','641022',.54,0,'plain'),
 'tongue':('b82143','ff7574',.35,0,'plain'),'iris':('ffbd34','853315',.21,0,'plain'),
 'membrane':('ffda87','db5b25',.65,0,'silk'),'flame':('ff9e0a','fff557',.39,.09,'plain'),
 'jacket':('a81123','e33128',.44,0,'leather'),'ink':('161522','343040',.56,0,'leather'),
 'band':('27232c','574048',.62,0,'leather'),'rubber':('151622','343443',.73,0,'plain'),
 'chalk':('ebd5b7','fff8dc',.64,0,'canvas'),'metal':('8e8177','fff1d9',.235,.91,'plain'),
 'pants':('143f48','487b78',.79,0,'canvas'),'pocket':('19535f','338085',.72,0,'canvas'),
 'thread':('bb915e','ffe8b3',.64,0,'plain'),'scarlet':('b71a18','f33922',.44,0,'leather'),
 'sole':('c89574','fff4d2',.68,0,'plain'),'lip':('701525','8f1624',.59,0,'plain'),
 'checker':('ffffff','ffffff',.65,0,'check'),'ear':('741530','de4338',.57,0,'peach'),
 'tail':('9a2022','dd4325',.57,0,'scute'),'horn':('a95429','ffeca6',.39,0,'keratin'),
 'hair':('9b1826','f23a25',.48,0,'peach'),'glint':('ffffff','ffffff',.2,0,'plain')
}
def texture_maps():
    # Reuse UV strips by surface family. Channel R is local micro-cavity, not baked key light.
    size=1024
    h,w=size//8,size//4
    tex=[np.zeros((size,size,3),np.uint8) for _ in range(3)]
    y,x=np.mgrid[:h,:w]
    u=np.clip((x-3)/(w-7),0,1)
    v=np.clip((y-3)/(h-7),0,1)
    rng=np.random.default_rng(42)
    for i,(k,(a,b,rough,m,kind)) in enumerate(palette.items()):
        t=v[:,:,None]
        c=np.array(list(bytes.fromhex(a)))*(1-t)+np.array(list(bytes.fromhex(b)))*t
        d=rng.normal(size=(h,w))
        z=d*.003
        relief=.0
        if kind=='scute':
            f=v*8+.22*np.sin(11*u+2*v)+.065*np.cos(33*u-14*v)
            xx=(u*14+.21*np.sin(7*v+14*u)+.5*np.floor(f))%1-.5
            yy=f%1
            arc=yy+1.25*xx**2
            seam=np.minimum(np.minimum(abs(arc-.94),abs(arc+.06)),(.5-abs(xx))*.64+.21*(yy<.25))
            z=.37*np.tanh(9*seam)+.02*d+.22*yy
            c*=1+.126*(z[:,:,None]-.5)-.142*np.exp(-seam[:,:,None]*36)
            relief=1.52
            shade=np.exp(-((u-.31+.075*np.cos(8*v))**2+(v-.42)**2)*16)
            c*=1-(.125*shade*(np.sin(6.28*(u*14+.5*np.floor(f)))<.3))[:,:,None]
        elif kind=='silk':
            vein=np.sin(42*u+3*np.cos(6*v+u)+.3*np.sin(44*v))
            z=.22*vein+.16*np.sin(145*u+v*9)+d*.029
            c*=1+(.056*vein-.17*(2*u-1)**6)[:,:,None]
            relief=1.34
        elif kind=='peach':
            z=.03*d+.02*np.sin(145*u)*np.sin(122*v)
            relief=.41
        elif kind=='keratin':
            z=np.sin(u*tau*48+v*1.3)*.29+d*.042+.23*np.sin(41*v+4*u)
            relief=.5
        elif kind=='leather':
            z=.11*d+.06*np.cos(x*.46+y*.51)+.044*np.cos(y*.32-x*.15)
            relief=.68
        elif kind in ('canvas','check'):
            z=.075*np.sin(2*x)*np.sin(2*y)+.04*d
            relief=.77
            if kind=='check':
                tile=(np.floor(u*16)+np.floor(v*3))%2
                c[:]=np.where(tile[:,:,None]>0,[36,32,41],[255,245,222])
        dy,dx=np.gradient(z)
        tangent=np.stack([-dx*relief,-dy*relief,np.ones_like(dx)],axis=-1)
        tangent/=np.linalg.norm(tangent,axis=-1,keepdims=True)
        occlusion=1-.24*np.maximum(0,.32-z) if kind=='scute' else 1-.009*np.abs(d)
        orm=np.stack([occlusion,rough+relief*.017*d+.059*np.sin(9*v+np.sin(15*u))+.024*np.cos(21*u-16*v)-.034*z,np.full_like(u,m,dtype=float)],axis=-1)
        for arr,out in zip([c,np.rint(127.5*(tangent+1)/5)*5,np.rint(orm*43)*255/43],tex):
            out[(i//4)*h:(i//4+1)*h,(i%4)*w:(i%4+1)*w]=arr.clip(0,255)
    for file,arr in zip(['base_color.png','normal.png','orm.png'],tex):png(file,arr)

def material():
    global mat
    mat=bpy.data.materials.new('Huobao • Pigment / textile / horn')
    nodes=mat.node_tree.nodes
    links=mat.node_tree.links
    bs=nodes.get('Principled BSDF')
    bs.inputs['Specular IOR Level'].default_value=.325
    def image(name,y,data):
        n=nodes.new('ShaderNodeTexImage')
        n.image=bpy.data.images.load(str(TEX/name))
        if data:n.image.colorspace_settings.name='Non-Color'
        n.location=(-840,y)
        n.label=name
        return n.outputs[0]
    links.new(image('base_color.png',480,False),bs.inputs['Base Color'])
    split=nodes.new('ShaderNodeSeparateColor')
    split.location=(-420,60)
    links.new(image('orm.png',120,True),split.inputs[0])
    links.new(split.outputs[1],bs.inputs['Roughness'])
    links.new(split.outputs[2],bs.inputs['Metallic'])
    output=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
    output.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
    group=nodes.new('ShaderNodeGroup')
    group.node_tree=output
    group.location=(-205,245)
    links.new(split.outputs[0],group.inputs[0])
    normal=nodes.new('ShaderNodeNormalMap')
    normal.location=(-381,-286)
    links.new(image('normal.png',-268,True),normal.inputs['Color'])
    links.new(normal.outputs[0],bs.inputs['Normal'])
def uv(k,u,v):
    i=list(palette).index(k)
    return ((i%4+.014+.972*u)/4,(i//4+.027+.946*v)/8)

pieces=[]
class Part:
    def __init__(self,name,bone,keep=.25,sub=2):
        self.name,self.bone,self.keep,self.sub=name,bone,keep,sub
        self.points=[];self.faces=[];self.st=[];self.weights=[]
        pieces.append(self)
    def surface(self,rows,key,closed=True,cap=True,weights=None,reverse=False):
        n,m=len(rows[0]),len(rows)
        start=len(self.points)
        for j,row in enumerate(rows):
            for i,p in enumerate(row):
                self.points.append(V(p))
                w=weights(j,i,V(p)) if callable(weights) else (weights or self.bone)
                self.weights.append({w:1} if isinstance(w,str) else w)
        def add(indices,uvs):
            self.faces.append([start+i for i in (indices[::-1] if reverse else indices)])
            self.st.append(uvs[::-1] if reverse else uvs)
        N=n if closed else n-1
        for j in range(m-1):
            for i in range(N):
                a,b=j*n+i,j*n+(i+1)%n
                col=key(j,i) if callable(key) else key
                add([a,b,b+n,a+n],[uv(col,r/N,t/(m-1)) for r,t in [(i,j),(i+1,j),(i+1,j+1),(i,j+1)]])
        if closed and cap:
            for j in [0,m-1]:
                ids=list(range(n))
                if not j:ids.reverse()
                col=key(0 if j==0 else j-1,0) if callable(key) else key
                add([j*n+i for i in ids],[uv(col,.5+.17*cos(tau*i/n),(.22 if not j else .78)+.17*sin(tau*i/n)) for i in ids])
    def cross(self,params,key,n=16,power=1,weights=None,form=None):
        # Each axial slice has an independent width, depth, offset and front/back height.
        rows=[]
        for j,s in enumerate(params):
            x,y,z,rx,ry=s[:5]
            row=[]
            for i in range(n):
                a=tau*i/n+pi/2
                u,v=signed(cos(a),power),signed(sin(a),power)
                pt=V((x+rx*u,y+ry*v,z+(s[5] if len(s)>5 else 0)*v))
                row.append(form(pt,u,v,j) if form else pt)
            rows.append(row)
        self.surface(rows,key,weights=weights)
    def stroke(self,path,widths,key,n=10,axis=None,weights=None,power=1,roll=0):
        pts=[V(p) for p in path]
        rows=[]
        for j,p in enumerate(pts):
            f=(pts[min(j+1,len(pts)-1)]-pts[max(0,j-1)]).normalized()
            if j==0:
                a=V(axis) if axis is not None else f.orthogonal().normalized()
            b=f.cross(a).normalized()
            if b.length<.1:b=f.orthogonal().normalized()
            a=b.cross(f).normalized()
            r=widths[j] if isinstance(widths,list) else widths
            w,h=r if isinstance(r,tuple) else (r,r)
            rows.append([p+a*w*signed(cos(tau*i/n+roll),power)+b*h*signed(sin(tau*i/n+roll),power) for i in range(n)])
        self.surface(rows,key,weights=weights)
    def lens(self,c,u,v,w,key,n=12,m=6,weights=None,power=1):
        c,u,v,w=map(V,(c,u,v,w))
        if u.cross(v).dot(w)<0:u=-u
        rows=[]
        for j in range(m+1):
            t=(j/m-.5)*(pi-.09)
            rows.append([c+w*signed(sin(t),power)+cos(t)**power*(u*signed(cos(tau*i/n),power)+v*signed(sin(tau*i/n),power)) for i in range(n)])
        self.surface(rows,key,weights=weights)
    def seam(self,path,r,col,n=6,weights=None):
        self.stroke(path,r,col,n,weights=weights)
    def build(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.points,[],self.faces)
        mesh.update()
        assert not mesh.validate(),self.name
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        layer=mesh.uv_layers.new(name='UV_Pigment')
        layer.data.foreach_set('uv',[v for face in self.st for point in face for v in point])
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(mat)
        groups={}
        for i,weights in enumerate(self.weights):
            for bone,w in weights.items():
                if w<.00001:continue
                if bone not in groups:groups[bone]=obj.vertex_groups.new(name=bone)
                groups[bone].add([i],w,'REPLACE')
        obj['lod_ratio']=self.keep
        if self.sub:
            mod=obj.modifiers.new('Finish • curvature','SUBSURF')
            mod.levels=1;mod.render_levels=self.sub
            mod.uv_smooth='PRESERVE_BOUNDARIES'
        return obj
