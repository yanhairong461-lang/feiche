from atelier import *
mobile=False

def bones_arm(s):
    if s<0:
        return V((-.249,-.002,1.318)),V((-.454,-.061,1.137)),V((-.335,-.13,.995)),V((-.265,-.146,.983))
    return V((.249,-.002,1.318)),V((.508,-.045,1.337)),V((.541,-.141,1.596)),V((.503,-.185,1.682))

def bones_leg(s):
    return (V((s*.117,.018,.918)),V((s*(.167 if s>0 else .265),-.044,.525)),
            V((s*(.207 if s>0 else .392),.062 if s>0 else -.075,.154)))

def tailoring():
    core=Part('20 • Underlayer','spine',.16)
    jacket=Part('21 • Racing jacket','chest',1.7)
    collar=Part('22 • Stand collar and binding','chest',.47)
    trim=Part('23 • Zipper and topstitch','chest',.23,1)
    patches=Part('24 • Race insignia','chest',.45)
    def torso(p):
        return blend('pelvis','spine',(p.z-.91)/.18) if p.z<1.09 else blend('spine','chest',(p.z-1.09)/.21)
    def weights(j,i,p):return torso(p)
    # Tailored waist, rib cage and shoulder seam. Split fronts roll back along neckline.
    data=[(.978,.18,.127), (1.034,.165,.113),(1.152,.182,.135),(1.25,.214,.153),
          (1.326,.239,.138),(1.373,.209,.118),(1.414,.106,.093)]
    core.cross([(0,0,z,x,y) for z,x,y in data],'jacket',24,.94,weights)
    cuts=[(.984,.199,.138,.14),(1.003,.201,.139,.14),(1.045,.194,.137,.14),
          (1.093,.193,.139,.148),(1.169,.207,.151,.154),(1.204,.219,.159,.163),
          (1.225,.232,.166,.172),(1.289,.251,.163,.21),(1.327,.26,.155,.245),
          (1.356,.24,.15,.335),(1.387,.193,.142,.452),(1.408,.135,.119,.59)]
    for s in both:
        rows=[]
        for j,(z,w,d,opening) in enumerate(cuts):
            row=[]
            for i in range(13):
                t=i/12
                a=opening+(pi-opening)*t + (.127*(j-2)/3 if j in (3,4,5) and i==2 else 0)
                cloth=(.004*cos(9*a+16*z)+.009*sin(6*a-39*z)*math.exp(-((z-1.09)/.11)**2))*sin(pi*t)
                row.append(V((s*(w+cloth)*sin(a),-(d+cloth)*cos(a),
                              z+(.012 if j<6 else .008)*sin(a*2.5)+.016*t)))
            rows.append(row)
        def panels(j,i):
            if j<2:return 'ink'
            if j>=8:return 'ink'
            if j==7:return 'jacket'
            if j>=5:return 'jacket'
            if i<2:return 'chalk'
            if i>8 and j>=4:return 'jacket'
            return 'ink'
        jacket.surface(rows,panels,False,False,weights,s<0)

        # Downturned lapels and inset metal zipper teeth.
        lip=[r[0] for r in rows]
        collar.stroke(lip,[.007]*7+[.009,.011,.013,.015,.015],'chalk',8,weights=weights)
        trim.seam([v-Y*.006+X*s*.007 for v in lip],.0039,'metal',6,weights)
        for j in range(24):
            a=(j+.14)*.367;k=int(a)
            p=lip[k].lerp(lip[k+1],a-k)
            trim.stroke([p-Y*.009,p-Y*.011-X*(.007*s),p-Y*.012-X*(.01*s)],[.0025,.003,.0025],'metal',5,weights=weights)
        if s<0:
            anchor=lip[8]-Y*.014
            trim.lens(anchor,X*.012,Y*.007,Z*.015,'metal',10,5,weights,power=.51)
            trim.stroke([anchor-X*.005,anchor-X*.007-Z*.033,anchor+X*.009-Z*.033,anchor+X*.007],.003,'metal',6,weights=weights)
        trim.seam([r[2]-Y*.003 for r in rows[2:6]],.0032,'thread',6,weights)
        trim.seam([r[0] for r in rows[:2]],.003,'ink')
        # Black padded collar swept upward behind the neck.
        seam=[]
        for i in range(15):
            a=.25+(pi-.25)*i/14
            seam.append((s*.15*sin(a),-.126*cos(a),1.4-.052*cos(a)+.011*sin(a)))
        collar.stroke(seam,[(.015,.016)]+[(.033,.029)]*13+[(.033,.029)],'ink',12,Z)
        collar.seam([V(p)+Z*.027 for p in seam],.0035,'band')
        # Flame patch seated on the red front panel.
        cx=s*.125
        def logo(x,z):
            px=cx+x*s
            return V((px,-.176*max(.1,1-(px/.254)**2)**.5-.004,1.272+z))
        if s<0:
            for x,z in [(-.014,.031),(.004,.04),(.02,.013)]:
                patches.stroke([logo(x-.012,-.017),logo(x,-.012),logo(x+.005,.002),logo(x-.008,z)],
                               [.002,(.009,.004),(.008,.003),.0008],'flame',8,X)
            patches.stroke([logo(-.025,-.009),logo(-.007,-.023),logo(.022,-.019),logo(.029,.002)],
                           [.002,.008,.007,.001],'flame',7)
        else:
            for i in (-1,1):
                patches.stroke([logo(.024*i,.013),logo(.003*i,-.019),logo(-.012*i,.013)],[.003,.009,.004],'chalk',6)
    # Belt and tongue buckle.
    belt=Part('25 • Belt, keeper and buckle','pelvis',.31)
    belt.cross([(0,0,z,w,d) for z,w,d in [(.939,.18,.124),(.943,.198,.139),(.994,.201,.144),(1.003,.189,.133),(1.017,.177,.127)]],'band',24,.89)
    for s in both:
        belt.stroke([(s*.113,-.108,.943),(s*.113,-.119,.956),(s*.113,-.118,.997),(s*.113,-.106,1.001)],[(.017,.006)]*4,'ink',8,X,power=.46)
    def buckle(hw,z,h,d,col):
        belt.cross([(0,-.14,z+f*h,hw*r,d*r) for f,r in [(-1,.89),(-.83,1),(.83,1),(1,.89)]],col,12,.26)
    buckle(.052,.974,.033,.013,'metal')
    buckle(.038,.974,.023,.0142,'ink')
    belt.seam([(-.042,-.158,.973),(-.024,-.159,.973),(-.018,-.158,.973)],.006,'metal')
    for s in both:arm(s);leg(s)
    hips=Part('31 • Trouser yoke','pelvis',.37)
    hips.cross([(0,.015,.753,.119,.076),(0,.022,.812,.183,.114),(0,.021,.891,.202,.132),
                (0,.005,.963,.179,.123),(0,.003,.985,.172,.119)],'pants',24,.87)
    for s in both:
        hips.seam([(s*.015,-.104,.956),(s*.019,-.115,.907),(s*.041,-.106,.854)],.003,'pocket')

