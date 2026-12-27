from loft import *

def nose(ws):
    grille=ws.part('09_radiator')
    lamps=ws.part('headlamps','beam',move=True)
    bar=ws.part('10_headlamp_buckets')
    # Narrow chin, barrel shoulders and a recessed matrix behind the bright vertical blades.
    c=V((0,-1.645,.744));count=ws.n(80,24,16)
    profiles=[(.192,.89),(.12,1),(.04,1.027),(-.022,1),(-.052,.963),(-.055,.862),(-.032,.836),(.004,.834)]
    rows=[]
    for y,r in profiles:
        row=[]
        for i in range(count):
            t=tau*i/count;h=sp(sin(t),.58);w=sp(cos(t),.58)
            row.append(c+V((w*r*(.277+.035*h),y+.024*w*w,h*.48*r)))
        rows.append(row)
    grille.surface(rows,lambda j,i:'iron' if j==0 else 'chrome' if j<6 else 'recess',True,False,True)
    grille.surface([rows[-1],[c+V((0,.028,0))+(p-c)*.025 for p in rows[-1]]],'recess',True,True,True)
    for j in range(-5,6):
        x=j*.04;f=abs(j/5)
        a=c+V((x*.865,-.017+.02*f*f,-.388+.074*f**6))
        b=c+V((x*1.14,-.018+.02*f*f,.393-.049*f**6))
        grille.line(a,b,.0104,'chrome',ws.n(12,5,3))
        if ws.hi:grille.line(a+Y*.023,b+Y*.023,.016,'iron',7)
    grille.turn((0,-1.57,1.226),Z,[(0,.071),(.017,.078),(.027,.058)],'chrome',ws.n(40,9,6))
    grille.turn((0,-1.57,1.253),Z,[(0,.046),(.013,.039)],'red',ws.n(36,8,5))
    for s in signs:
        center=V((s*.439,-1.553,.86))
        bar.line(center+Y*.088,center+Y*.13-Z*.23,.029,'steel')
        bar.line((s*.214,-1.43,.738),(s*.465,-1.423,.746),.03,'chrome')
        bar.turn(center,-Y,[(-.181,.044),(-.146,.106),(-.08,.145),(-.018,.152),(.017,.15),(.037,.133),(.041,.112),(.026,.104)],
                 lambda j,i:'iron' if j==0 else 'chrome' if j>=3 else 'red',ws.n(56,14,9),False)
        lamps.turn(center,-Y,[(.028,.111),(.048,.106),(.069,.074),(.078,.035)],
                   'gold',ws.n(48,14,8))
        if ws.hi:
            for i in range(-4,5):
                k=sqrt(.106**2-(i*.021)**2)
                lamps.pipe([center+V((i*.021,-.047-.032*cos(a)*k/.106,k*sin(a))) for a in [j*pi/16 for j in range(-8,9)]],.0025,'gold',6)
            for r in (.067,.088):bar.turn(center,-Y,[(.066,r),(.069,r+.002)],'gold',36,False)
