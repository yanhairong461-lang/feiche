from loft import *
# y, width at belt, lower sill, shoulder. Undercut waist opens to a raised rear deck.
lines=[(-.916,.462,.454,1.05),(-.827,.481,.415,1.128),(-.713,.495,.376,1.172),
       (-.628,.52,.344,1.192),(-.49,.524,.334,1.17),(-.395,.513,.33,1.115),
       (-.14,.502,.336,1.069),(.12,.526,.346,1.066),(.37,.558,.362,1.097),
       (.6,.573,.39,1.135),(.82,.591,.418,1.168),(1.03,.59,.429,1.174),
       (1.33,.58,.42,1.158),(1.491,.551,.399,1.112),(1.55,.49,.389,1.06),(1.57,.433,.4,1.022)]
def beltpoint(c,t,s):
    y,w,b,z=c
    return V((s*w*(1-.125*(1-t)**3+.022*sin(pi*t)),y,b+(z-b)*t))
def carriage(ws):
    shell=ws.part('01_enamel_bathtub')
    trim=ws.part('02_coaming')
    inside=ws.part('03_carbon_sill')
    N=ws.n(4,1,1)
    # Cubic interpolation along both sides.
    slices=[]
    for j in range(len(lines)-1):
        for k in range(N):
            t=k/N
            A,B,C,D=[lines[max(0,min(len(lines)-1,h))] for h in (j-1,j,j+1,j+2)]
            slices.append(tuple(b+.5*t*(c-a+t*(2*a-5*b+4*c-d+t*(3*b-3*c+d-a))) for a,b,c,d in zip(A,B,C,D)))
    slices.append(lines[-1])
    for s in signs:
        levels=[0,.038,.122,.28,.51,.73,.89,.97,1] if ws.hi else [0,.09,.35,.7,1]
        rows=[[beltpoint(c,t,s) for t in levels] for c in slices]
        shell.surface(rows,lambda j,i:'flames' if slices[j][0]<.82 else 'red',False,False,s>0,
            lambda j,i:(max(0,min(1,(slices[j][0]+.79)/1.61)),levels[i]))
        rows=[]
        for c in slices:
            y,w,b,z=c
            top=beltpoint(c,1,s)
            rows.append([top,top-s*.008*X+Z*.019,top-s*.031*X+Z*.028,top-s*.064*X+Z*.026,top-s*.078*X+Z*.006,top-s*.079*X-Z*.049])
        shell.surface(rows,lambda j,i:'ruby' if i==4 else 'red',False,False,s>0)
        inside.surface([[beltpoint(c,0,s),V((s*(c[1]-.079),c[0],c[3]-.049))] for c in slices], 'carbon',False,False,s<0)
        if not ws.level==2:trim.pipe([beltpoint(c,.045,s)+X*s*.002 for c in slices],.009,'ruby',ws.n(12,4,3))
        if ws.hi:
            trim.pipe([beltpoint(c,.93,s)+X*s*.003 for c in slices],.0034,'ruby',8)
            for c in (lines[3],lines[9]):
                trim.pipe([beltpoint(c,t,s)+X*s*.002 for t in levels],.0035,'ruby',8)
            trim.pipe([(s*.542,.231,1.024),(s*.549,.27,1.03),(s*.554,.34,1.042)],.012,'chrome',10)
            trim.pipe([beltpoint(c,1,s)-X*s*.034+Z*.028 for c in slices[4*N:9*N+1]],.01,'chrome')
    inside.surface([[beltpoint(c,0,-1),beltpoint(c,0,1)] for c in slices],'iron',False,False,True)
    for idx in (0,-1):
        shell.surface([[beltpoint(lines[idx],t,-1),beltpoint(lines[idx],t,1)] for t in levels],'red',False,False,idx<0)
    for group in (slices[:4*N+1],slices[9*N:]):
        count=ws.n(32,8,4)
        deck=[]
        for c in group:
            y,w,b,z=c
            deck.append([(u*(w-.045),y,z+.026+(.046 if y<0 else -.044)*(1-u*u)*min(1,max(0,(1.56-y)/.13))) for u in [2*i/count-1 for i in range(count+1)]])
        shell.surface(deck,'red',False)
        for row in [deck[0],deck[-1]]:
            shell.surface([row,[(x,y+(.004 if y>1 else 0),z-.083) for x,y,z in row]],'red',False,False,row==deck[-1])
    # Rear relief, inset grille, bumper, and independent brake lenses.
    rear=ws.part('04_tail_valance')
    lamps=ws.part('brake_lights','stop',move=True)
    rear.turn((0,1.572,.747),Y,[(-.033,.216,.247),(.012,.224,.242),(.04,.208,.226),(.043,.179,.195),(.029,.174,.19)],
             lambda j,i:'chrome' if j<3 else 'iron',ws.n(52,16,10),False,.56,X)
    rear.turn((0,1.593,.747),Y,[(0,.18,.20),(.011,.18,.2)],'recess',ws.n(44,12,8),True,.56,X)
    for j in range(-2,3):
        rear.line((-.17+.01*abs(j),1.613,.75+.070*j),(.17-.01*abs(j),1.613,.75+.070*j),.014,'steel',ws.n(10,5,4))
    rear.pipe([(-.64,1.544,.435),(-.605,1.622,.431),(-.53,1.651,.427),(0,1.663,.421),(.53,1.651,.427),(.605,1.622,.431),(.64,1.544,.435)],.066,'chrome',ws.n(24,9,6),True)
    for s in signs:
        c=V((s*.381,1.535,.846))
        rear.turn(c,Y,[(-.053,.146),(.029,.143),(.061,.124),(.067,.103),(.052,.094)],'chrome',ws.n(48,14,9),False)
        lamps.turn(c,Y,[(.044,.1),(.069,.098),(.086,.076),(.096,.04)],'red',ws.n(48,12,8))
        if ws.hi:
            for r in (.042,.071,.091):lamps.turn(c,Y,[(.089-r*r,.99*r),(.094-r*r,r)],'red',56,False)
        c=V((s*.365,1.73,.27))
        rear.turn(c,Y,[(-.38,.076),(-.13,.081),(-.095,.108),(-.02,.119),(0,.114),(.004,.092),(-.015,.085),(-.118,.081)],
            lambda j,i:'iron' if j==0 else 'chrome' if j<5 else 'recess',ws.n(40,12,8),True,.73,X)
        if ws.hi:
            rear.turn(c,Y,[(-.055,.12),(-.038,.12)],'steel',32,False,.73,X)
            rear.line((s*.245,1.545,.421),(s*.245,1.731,.421),.026,'steel')
    return shell

