from form import *
def detail(w,b):
    i,k,h=w.i,w.col,w.rad
    light=part(w,'running_lights',mat='beam')
    stop=part(w,'brake_lights',mat='stop')
    def port(x,y,z,a,d,key,rad=.045):
        b.block((x,y,z),(a,.087,d),rad,key)
    def vent(y,z,a,d):
        port(0,y,z,a,d,'chrome' if not i else 'gun')
        direction=1 if y>0 else -1
        port(0,y+.024*direction,z,a-.073,d-.059,'black')
        for n in range(int(d/.079)-1):
            b.line((-.41*a,y+.077*direction,z-d*.5+.088+n*.079),(.41*a,y+.077*direction,z-d*.5+.088+n*.079),.014,'metal',6)
    if i==0:
        vent(-1.423,.506,.892,.234)
        vent(1.391,.691,.681,.542)
        for d in signs:
            tube(b,[(x,d*(1.488-.1*x*x),.393) for x in [-.822,-.717,0,.717,.822]],.067,'chrome',10)
    if i==1:
        vent(-1.462,.447,.793,.159)
        port(0,1.399,.713,1.493,.295,'navy')
        stop.block((0,1.46,.725),(.837,.046,.088),.021,'cyan')
        port(0,1.359,.436,1.25,.18,'black')
        for d in signs:b.block((d*.163,1.402,.394),(.045,.139,.223),.013,'edge')
    if i in (2,4):
        vent(-1.391 if i==2 else -1.511,.918,.68 if i==2 else .79,.296)
        for d in signs:
            y=(-1.441 if i==2 else -1.526) if d<0 else (1.207 if i==2 else 1.494)
            port(0,y,.573,1.711,.184,'edge' if i==2 else 'metal')
        if i==2:
            tube(b,[(-.488,-1.48,.441),(-.447,-1.51,.709),(-.349,-1.512,.74),(.349,-1.512,.74),(.447,-1.51,.709),(.488,-1.48,.441)],.052,'black')
            disk(b,(0,1.441,1.109),Y,.227,.061,'gun')
            disk(b,(0,1.48,1.109),Y,.101,.055,'black')
            for j in range(18):
                t=tau*j/18
                b.block((.369*cos(t),1.28,1.109+.369*sin(t)),(.072,.258,.107),.019,'rubber',Matrix.Rotation(-t,3,'Y'))
        else:
            b.block((0,1.006,1.266),(1.28,.761,.075),.024,'black')
            for d in signs:b.block((0,1.006+d*.377,1.314),(1.485,.088,.149),.026,k)
            port(0,1.454,1.031,.293,.084,'black')
    if i==3:
        for x,y in [(1.118,1.425),(.726,.785)]:
            tube(b,[(x*cos(t),y*sin(t),.85 if x>1 else 1.057) for t in [tau*j/40 for j in range(41)]],.019,'lavender',5)
        for j in range(10):
            t=tau*j/10
            ring(b,(.901*cos(t),1.081*sin(t),.979),V((.42*cos(t),.36*sin(t),1)),.075,.015,'lavender',12)
        stop.block((0,1.426,.813),(.641,.07,.063),.026,'pink')
    if i==5:
        port(0,1.361,.57,1.361,.379,'navy')
        port(0,1.423,.446,1.17,.177,'black')
        light.block((0,1.422,.654),(.352,.045,.046),.018,'cyan')
        for x in [-.411,-.165,.165,.411]:b.block((x,1.458,.401),(.04,.137,.196),.013,'metal')
        port(0,-1.452,.395,1.187,.142,'black')
    for s in signs:
        c=V((s*.636,-1.33,.756))
        if i==0:
            for d in signs:
                o=V((s*.653,d*(1.334 if d<0 else 1.317),.751))
                oval(b,o,(.21,.144,.221),'scarlet')
                disk(b,o+Y*d*.119,Y,.162,.074,'chrome')
                disk(light if d<0 else stop,o+Y*d*.154,Y,.129,.054,'yellow',18)
            tube(b,[(s*.461,-.537,1.032),(s*.58,-.533,1.164)],.023,'chrome')
            oval(b,(s*.582,-.534,1.171),(.092,.061,.086),'chrome')
            tube(b,[(s*.48,y,z) for y,z in [(-.572,1.067),(-.33,1.018),(0,1.004),(.321,1.072),(.56,1.167)]],.028,'chrome')
            b.line((s*.748,-.439,.432),(s*.748,.45,.432),.046,'chrome')
            for pts in [[(-.38,.752),(-.112,.688),(.142,.813),(.414,.909)],[(-.173,.692),(.12,.636),(.343,.713)],[(-.252,.706),(-.096,.812),(.149,.865)]]:
                sweep(b,[(s*.751,y,z,.06 if j==1 else .006) for j,(y,z) in enumerate(pts)],'taxi',7)
        if i in (1,5):
            for layer in [0,1]:
                pts=[(.131,-1.504,.627),(.41,-1.494,.691),(.641,-1.449,.779),(.751,-1.402,.805)]
                sweep(light if layer else b,[(x*s,y-.059*layer,z-(.098 if i==5 else 0),r*(.6 if layer else 1)) for (x,y,z),r in zip(pts,[.022,.081,.092,.014])],'cyan' if layer else 'navy',9)
            for j in range(2 if i==5 else 1):
                tube(light if i==5 else b,[(s*.751,y,z+.091*j) for y,z in [(-.418,.669),(-.304,.719),(-.114,.633),(.044,.602),(.19,.718),(.356,.844)]],.022 if i==5 else .038,'teal')
            if i==5:
                tube(b,[(s*.213,1.489,.361),(s*.467,1.466,.357),(s*.576,1.439,.561),(s*.743,1.387,.578)],.025,'metal')
                tube(stop,[(s*.267,1.428,.756),(s*.53,1.414,.781),(s*.77,1.309,.814)],.036,'coral')
            else:
                tube(light,[(s*.523,1.444,.767),(s*.693,1.406,.794),(s*.834,1.222,.824)],.039,'cyan')
                tube(b,[(s*.59,y,z) for y,z in [(-.65,1.074),(-.22,1.007),(.127,1.011),(.535,1.103)]],.043,'gun')
        if i in (2,4):
            f=-1.399 if i==2 else -1.523
            if i==2:
                disk(b,(s*.469,f-.052,.967),Y,.149,.107,'gun')
                disk(light,(s*.469,f-.106,.967),Y,.112,.04,'horn')
                disk(b,(s*.295,.592,1.781),Y,.112,.117,'black')
                disk(light,(s*.295,.53,1.781),Y,.081,.029,'yellow')
                tube(b,[(s*.62,-.328,1.143),(s*.74,-.417,1.261),(s*.853,-.426,1.287)],.027,'gun')
                b.block((s*.872,-.426,1.287),(.186,.09,.14),.036,'black')
                b.surface([[(s*.755,y,z) for y,z in pts] for pts in [[(-.344,.868),(.158,1.14),(-.069,.951)],[(.042,1.029),(-.213,.764),(.241,1.021)]]],'black',False)
                tube(b,[(s*.766,-.289,.767),(s*.766,.022,.96),(s*.766,-.07,.983),(s*.766,.216,1.126)],.036,'cream')
            else:
                port(s*.584,f,.97,.264,.205,'gun')
                light.block((s*.584,f-.052,.97),(.19,.032,.139),.016,'yellow')
                b.block((s*.697,1.014,1.315),(.094,.848,.147),.028,k)
                b.block((s*.757,.032,.958),(.043,.57,.351),.021,'leaf')
            y=1.188 if i==2 else 1.467
            port(s*.612,y,1.001,.232,.288,'gun')
            stop.block((s*.612,y+.057,1.001),(.164,.055,.221),.022,'coral')
        if i==3:
            disk(light,(s*.522,1.244,.717),Y,.079,.144,'pink')
            tube(light,[(s*.286,-1.372,.771),(s*.541,-1.221,.755),(s*.685,-1.067,.742)],.041,'pink')
        nozzle=[(.327,1.522,.304),(.526,1.451,.476),(.321,1.274,.432),(.386,1.213,.583),(.412,1.512,.437),(.361,1.467,.346)][i]
        p=V((s*nozzle[0],nozzle[1],nozzle[2]))
        b.turn(p,Y,[(-.283,.088),(-.029,.111),(0,.105),(.003,.081),(-.072,.073)],lambda j,l:'chrome' if j<3 else 'black',14,False)
        disk(b,p-Y*.065,Y,.078,.012,'black',10)
    for s in signs:
        if i==4:
            b.block((s*.686,.066,.727),(.236,.968,.13),.042,'olive')
            b.block((s*.745,.217,1.064),(.043,.121,.039),.012,'gun')
        if i==2:
            tube(b,[(s*.762,-.323,.821),(s*.762,-.281,.738),(s*.762,.184,.738),(s*.762,.316,.882)],.034,'black')
        if i==0:
            tube(b,[(s*.696,-.381,.966),(s*.711,.014,.963),(s*.694,.385,1.032)],.023,'scarlet')
    if i!=3:
        for s in signs:
            top=[1.031,1.007,1.15,0,1.203,.946][i]
            for d in signs:
                y=(w.f if d<0 else w.r)
                # Inner wheel-arch backing and a profiled jamb that joins each end of the sill.
                if i not in (1,5):
                    b.block((s*.502,y,h+.195),(.102,.884,.597),.044,'black')
                b.block((s*.547,d*.428,top-.201),(.175,.176,.392),.056,k)
            if i==0:
                tube(b,[(s*.52,-.61,top-.056),(s*.526,-.426,top+.041),(s*.531,.047,top-.007),(s*.51,.428,top+.063),(s*.47,.61,top+.077)],.044,k,8)
                tube(b,[(s*.526,-.545,top+.039),(s*.538,-.22,top+.028),(s*.537,.09,top+.029),(s*.517,.429,top+.091)],.015,'chrome' if i==0 else 'navy')
            if i in (2,4):
                for y in (w.f,w.r):
                    b.line((s*.525,y,.501),(s*.731,y,.946),.054,'gun',6)
    else:
        for s in signs:
            b.line((s*.417,-.794,.382),(s*.417,-.561,.831),.073,'gun',7)
    for name,p in w.parts.items():
        if not name.startswith('wheel_'):continue
        c=p.pivot
        edge=c+X*(w.width*.50+.033)
        if i in (0,1,3,5):
            ring(p,edge-X*.018,X,h*.543,.027,'chrome' if i in (0,5) else 'gun',24)
        if i==1:
            ring(p,edge,X,h*.39,.017,'cyan',24)
        if i==5:
            for j in range(7):
                t=tau*j/7
                b0=edge-X*.006
                p.line(b0+(Y*cos(t)+Z*sin(t))*.079,b0+(Y*cos(t+.14)+Z*sin(t+.14))*.196,.019,'metal',5)
        ring(p,edge,X,h*.505,.023,['chrome','teal','taxi','lavender','metal','chrome'][i],20)
        if i in (2,4):
            for j in range(16):
                t=tau*j/16
                p.block(c+(Y*cos(t)+Z*sin(t))*(h-.014),(w.width*.889,.028,.121),.012,'rubber',Matrix.Rotation(t,3,'X'))
        if i==4:
            for j in range(8):
                t=tau*j/8
                disk(p,edge+(Y*cos(t)+Z*sin(t))*.139,X,.023,.04,'chrome',6)
        if i==5:ring(p,edge+X*.006,X,.087,.014,'cyan',14)
