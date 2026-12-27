import sys, math, json, bpy
from pathlib import Path
from mathutils import Vector as V, Matrix
from math import sin, cos, pi, tau, sqrt
HERE=Path(__file__).resolve().parent
ROOT=HERE.parents[1]
sys.path.append(str(HERE.parent/'cars/chiyan_v010'))
import loft,finish,studio,pack
from loft import X,Y,Z,signs,sp
names='huobao mika shanshan gulu shidun paopao'.split()
# half track, front/rear axle positions, tyre radius & width, hip, shoulder, head centre
dims=[(.839,-.875,.88,.402,.33,.842,1.366,1.895),
      (.848,-.873,.85,.398,.318,.803,1.316,1.87),
      (.868,-.93,.79,.447,.41,.943,1.444,1.975),
      (.76,-.706,.706,.342,.326,.896,1.384,1.723),
      (.895,-.912,.878,.464,.422,.965,1.503,1.963),
      (.846,-.788,.802,.41,.342,.774,1.29,1.814)]
paint=['scarlet','pearl','taxi','violet','olive','marine']
skin=['ruby','pearl','lemon','orchid','sand','aqua']
palette=dict(scarlet='df1123',pearl='edf4fa',taxi='ffb600',violet='7822c1',olive='758735',marine='045add',
 ruby='d82718',lemon='ffcb0b',orchid='a249de',sand='968159',aqua='12bbf8',horn='ffc163',belly='ffc06e',
 chrome='d0d4d9',gun='454357',rubber='211f29',black='0d0b15',chair='622f20',edge='333345',cream='ffeed2',
 coral='ed3854',iris='5eac25',teal='00dbe7',lip='5d111c',pink='ff83cd',plum='552481',blue='094ada',
 leaf='638a14',lime='a0c32e',rock='75654e',glass='07223c',snow='ffffff',orange='ff7108',indigo='10266e',
 cyan='67f6ff',yellow='ffdd45',ember='962212',navy='0b1123',lavender='ff88fc',metal='8d94a4')