def cockpit(ws):
    frame=ws.part('05_roll_hoops')
    glass=ws.part('windscreen','windscreen',move=True)
    trim=ws.part('06_saddle')
    seat=ws.part('07_oxblood_leather')
    dash=ws.part('08_instruments')
    arch=[(-.423,.72,1.11),(-.422,.735,1.49),(-.403,.729,1.584),(-.343,.722,1.642),(-.258,.719,1.665),
          (0,.719,1.668),(.258,.719,1.665),(.343,.722,1.642),(.403,.729,1.584),(.422,.735,1.49),(.423,.72,1.11)]
    frame.pipe(arch,.042,'chrome',ws.n(20,8,6),True)
    for s in signs:
        frame.turn((s*.423,.72,1.14),Z,[(-.046,.069),(.043,.063),(.052,.049)],'steel',ws.n(28,8,5))
    hoop=[(-.448,-.451,1.16),(-.433,-.408,1.384),(-.394,-.407,1.46),(-.324,-.412,1.497),(-.19,-.433,1.507),
          (0,-.444,1.511),(.19,-.433,1.507),(.324,-.412,1.497),(.394,-.407,1.46),(.433,-.408,1.384),(.448,-.451,1.16)]
    frame.pipe(hoop,.028,'chrome',ws.n(18,7,5),True)
    edge=path(hoop,3) if ws.hi else list(map(V,hoop))
    glass.surface([[(p.x,-.496+.037*abs(p.x),1.156) for p in edge],edge],'chrome',False)
    dash.block((0,-.511,1.092),(.87,.122,.173),.048,'carbon')
    seat.block((0,.153,.793),(.702,.486,.148),.067,'leather')
    seat.block((0,.44,.944),(.668,.134,.218),.057,'leather')
    seat.block((0,.569,1.003),(.741,.128,.24),.056,'leather')
    for j in range(-5,6):
        if ws.hi or (ws.near and j%2==0):
            seat.line((j*.063,.502,.963),(j*.063,.502,1.098),.009,'welt',ws.n(9,4,3))
    for s in signs:
        # A split backrest leaves a central passage for the articulated tail.
        seat.block((s*.293,.448,1.083),(.17,.141,.224),.065,'leather')
        seat.block((s*.35,.145,.932),(.097,.423,.204),.043,'leather')
        if ws.hi:
            trim.pipe([(s*.354,-.039,1.006),(s*.354,.01,1.03),(s*.354,.26,1.03),(s*.332,.353,1.073),
                   (s*.319,.372,1.192),(s*.299,.398,1.22),(s*.264,.408,1.22)],.007,'welt',10,True)
            for i in range(3):
                seat.block((s*(.24+.045*i),.371,1.09),(.046,.035,.152),.015,'leather')
        trim.block((s*.197,-.744,.622+(.025 if s>0 else .008)),(.174,.167,.026),.012,'iron',Matrix.Rotation(-.34,3,'X'))
        if ws.hi:
            for i in range(4):trim.line((s*.197-.066,-.803+i*.036,.656-i*.0127+(.025 if s>0 else .008)),(s*.197+.066,-.803+i*.036,.656-i*.0127+(.025 if s>0 else .008)),.004,'edge')
    if ws.hi:
        for i in range(-4,5):
            seat.block((i*.066,.15,.851),(.068,.391,.035),.019,'leather')
    for i in (-1,0,1):
        origin=V((.176*i,-.44,1.116))
        dash.turn(origin,Y,[(-.036,.069),(.006,.069),(.01,.06),(.003,.058)],'chrome',ws.n(32,9,6),False)
        dash.turn(origin,Y,[(-.012,.059),(.008,.059)],'black',ws.n(32,9,6))
        if ws.hi:
            for j in range(11):
                a=(j-5)*.44
                d=X*sin(a)+Z*cos(a)
                dash.line(origin+Y*.011+d*.05,origin+Y*.011+d*.044,.0018,'lip',6)
            dash.line(origin+Y*.012,origin+Y*.012+.043*Z+X*i*.017,.003,'red')
    hub=V((0,-.319,1.195));axis=V((0,3,-1)).normalized()
    up=V((0,1,3)).normalized()
    frame.line(hub-axis*.18,hub,.026,'iron')
    rim=ws.part('steering',pivot=hub,move=True)
    count=ws.n(72,18,12)
    rim.pipe([hub+(.215*X*cos(t)+up*.202*sin(t))*(1-.196*max(0,-sin(t))**1.4) for t in (tau*j/count for j in range(count+1))],.026,'black',ws.n(16,6,4),False,False,axis)
    for a in (0,pi,pi*1.5):rim.line(hub,hub+(.161 if sin(a)<-.5 else .206)*(X*cos(a)+up*sin(a)),.016,'steel',ws.n(12,5,3))
    rim.turn(hub,axis,[(-.025,.05),(.027,.051),(.039,.035)],'chrome',ws.n(32,8,5))
    rim.turn(hub,axis,[(.039,.028),(.044,.027)],'ruby',ws.n(24,7,5))