def arm(s):
    tag=side(s)
    a,b,c,d=bones_arm(s)
    upper,fore,palm='upper'+tag,'fore'+tag,'hand'+tag
    skin=Part('26 • Deltoid to wrist'+tag,upper,.77)
    sleeve=Part('27 • Team sleeve'+tag,upper,1.7 if mobile else .42)
    hands=Part('28 • Palm and curled fingers'+tag,palm,.89)
    cuff=Part('29 • Wrist guard'+tag,fore,.28)
    axis=(b-a).normalized()
    radial=(c-b).normalized()
    mid=(axis+radial).normalized()
    path=[a-axis*.035,a,a.lerp(b,.34),a.lerp(b,.59),a.lerp(b,.83),b-mid*.032,b-mid*.016,
          b,b+mid*.016,b+mid*.032,b.lerp(c,.24),b.lerp(c,.48),b.lerp(c,.76),c,c.lerp(d,.4)]
    radii=[.044,.094,.093,.085,.082,.084,.086,.088,.089,.091,.092,.086,.064,.059,.045]
    skin.stroke(path,[(r,.93*r) for r in radii],'hide',16,Y,lambda j,i,p:blend(upper,fore,(j-3)/8))
    def along(k):return a+axis*k
    widths=[.044,.089,.111,.112,.109,.106,.103,.101,.098,.1,.099,.085]
    cuts=[-.083,-.055,-.012,.023,.042,.069,.091,.12,.131,.134,.15,.155]
    if mobile:
        rings=[0,1,3,7,9,10,11]
        sleeve.stroke([along(cuts[i]) for i in rings],[widths[i]-(.008 if s<0 and i in (3,7) else 0) for i in rings],
                     lambda j,i:'chalk' if j>=4 else ('jacket' if s<0 and j==2 else 'ink'),12,Y)
    else:
        sleeve.stroke([along(k) for k in cuts],widths,
                lambda j,i:('ink' if j<2 or j==8 else 'chalk' if j>=9 else ('jacket' if s<0 else 'ink')),24,Y)
    if s<0:
        sleeve.stroke([along(k) for k in [.027,.029,.121,.123]],[.117,.118,.111,.11] if mobile else [.113,.114,.108,.106],'checker',16 if mobile else 32,Y)
    else:
        sleeve.stroke([along(k) for k in [.06,.066,.078,.083]],[.114,.115,.114,.113],'garnet',12 if mobile else 20,Y)
    path=[c-radial*f for f in [.124,.119,.107,.093,.052,.041,.04,.01,.004]]
    cuff.stroke(path,[.073,.089,.091,.09,.085,.087,.085,.076,.064],
                lambda j,i:'ink' if j in (1,3,5,7) else 'band',16,Y)
    cuff.stroke([c-radial*.069-Y*.084,c-radial*.068-Y*.096],[(.029,.021),(.026,.019)],'metal',8,radial,power=.42)
    # Palm with a thenar bulge, four rolled knuckles and opposing thumb.
    u=V((1,0,.41)).normalized() if s>0 else V((.28,0,.96)).normalized()
    f=V((-.41,0,1)).normalized() if s>0 else V((.96,0,-.28)).normalized()
    d=c+f*.068-Y*.026
    hands.stroke([c-radial*.025,c,d-f*.018,d+f*.013,d+f*.049,d+f*.071],
                 [(.046,.044),(.063,.059),(.081,.067),(.088,.067),(.078,.053),(.051,.027)],'hide',16,u,power=.8)
    for j in range(4):
        pos=d+u*((j-1.5)*.039)+f*(.007-.007*abs(j-1.2))
        pos-=f*(.004*(j-1.4)**2)
        bend=[(.019,.032,.016),(.046,.02,.023),(.062,.009,.024),(.066,-.014,.025),
              (.06,-.032,.023),(.056,-.042,.021),(.043,-.055,.023),(.026,-.061,.022),
              (.014,-.056,.019),(.008,-.037,.016),(.007,-.032,.009)]
        hands.stroke([pos+f*a+Y*b+u*(1.5-j)*max(0,-b)*.048 for a,b,r in bend],
                     [(r*.97,r*(1-.045*abs(j-1))) for a,b,r in bend],'cheek',10,u,power=.87)
    hands.stroke([d-u*.052-f*.041,d-u*.078-f*.006-Y*.044,d-u*.062+f*.026-Y*.076,
                  d-u*.03+f*.032-Y*.087,d-u*.016+f*.025-Y*.072],[.023,.035,.036,.029,.013],'hide',11,u)
    hands.seam([d-u*.013-f*.018-Y*.068,d+u*.025-f*.025-Y*.064,d+u*.061-f*.014-Y*.05],.0024,'garnet')