tiles={**{'shell_'+n:skin[i] for i,n in enumerate(names)},**{'tire_'+n:'rubber' for n in names}}
palette.update({k:palette[v] for k,v in tiles.items()})
def uv(key,u=.5,v=.5):
    i=list(palette).index(key)
    if key not in tiles and key not in ('ruby','sand','rubber','leaf','chair','rock'):u=v=.5
    return ((i%8+.07+.86*u)/8,(i//8+.07+.86*v)/8)
loft.uv=uv
finish.TEX=HERE/'textures'
def materials(i):
    m=finish.materials()
    for k,code in [('beam',['ffce6d','4efbff','fff7c0','ef83ff','ffbc61','00edff'][i]),('stop',{1:'00f8ff',3:'f58aff'}.get(i,'ff141c'))]:
        p=m[k].node_tree.nodes.get('Principled BSDF')
        c=tuple((x/255)**2.2 for x in bytes.fromhex(code))+(1,)
        for n in ('Base Color','Emission Color'):p.inputs[n].default_value=c
        p.inputs['Emission Strength'].default_value=2.2
    for k,v in m.items():v.name='v21_'+k
    return m
def start(i,level):
    w=loft.Workshop(level,materials(i))
    w.i=i
    w.col=paint[i]
    w.m=skin[i]
    w.x,w.f,w.r,w.rad,w.width,w.seat,w.shoulder,w.head=dims[i]
    return w
def part(w,name,c=(0,0,0),mat='coach'):
    return w.part(name,mat,c,True)
def tube(p,cs,r,k,n=6):
    p.pipe(cs,r,k,p.ws.n(16,n,5),True)
def oval(p,c,r,k,n=12,m=8,q=1):
    if p.name=='helmet' and not p.v:k='shell_'+names[p.ws.i]
    n=p.ws.n(max(24,n*2),n,max(6,n-3))
    m=p.ws.n(max(14,m*2),m,max(4,m-2))
    p.turn(c,Z,[(r[2]*sp(sin(t),q),r[0]*cos(t)**q,r[1]*cos(t)**q) for t in [-1.535+3.07*j/m for j in range(m+1)]],k,n,True,q,X)
def ring(p,c,axis,a,b,k,n=18):
    d=p.ws.n(10,4,3)
    p.turn(c,axis,[(b*sin(j*tau/d),a+b*cos(j*tau/d)) for j in range(d+1)],k,p.ws.n(44,n,12),False)
def disk(p,c,axis,r,l,k,n=16):
    p.turn(c,axis,[(-l*.5,r*.88),(0,r),(l*.5,r*.9)],k,p.ws.n(40,n,10))
def sweep(p,points,k,n=9):
    # Parallel transported rings along a tapered spine
    spine=[V(v[:3]) for v in points]
    if p.ws.hi:
        spine=loft.path(spine,4)
    rows=[]
    N=p.ws.n(n*2,n,max(5,n-3))
    for j,c in enumerate(spine):
        t=j*(len(points)-1)/(len(spine)-1)
        a=min(len(points)-2,int(t))
        r=points[a][3]*(a+1-t)+points[a+1][3]*(t-a)
        tangent=(spine[min(j+1,len(spine)-1)]-spine[max(0,j-1)]).normalized()
        if not j:u=tangent.orthogonal().normalized()
        v=tangent.cross(u).normalized()
        u=v.cross(tangent)
        rows.append([c+r*(u*cos(i*tau/N)+v*sin(i*tau/N)) for i in range(N)])
    p.surface(rows,k,cap=True)
def board(w):
    i=w.i
    b=part(w,'coachwork')
    x,f,r,h=w.x,w.f,w.r,w.rad
    for s in signs:
        for axle,y in [('front',f),('back',r)]:
            c=V((s*x,y,h))
            p=part(w,'wheel_'+axle+('_l' if s>0 else '_r'),c)
            a=w.width/2
            p.turn(c,X,[(a*t,h*g) for t,g in [(-1,.59),(-1,.83),(-.88,.964),(-.64,1),(.64,1),(.88,.964),(1,.83),(1,.59),(.87,.54)]] ,'tire_'+names[i],w.n(64,24,16))
            disk(p,c+X*a*.88,X,h*.57,.08,'chrome' if i==0 else 'gun')
            disk(p,c+X*a*1.13,X,h*.25,.05,'chrome',10)

            b.line((0,y,h),c,.082,'gun',7)
    b.block((0,0,h+.032),(1.02,1.89 if i==3 else 2.47,.31),.112,'edge')
    if i==3:
        b.turn((0,0,0),Z,[(.624,.532,.722),(.721,.892,1.113),(.794,1.094,1.394),(.843,1.124,1.422),(.91,1.08,1.37),(1.055,.735,.799),(1.042,.637,.703),(.71,.6,.65)],w.col,w.n(80,36,24),False,1,X)
    else:
        truck=i in (2,4)
        ceiling=[1.038,1.017,1.181,0,1.211,.967][i]
        nose=[-1.416,-1.478,-1.382,0,-1.504,-1.461][i]
        tail=[1.386,1.384,1.173,0,1.455,1.375][i]
        for side in signs:
            if i in (1,5):
                from shell import fairing
                fairing(w,b,side)
                continue
            b.block((side*.627,.032,ceiling-.222),(.237,.806,.449),.083,w.col)
            for y in (f,r):
                rows=[]
                for j in range(w.n(52,22,12)+1):
                    start_angle=.155 if truck else .064
                    t=start_angle+(pi-2*start_angle)*j/w.n(52,22,12)
                    u=sp(cos(t),.49 if truck else 1)
                    v=sp(sin(t),.49 if truck else 1)
                    rows.append([(side*xx,y+u*(h+dr),h+v*(h+dr)) for xx,dr in [(.45,.051),(.474,.162),(.623,.218),(.804,.214),(.901,.189),(.961,.145),(.989,.077),(.962,.054)]])
                if truck:
                    for row in rows:
                        row.extend([(side*.584,row[-1][1],row[-1][2]-.03),(side*.523,row[-1][1],h+.037)])
                b.surface(rows,lambda j,l:'edge' if truck and l>=4 else w.col,False,False,side<0)
        if truck:
            b.block((0,(nose-.573)/2,ceiling-.26),(1.197,-nose-.573,.65),.113,w.col)
            b.block((0,(tail+.583)/2,ceiling-.254),(1.224,tail-.583,.6),.095,w.col)
            tube(b,[(-.524,.592,1.07),(-.504,.594,1.548),(-.418,.594,1.63),(.418,.594,1.63),(.504,.594,1.548),(.524,.592,1.07)],.049,'black' if i==2 else w.col,8)
            if i==2:disk(b,(0,1.28,1.109),Y,.384,.319,'rubber',22)
        else:
            for d,end in [(-1,-nose),(1,tail)]:
                rows=[]
                profile=[(.509,.658,.98),(.65,.756,1.046),(.95,.812,1.04),(end-.192,.814,.962),(end-.063,.707,.84),(end,.57,.727)]
                if w.level!=2:profile=loft.path(profile,3 if w.hi else 2)
                for y,wid,k in profile:
                    if i==1:k-=.064*max(0,1-abs(y-.78))
                    top=ceiling*k+(.083 if d==1 else 0)
                    if i==5 and d<0:top-=max(0,y-.52)*.166
                    rows.append([(wid*.817*sp(cos(t),.67),y*d,.324+(top-.324)*(.5+.5*sp(sin(t),.68))) for t in [j*tau/w.n(56,22,16) for j in range(w.n(56,22,16))]])
                b.surface(rows,w.col,True,True,d>0)
    b.block((0,.131,w.seat-.063),(.827,.51,.125),.06,'chair' if i in (0,2) else 'black')
    b.block((0,.392,w.seat+(.125 if i==0 else .217)),(.727,.133,.328 if i==0 else .527),.07,'chair' if i in (0,2) else 'edge')
    if i in (1,5):
        b.block((0,.419,w.seat+.386),(.657,.181,.602),.086,'navy')
        b.block((0,.511,w.seat+.591),(.284,.041,.067),.018,'teal' if i==1 else 'blue')
    hub=V((0,-.373,w.shoulder-.121))
    rim=part(w,'steering',hub)
    ring(rim,hub,Y,.223,.03,'black',24)
    rim.line(hub-X*.224,hub+X*.224,.026,'metal')
    disk(rim,hub,Y,.074,.082,'gun')
    b.line(hub,hub-Y*.285-Z*.181,.03,'black')
    return b
