"""Continuous lofts, turned profiles, swept pipes. Axis conventions match the race car."""
import bpy,math
from math import sin,cos,pi,tau,copysign,sqrt
from mathutils import Vector as V,Matrix
from finish import uv
X,Y,Z=V((1,0,0)),V((0,1,0)),V((0,0,1))
signs=(-1,1)
def sp(x,p):return copysign(abs(x)**p,x)
def path(pts,density=4):
    pts=list(map(V,pts));output=[]
    for j in range(len(pts)-1):
        a,b,c,d=pts[max(j-1,0)],pts[j],pts[j+1],pts[min(j+2,len(pts)-1)]
        for i in range(density):
            t=i/density
            output.append(b+(.5*t)*((c-a)+t*((2*a-5*b+4*c-d)+t*(3*b-3*c+d-a))))
    return output+[pts[-1]]
class Workshop:
    def __init__(self,level,mats):
        self.level=level
        self.hi=level==0;self.near=level==1
        self.mats=mats
        self.parts={}
        self.static=[]
    def n(self,h,l,d):return (h,l,d)[self.level]
    def part(self,name,kind='coach',pivot=(0,0,0),move=False):
        if not self.hi and not move and kind=='coach' and name not in self.static:
            self.static.append(name)
        if name not in self.parts:self.parts[name]=Panel(self,name,kind,pivot)
        return self.parts[name]
    def finish(self):
        if self.static:
            body=Panel(self,'scarlet_body','coach',(0,0,0))
            for name in self.static:
                part=self.parts.pop(name)
                offset=len(body.v)
                body.v.extend(part.v)
                body.st.extend(part.st)
                body.faces.extend(tuple(i+offset for i in face) for face in part.faces)
            self.parts[body.name]=body
        return [part.finish() for part in self.parts.values() if part.v]
class Panel:
    def __init__(self,ws,name,kind,pivot):
        self.ws=ws;self.name=name;self.kind=kind
        self.pivot=V(pivot);self.v=[];self.faces=[];self.st=[]
    def surface(self,rows,key,wrap=True,cap=False,reverse=False,coords=None):
        k=len(self.v);n=len(rows[0]);m=len(rows)
        self.v.extend(V(p)-self.pivot for row in rows for p in row)
        def add(ids,tex):
            self.faces.append(tuple(i+k for i in (ids[::-1] if reverse else ids)))
            self.st.extend(tex[::-1] if reverse else tex)
        N=n if wrap else n-1
        for j in range(m-1):
            for i in range(N):
                a=j*n+i;b=j*n+(i+1)%n
                col=key(j,i) if callable(key) else key
                st=[uv(col,*(coords(y,x) if coords else (x/N,y/(m-1)))) for y,x in ((j,i),(j,i+1),(j+1,i+1),(j+1,i))]
                add((a,b,b+n,a+n),st)
        if cap:
            for j in (0,m-1):
                col=key(min(j,m-2),0) if callable(key) else key
                add([j*n+i for i in (range(n) if j else reversed(range(n)))],[uv(col)]*n)
    def turn(self,origin,axis,profile,key,n=None,cap=True,power=1,guide=None):
        axis=V(axis).normalized();a=V(guide) if guide is not None else axis.orthogonal().normalized()
        b=axis.cross(a).normalized();a=b.cross(axis)
        n=n or self.ws.n(48,12,8)
        rows=[]
        for item in profile:
            d,r=item[:2];h=item[2] if len(item)>2 else r
            c=V(origin)+axis*d
            rows.append([c+a*r*sp(cos(tau*i/n),power)+b*h*sp(sin(tau*i/n),power) for i in range(n)])
        self.surface(rows,key,True,cap)
    def pipe(self,points,r,col,n=None,smooth=False,cap=True,guide=None):
        n=n or self.ws.n(16,7,5)
        pts=path(points,4) if smooth and self.ws.hi else list(map(V,points))
        rows=[]
        for j,p in enumerate(pts):
            t=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized()
            if j==0:a=V(guide) if guide is not None else t.orthogonal().normalized()
            b=t.cross(a).normalized();a=b.cross(t)
            rows.append([p+r*(a*cos(i*tau/n)+b*sin(i*tau/n)) for i in range(n)])
        self.surface(rows,col,True,cap)
    def line(self,a,b,r,col,n=None):
        self.pipe([a,b],r,col,n)
    def block(self,c,size,bevel,col,basis=None):
        # Rounded octants and a rolled horizontal edge, with explicit support loops.
        x,y,z=[s/2 for s in size];b=min(bevel,.91*min(x,y,z))
        n=self.ws.n(6,1,1)
        profile=[(-z,.09),(-z+b*.12,.51),(-z+b*.4,.83),(-z+b,1),(z-b,1),(z-b*.4,.83),(z-b*.12,.51),(z,.09)]
        if not self.ws.hi:profile=[profile[i] for i in ([0,3,4,7] if self.ws.near else [3,4])]
        def point(dx,dy,dz):
            v=V((dx,dy,dz))
            return V(c)+(basis@v if basis else v)
        rows=[]
        for h,r in profile:
            row=[]
            for j,(sx,sy) in enumerate([(1,1),(-1,1),(-1,-1),(1,-1)]):
                for i in range(n+1):
                    t=pi*.5*(j+i/n)
                    row.append(point(sx*(x-b)+b*r*cos(t),sy*(y-b)+b*r*sin(t),h))
            rows.append(row)
        self.surface(rows,col,cap=True)
    def finish(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.v,[],self.faces);mesh.update()
        assert not mesh.validate(),self.name
        mesh.polygons.foreach_set('use_smooth',[True]*len(mesh.polygons))
        for p in mesh.polygons:
            if len(p.vertices)>4:p.use_smooth=False
        st=mesh.uv_layers.new(name='UV_paint')
        st.data.foreach_set('uv',[f for xy in self.st for f in xy])
        obj=bpy.data.objects.new(self.name,mesh)
        bpy.context.collection.objects.link(obj)
        mesh.materials.append(self.ws.mats[self.kind])
        obj.location=self.pivot
        if self.name.endswith('_r') and self.name.startswith('wheel_'):obj.rotation_euler.z=pi
        return obj
