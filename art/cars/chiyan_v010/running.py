from loft import *
# Front and rear half track, longitudinal location, loaded radius, section width.
axles={'front':(.916,-1.175,.414,.286),'back':(.905,1.093,.542,.528)}
def wheels(ws):
    for axle,(x,y,r,w) in axles.items():
        for s in signs:
            suffix=axle+('_l' if s>0 else '_r')
            c=V((s*x,y,r))
            wheel=ws.part('wheel_'+suffix,pivot=c,move=True)
            tyre(wheel,c,r,w)
            suspension(ws,c,axle,s,suffix,w)
def tyre(m,c,r,width):
    ws=m.ws
    n=ws.n(112,24,16)
    half=width/2
    profile=[(-.87,.595),(-.983,.699),(-1,.818),(-.956,.918),(-.867,.979),(-.699,.997),(-.51,.999),
             (-.44,.999),(-.41,.981),(-.347,.981),(-.322,1),(.322,1),(.347,.981),(.41,.981),(.44,.999),
             (.51,.999),(.699,.997),(.867,.979),(.956,.918),(1,.818),(.983,.699),(.87,.595),(-.87,.595)]
    if not ws.hi:profile=[profile[i] for i in ([0,2,4,5,10,11,16,17,19,21,22] if ws.near else [0,2,4,10,11,17,19,21,22])]
    rows=[]
    for xx,rr in profile:
        row=[]
        for i in range(n):
            a=tau*i/n
            cut=.012 if ws.hi and (i+int(abs(xx)*5))%4==0 and abs(xx)<.9 else 0
            row.append(c+X*xx*half+(Y*cos(a)+Z*sin(a))*r*(rr-cut))
        rows.append(row)
    m.surface(rows,lambda j,i:'tread' if abs((profile[j][0]+profile[j+1][0])*.5)<.876 and j<len(profile)-2 else 'rubber',
            coords=lambda j,i:(i/n,.5+.5*profile[j][0]))
    # Deep-dish lip, machined spokes, recessed backing plate and hexagonal axle nut.
    m.turn(c,X,[(-half*.93,.58*r),(-half*.853,.64*r),(half*.84,.641*r),(half*.957,.624*r),(half*.975,.572*r),(half*.839,.542*r),(half*.56,.516*r)],
          lambda j,i:'iron' if j==1 else 'chrome' if j<5 else 'steel',ws.n(80,18,12),False)
    m.turn(c,X,[(half*.36,.536*r),(half*.46,.536*r)],'iron',ws.n(48,14,9))
    m.turn(c,X,[(-half*.95,.23*r),(-half*.91,.56*r)],'black',ws.n(36,12,8))
    for j in range(5):
        t=j*tau/5
        a=Y*cos(t)+Z*sin(t);b=X.cross(a)
        if ws.hi:
            basis=Matrix((X,b,a)).transposed()
            m.block(c+a*r*.359+X*half*.686,(.056,r*.227,r*.436),.017,'red',basis)
            m.block(c+a*r*.352+X*(half*.686+.028),(.008,r*.048,r*.341),.003,'ruby',basis)
            m.turn(c+X*half*.84+a*r*.159,X,[(0,.014),(.036,.014)],'chrome',6)
            for k in range(4):
                d=a*cos(.28*k)+b*sin(.28*k)
                m.turn(c+d*r*.453+X*half*.465,X,[(0,.01),(.003,.01)],'recess',7)
        else:
            m.turn(c+X*.681*half,a,[(.153*r,.03,.044),(.348*r,.036,.039),(.55*r,.027,.061)],
                   'red',6 if ws.near else 4,True,.55,X)
    m.turn(c,X,[(.584*half,.242*r),(.889*half,.212*r),(.951*half,.154*r),(1.052*half,.137*r)],
          lambda j,i:'red' if j==0 else 'chrome',ws.n(40,10,6))
    m.turn(c+X*half*1.049,X,[(0,r*.11),(.019,r*.1)],'steel',6)
    if ws.hi:
        for xx,rr in ((.956,.862),(.982,.769),(.917,.696)):
            m.turn(c+X*half*xx,X,[(-.003,rr*r),(.006,rr*r+.004),(.008,rr*r),(.003,rr*r-.004)],'edge',96,False)
        for j in range(28):
            t=tau*j/28;a=Y*cos(t)+Z*sin(t)
            m.line(c+X*.981*half+a*r*.738,c+X*.959*half+a*r*.767,.0028,'rubber',5)

def suspension(ws,c,axle,s,suffix,w):
    side=X*s
    a=V((.226*s,c.y,c.z-.087))
    p=ws.part('link_'+suffix,pivot=a,move=True)
    end=c-side*(w/2-.01)
    p.line(a,end,.045,'steel',ws.n(16,7,5))
    p.line(a+Y*.163,end-Y*.026,.025,'chrome',ws.n(14,5,4))
    p.turn(end,side,[(-.066,.091),(-.036,.117),(.024,.118)],'iron',ws.n(20,8,5))
    if axle=='front':
        p.pipe([a-Y*.353,a-Y*.367+side*.123,end-Y*.279,end-Y*.071,end],.033,'chrome',ws.n(18,6,4),True)
    start=a+side*.116+Y*(-.074)+Z*.36
    lower=end-side*.093-Y*.076
    shock=ws.part('strut_'+suffix,pivot=start,move=True)
    v=lower-start
    shock.line(start,lower,.024,'chrome',ws.n(14,6,4))
    shock.line(start,start+v*.42,.045,'red',ws.n(18,7,5))
    shock.line(lower-v*.14,lower,.043,'steel',ws.n(16,6,4))
    if ws.hi:
        dir=v.normalized();u=dir.orthogonal().normalized();b=dir.cross(u)
        pts=[start+v*(.075+.585*t)+(u*cos(11*pi*t)+b*sin(11*pi*t))*.054 for t in [i/84 for i in range(85)]]
        shock.pipe(pts,.01,'chrome',7)
    if ws.near:
        for i in (0,.32):
            shock.line(start+v*i,start+v*(i+.065),.051,'chrome',7)