def leg(s):
    tag=side(s)
    a,b,c=bones_leg(s)
    thigh,shin,foot='thigh'+tag,'shin'+tag,'foot'+tag
    skin=Part('32 • Knee and calf'+tag,shin,.84)
    pants=Part('33 • Cargo shorts'+tag,thigh,.5)
    pocket=Part('34 • Gusset and pocket flap'+tag,thigh,.38)
    centers=[c,c.lerp(b,.16),c.lerp(b,.37),c.lerp(b,.58),c.lerp(b,.72),c.lerp(b,.89),c.lerp(b,.957),b,b.lerp(a,.064),b.lerp(a,.15),b.lerp(a,.44)]
    params=[(p.x,p.y+(j==3)*.018,p.z,rx,ry) for j,(p,rx,ry) in enumerate(zip(centers,
        [.059,.061,.087,.104,.093,.073,.074,.081,.081,.084,.104],[.063,.07,.093,.114,.109,.076,.081,.084,.085,.093,.102]))]
    skin.cross(params,'hide',16,weights=lambda j,i,p:blend(shin,thigh,(j-5)/4))
    def center(t):return a.lerp(b,t)
    pts=[center(t) for t in [.9,.858,.781,.54,.295,.116,-.04,-.079]]
    params=[(p.x,p.y,p.z,w,r,-.012) for p,w,r in zip(pts,[.114,.13,.127,.118,.128,.125,.104,.093],[.114,.132,.129,.138,.145,.139,.116,.108])]
    pants.cross(params,'pants',20,.78,lambda j,i,p:blend(thigh,'pelvis',(j-4)/3),
            lambda p,u,v,j:p+Z*(.011*cos(u*7+j*1.87)*sin(j*.55))+Y*(.008*cos(8*u+j*2.8)*v**2))
    pants.cross([(center(t).x,center(t).y,center(t).z,w,w+.004,-.013)
                 for t,w in [(.925,.112),(.919,.136),(.899,.138),(.813,.137),(.808,.128)]],'pocket',20,.76)
    out=V((.61*s,-.792,0))
    across=V((.792*s,.61,0))
    p=center(.542)+out*.127
    pocket.lens(p,across*.072,out*.025,Z*.083,'pants',12,6,power=.35)
    pocket.lens(p+out*.022,across*.066,out*.009,Z*.078,'pocket',12,6,power=.38)
    pocket.lens(p+Z*.06+out*.03,across*.079,out*.015,Z*.034,'pants',12,6,power=.38)
    pocket.lens(p+Z*.055+out*.046,across*.009,Z*.009,out*.005,'metal',8,5)
    pocket.seam([p+out*.034+across*t-Z*.056 for t in [-.041,0,.041]],.0016,'thread')
    shoes(s,c,foot)

