"""V2.1 short roadster. Measured from the pilot silhouette, not a split of its fused wheels."""
from form import *
from inspect_models import base
def build(level):
    finish.TEX=base/'enamel'
    finish.TEX.mkdir(exist_ok=True)
    finish.atlas()
    loft.uv=finish.uv
    mats=finish.materials()
    for k,m in mats.items():m.name='pilot_'+k
    w=loft.Workshop(level,mats)
    n=w.n
    p=part(w,'coachwork')
    light=part(w,'running_lights',mat='beam')
    stop=part(w,'brake_lights',mat='stop')
    red='red'
    def edge(points,r=.024,key='chrome',sides=7):
        p.pipe(points,r,key,n(16,sides,5),True)
    # Full roll around hand-drawn nose and raised rear deck.
    for d in signs:
        profile=[(.525,.604,1.074),(.634,.618,1.082),(.845,.623,1.067),(1.068,.624,1.025),(1.239,.621,.945),(1.344,.60,.829),(1.401,.55,.701),(1.416,.502,.598),(1.419,.435,.556)]
        if d>0:profile=[(.54,.593,1.184),(.645,.606,1.221),(.829,.623,1.199),(1.046,.623,1.137),(1.219,.606,1.031),(1.328,.599,.908),(1.384,.581,.792),(1.412,.523,.676),(1.415,.444,.604)]
        rows=[]
        if not level:profile=loft.path(profile,5)
        for y,r,z in profile:
            rows.append([(r*sp(cos(t),.63),d*y,.348+(z-.348)*(.5+.5*sp(sin(t),.63))) for t in [tau*j/n(72,24,16) for j in range(n(72,24,16))]])
        p.surface(rows,red,True,True,d>0)
        # Arched chrome border meets the slatted recess, inset black return.
        axis=Y*d
        a,h,z,y=(.459,.129,.544,1.432) if d<0 else (.28,.261,.713,1.429)
        centre=V((0,d*y,z))
        p.turn(centre,axis,[(-.067,a,h),(.008,a,h),(.027,a-.018,h-.017),(.028,a-.041,h-.034),(.018,a-.055,h-.046)],lambda j,i:'chrome' if j<3 else 'black',n(72,32,18),True,.67,X)
        for i in range(2 if d<0 else 6):
            t=(i-.5)*.062 if d<0 else (i-2.5)*.066
            q=a-.045-.043*(t/h)**4
            p.line((-q,d*(y+.026),z+t),(q,d*(y+.026),z+t),.013,'steel',n(12,6,4))
        edge([(x,d*(1.476-.109*abs(x)**3),.413+.014*x*x) for x in [-.814,-.792,-.67,-.38,0,.38,.67,.792,.814]],.079,'chrome',10)
        for s in signs:
            edge([(s*.411,d*(y+.002),z-.039) for y,r,z in profile[:(-1 if d<0 else -2)]],.009,'ruby',5)
    p.block((0,.015,.466),(1.1,2.464,.232),.079,'iron')
    # Cockpit side skins. Reverse winding only on the starboard side.
    for s in signs:
        rows=[]
        m=n(50,12,8)
        for j in range(m+1):
            t=j/m;y=-.559+1.133*t
            top=.974+.102*(1-t)**5+.181*t**5
            rows.append([(s*x,y,z) for x,z in [(.496,top-.069),(.519,top-.006),(.575,top+.004-.035*t**5),(.704,top-.017-.127*t**5),(.782,top-.077-.164*t**5),(.809,.79),(.816,.61),(.795,.472),(.727,.369),(.534,.373),(.496,.466)]])
        p.surface(rows,lambda j,i:'leather' if i in (0,9) else red,True,True,s<0)
        # Baked gold flame panel follows the door skin instead of floating strips.
        panel=[]
        for j in range(m+1):
            y=-.404+j*.808/m
            panel.append([(s*(x+.006),y,z) for x,z in [(.800,.494),(.816,.61),(.809,.79),(.782,.902)]])
        p.surface(panel,'flames',False,False,s>0,lambda j,i:(j/m,i/3))
        edge([(s*.774,-.473,.405),(s*.791,-.364,.405),(s*.791,.375,.405),(s*.774,.474,.412)],.064)
        edge([(s*x,y,z) for x,y,z in [(.09,-.544,1.069),(.327,-.544,1.067),(.457,-.527,1.052),(.518,-.462,1.028),(.541,-.322,.989),(.548,-.088,.979),(.54,.144,.991),(.525,.332,1.025),(.491,.454,1.109),(.454,.514,1.188),(.364,.571,1.219),(0,.571,1.229)]],.032)
        edge([(s*.48,-.571,1.026),(s*.574,-.562,1.184)],.027)
        oval(p,(s*.596,-.56,1.209),(.103,.077,.098),'chrome',12,7)
        for d,y in [(-1,-.875),(1,.88)]:
            # Circular inner clearance and pear-shaped shoulders.
            rows=[]
            for j in range(n(54,19,13)+1):
                t=-.045+(pi+.09)*j/n(54,19,13)
                u=cos(t);v=sin(t)
                rows.append([(s*x,y+u*r,.402+v*(r+rise)) for x,r,rise in [(.474,.466,.006),(.475,.554,.071),(.56,.578,.095),(.705,.583,.096),(.838,.57,.076),(.93,.549,.057),(.983,.504,.037),(.994,.461,.013),(.965,.445,0),(.564,.445,0)]])
            p.surface(rows,lambda a,b:'iron' if b==8 else red,True,True,s>0)
            c=V((s*.653,d*1.315,.751))
            p.turn(c,d*Y,[(-.206,.245),(-.094,.251),(.03,.228),(.103,.19),(.119,.17)],red,n(44,20,14))
            p.turn(c,d*Y,[(.112,.164),(.141,.17),(.16,.155),(.157,.133),(.15,.128)],'chrome',n(48,22,14),False)
            (light if d<0 else stop).turn(c,d*Y,[(.143,.136),(.163,.13),(.177,.104),(.184,.061),(.186,.012)],'gold',n(48,20,12))
            axle=V((s*.839,y,.402))
            p.line((0,y,.402),axle,.075,'iron',7)
            wheel=part(w,'wheel_'+('front' if d<0 else 'back')+('_l' if s>0 else '_r'),axle)
            count=n(72,24,16)
            wheel.turn(axle,X,[(-.168,.223),(-.17,.304),(-.155,.362),(-.124,.395),(-.079,.402),(.079,.402),(.124,.395),(.156,.362),(.17,.304),(.168,.225)],lambda j,i:'tread' if 2<=j<=6 else 'rubber',count,guide=Z)
            wheel.turn(axle,X,[(.148,.238),(.174,.243),(.179,.226),(.167,.204),(.151,.181),(.148,.119),(.163,.104),(.189,.098),(.21,.072),(.221,.022)],lambda j,i:'steel' if 3<=j<=5 else 'chrome',count)
            wheel.turn(axle,X,[(-.169,.231),(-.148,.218)],'iron',n(36,14,10))
        nozzle=V((s*.327,1.522,.304))
        p.turn(nozzle,Y,[(-.338,.084),(-.043,.111),(0,.114),(.009,.097),(-.002,.084),(-.125,.08)],lambda j,i:'chrome' if j<4 else 'black',n(40,20,12),False)
        disk(p,nozzle-Y*.121,Y,.081,.009,'black',12)
    edge([(-.1,-.544,1.069),(.1,-.544,1.069)],.032)
    p.block((0,.099,.782),(.825,.494,.12),.054,'leather')
    p.block((0,.403,1.005),(.75,.148,.445),.071,'leather',Matrix.Rotation(-.115,3,'X'))
    edge([(-.29,.354,1.09),(-.267,.367,1.169),(-.184,.364,1.203),(.184,.364,1.203),(.267,.367,1.169),(.29,.354,1.09)],.009,'welt',5)
    hub=V((0,-.373,1.245))
    steer=part(w,'steering',hub)
    ring(steer,hub,Y,.223,.032,'black',28)
    for angle in (0,pi,1.5*pi):
        steer.line(hub,hub+V((.224*cos(angle),0,.224*sin(angle))),.022,'steel',6)
    disk(steer,hub,Y,.077,.082,'iron')
    disk(steer,hub+Y*.052,Y,.048,.024,'chrome')
    p.line(hub,hub-Y*.28-Z*.219,.036,'black')
    return w.finish()