def supercharger(ws):
    block=ws.part('11_crankcase')
    bank=ws.part('12_polished_heads')
    blower=ws.part('13_roots_blower')
    pipe=ws.part('14_zoomies')
    block.block((0,-1.175,.644),(.544,.485,.706),.068,'iron')
    block.block((0,-.815,.46),(.731,.384,.168),.073,'black')
    block.block((0,-1.115,.967),(.624,.611,.15),.048,'steel')
    blower.block((0,-1.111,1.135),(.46,.636,.229),.061,'iron')
    blower.block((0,-1.117,1.238),(.48,.661,.052),.014,'chrome')
    for s in signs:
        basis=Matrix.Rotation(s*.58,3,'Y')
        bank.block((s*.293,-1.166,.814),(.228,.469,.343),.062,'black',basis)
        c=V((s*.318,-1.114,1.007))
        bank.turn(c,Y,[(-.361,.099,.078),(-.329,.141,.113),(-.301,.149,.123),(.288,.149,.123),(.345,.135,.109),(.368,.076,.054)],
                  'chrome',ws.n(32,10,6),True,.59,basis@X)
        bank.line((s*.27,-1.44,.785),(s*.479,-1.423,.705),.052,'steel')
        for k in range(3 if ws.level<2 else 1):
            bank.line(c+V((s*(.098+k*.018),-.285,.081-.028*k)),c+V((s*(.098+k*.018),.28,.081-.028*k)),.012,'iron',ws.n(10,4,3))
        if ws.level<2:
            for j in range(5):
                y=-1.38+.134*j
                blower.block((s*.229,y,1.139),(.034,.053,.182),.012,'steel') if ws.hi else blower.line((s*.223,y,1.056),(s*.223,y,1.225),.014,'steel',4)
        # Four independent pipes on each cylinder bank, splayed and slash cut.
        for j in range(4):
            y=-.98+.171*j
            pipe.line((s*.406,y,.647),(s*.466,y,.672),.074,'iron',ws.n(20,7,4))
            pts=[(s*.448,y,.681),(s*.527,y+.096,.686),(s*.591,y+.216,.627),
                 (s*.68,y+.343,.483),(s*.792,y+.476,.313),(s*.903,y+.575,.232),
                 (s*1.029,y+.54,.209)]
            pts=list(map(V,pts))
            p=pts[-1];t=(p-pts[-2]).normalized()
            pipe.pipe(pts,.067,'chrome',ws.n(28,8,5),True,False,Z)
            pipe.turn(p,t,[(-.031,.067),(-.009,.071),(.002,.069),(.004,.057),(-.006,.052),(-.059,.049)],
                 lambda j,i:'recess' if j>2 else 'chrome',ws.n(28,8,5),False,1,Z)
            pipe.turn(p,t,[(-.102,.059),(-.055,.055)],'recess',ws.n(20,7,4))
            if ws.hi:
                bank.turn((s*.465,y,.681),X*s,[(-.025,.088),(0,.088),(.013,.079)],'steel',22)
                for z in (.853,1.035):
                    bank.turn((s*.442,y-.376,z),X*s,[(-.018,.021),(.009,.021),(.012,.018)],'steel',6)
                bank.pipe([(s*.385,y-.327,1.053),(s*.361,y-.362,1.125),(s*.217,y-.35,1.155)],.011,'copper',9,True)
                blower.turn((s*.186,y-.377,1.258),Z,[(0,.013),(.015,.013)],'iron',6)
        if ws.hi:
            for j in range(8):
                block.line((s*.242,-1.354+j*.055,.405),(s*.242,-1.354+j*.055,.786),.011,'steel')
            bank.pipe([(s*.279,-1.365,1.082),(s*.316,-1.288,1.141),(s*.321,-1.014,1.139),(s*.288,-.798,1.08)],.014,'copper',10,True)
    for i,z in enumerate((.968,1.154)):
        blower.turn((0,-1.435,z),-Y,[(0,.104),(.035,.11),(.048,.096),(.053,.064)],'steel',ws.n(32,10,6))
        if ws.hi:blower.turn((0,-1.489,z),-Y,[(0,.029),(.015,.027)],'chrome',8)
    # Elliptical scoop with three deeply recessed red anodised velocity stacks.
    scoop=ws.part('15_triple_scoop')
    center=V((0,-1.466,1.389))
    scoop.turn(center,Y,[(-.052,.312,.084),(-.074,.339,.112),(-.072,.369,.136),(-.04,.382,.144),
                        (.054,.382,.144),(.297,.367,.14),(.422,.302,.109),(.484,.211,.062),(.499,.126,.04)],
              lambda j,i:'iron' if j==0 else 'chrome',ws.n(56,18,12),True,.66,X)
    scoop.turn(center,-Y,[(.07,.341,.112),(.079,.343,.114)],'recess',ws.n(44,16,10),True,.66,X)
    for j in (-1,0,1):
        c=center+X*j*.218
        scoop.turn(c,-Y,[(.075,.104),(.095,.105),(.111,.095),(.114,.079),(.101,.072),(.078,.059)],
               lambda k,i:'chrome' if k<2 else 'bore' if k<4 else 'recess',ws.n(48,11,8),False)
        if ws.hi:
            scoop.turn(c,-Y,[(.084,.053),(.086,.05)],'bore',32)
            scoop.line(c-Y*.091-X*.063,c-Y*.091+X*.063,.005,'iron',8)
            scoop.turn(c,-Y,[(.089,.009),(.098,.009)],'gold',8)