def shoes(s,c,foot):
    tag=side(s)
    trainer=Part('35 • High top'+tag,foot,.47)
    rubber=Part('36 • Sole'+tag,foot,1.3)
    laces=Part('37 • Laces and tabs'+tag,foot,.41,1)
    a=s*.22
    across=V((cos(a),sin(a),0))
    rear=V((-sin(a),cos(a),0))
    origin=V((c.x,c.y,0))
    def p(x,y,z):return origin+across*x+rear*y+Z*z
    profile=[(-.287,.024),(-.277,.067),(-.235,.103),(-.172,.116),(-.112,.111),(-.069,.095),(-.015,.092),(.05,.099),(.091,.076),(.107,.034)]
    rim=[(x,y) for y,x in profile]+[(-x,y) for y,x in profile[::-1]]
    def sole(z,f):
        return [p(x*f,(y+.083)*f-.083,z+.027*max(0,(-y-.19)/.103)**2) for x,y in rim]
    rubber.surface([sole(z,f) for z,f in [(0,.902),(.003,.979),(.006,1.009),(.014,1.023),(.019,1.024),(.022,1.016),(.03,1.019),(.052,1.011),(.061,1.001),(.068,.975)]],
                   lambda j,i:'rubber' if j<4 else 'sole')
    for yy in (-.24,-.202,-.164,-.126,-.088,-.05,-.012,.026,.064):
        rubber.stroke([p(x,yy-.009*(1-abs(x)/.067),.0045) for x in (-.064,0,.064)],(.004,.0035),'rubber',5,rear)
    path=[];rows=[]
    for y,w,h in [(.096,.044,.156),(.086,.085,.184),(.05,.096,.206),(-.029,.095,.197),
                  (-.077,.096,.177),(-.11,.104,.145),(-.161,.114,.119),(-.213,.107,.111),(-.259,.094,.106),(-.278,.057,.086),(-.281,.03,.077)]:
        rows.append([p(w*signed(cos(t),.8),y,.045+(h-.045)*(.5+.5*signed(sin(t),.76))) for t in [tau*i/16 for i in range(16)]])
    if mobile:
        vamp=Part('35a • Toe band'+tag,foot,1.7)
        vamp.surface([r[::2] for r in rows],lambda j,i:'scarlet' if 5<=j<=7 or j<2 else 'ink')
    else:
        trainer.surface(rows,lambda j,i:'scarlet' if 5<=j<=7 or j<2 else 'ink')
    def collar(z,w,d,y=0):
        return [p(w*cos(t),d*sin(t)+y,z+.014*sin(t)) for t in [tau*i/16 for i in range(16)]]
    trainer.surface([collar(z,w,d) for z,w,d in [(.107,.08,.1),(.188,.092,.106),(.23,.101,.1),(.243,.095,.107),(.247,.077,.086),(.228,.073,.073)]],'ink')
    trainer.surface([collar(z,w,d,-.038) for z,w,d in [(.145,.055,.077),(.21,.065,.086),(.261,.058,.083),(.27,.046,.068)]],'chalk')
    for j,(y,z) in enumerate([(-.178,.119),(-.143,.136),(-.112,.16),(-.096,.187)]):
        laces.stroke([p(-.073,y,z-.028),p(-.044,y+.007*(-1)**j,z+.008),p(0,y,z+.016),p(.037,y-.007*(-1)**j,z+.011),p(.072,y,z-.026)],
                     [(.009,.005),(.01,.006),(.01,.006),(.01,.006),(.009,.005)],'chalk',7,rear)
        for sign in both:
            laces.lens(p(sign*.068,y,z-.012),across*.013,rear*.012,Z*.007,'metal',8,4)
    for sign in both:
        trainer.stroke([p(sign*x,y,z) for x,y,z in [(.099,-.177,.084),(.089,-.11,.113),(.082,-.081,.173),(.067,-.064,.211)]],
                       [.012,.022,.022,.009],'scarlet',8)
        trainer.stroke([p(sign*x,y,z) for x,y,z in [(.101,-.2,.079),(.096,-.124,.087),(.094,.003,.107),(.079,.063,.148)]],
                       [.003,(.013,.004),(.015,.006),.003],'chalk',8,Z)
    trainer.stroke([p(-.083,-.065,.185),p(-.067,-.117,.2),p(0,-.131,.204),p(.067,-.117,.2),p(.083,-.065,.185)],
                   [(.018,.008)]*5,'scarlet',8,Z)
