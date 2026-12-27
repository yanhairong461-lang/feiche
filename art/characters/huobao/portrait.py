from atelier import *

eyeCenter={}
def portrait():
    skull=Part('01 • Brow, cheek and muzzle','head',.66)
    # One occiput-to-snout cage. Lower contour lifts at the smile corner.
    cuts=[(.159,.023,1.689,.023,.024),(.147,.099,1.678,.107,.09),
          (.104,.165,1.674,.161,.137),(.046,.195,1.674,.18,.146),
          (-.028,.202,1.674,.186,.13),(-.089,.189,1.671,.171,.104),
          (-.136,.165,1.66,.15,.061),(-.17,.133,1.654,.096,.039),
          (-.195,.122,1.65,.058,.035),(-.235,.123,1.648,.062,.04),
          (-.274,.112,1.647,.065,.041),(-.304,.089,1.643,.05,.035),
          (-.315,.045,1.641,.027,.021),(-.317,.012,1.637,.012,.008)]
    rows=[]
    for j,(y,rx,z,hi,lo) in enumerate(cuts):
        row=[]
        for i in range(28):
            a=tau*i/28
            u=cos(a);v=sin(a)
            # Snout broadens toward the lip; recesses under eyes and nostrils.
            x=rx*signed(u,.87 if j<8 else .77)
            h=z+(hi if v>=0 else lo)*signed(v,.94 if j<7 else .7)
            if 4<=j<=7:
                x*=1+.085*max(-v,0)
                h-=.011*math.exp(-((abs(x)-.10)/.058)**2-((h-1.702)/.046)**2)
            if 7<=j<=11:
                h+=.012*abs(u)**2
            row.append((x,y,h))
        rows.append(row)
    skull.surface(rows,lambda j,i:'cream' if j in (4,5,6) and 16<=i<=25 else ('cheek' if j>=7 else 'hide'))
    neck=Part('02 • Neck and throat','neck',.33)
    neck.cross([(0,.021,1.315,.113,.117),(0,.025,1.378,.126,.123),(0,.014,1.443,.105,.112),
                (0,.014,1.505,.107,.127),(0,.011,1.566,.128,.137),(0,.004,1.641,.133,.118)],
               lambda j,i:'cream' if 6<=i<=13 else 'hide',20,
               weights=lambda j,i,p:blend('chest','neck',(p.z-1.32)/.16) if p.z<1.48 else blend('neck','head',(p.z-1.48)/.14))
    jaw=Part('03 • Lower jaw','jaw',.56)
    rows=[]
    for y,w,top,bottom in [(-.052,.047,1.594,1.517),(-.11,.136,1.631,1.496),(-.156,.144,1.61,1.475),
          (-.195,.116,1.568,1.463),(-.231,.106,1.539,1.457),(-.263,.083,1.524,1.465),(-.28,.058,1.517,1.475),(-.286,.012,1.504,1.49)]:
        rows.append([(w*signed(cos(a),.85),y,(top+bottom)/2+(top-bottom)*.5*signed(sin(a),.72)) for a in [tau*i/18 for i in range(18)]])
    jaw.surface(rows,'cream')
    mouth=Part('04 • Smile interior and lip','head',.64)
    rows=[]
    for k in range(7):
        t=k/6
        row=[]
        for i in range(23):
            u=i/11-1
            row.append((u*(.131-.013*t),-.165-(.113-.025*t)*(1-u*u)**.73+.041*sin(t*pi)*(1-u*u),
                        (1-t)*(1.616+.016*u*u)+t*(1.496+.137*abs(u)**2.32)))
        rows.append(row)
    mouth.surface(rows,'gums',False,False,lambda j,i,p:blend('head','jaw',j/6),True)
    mouth.seam(rows[0],.0065,'lip')
    jaw.seam(rows[-1],.005,'lip')
    tongue=Part('05 • Tongue','jaw',.4)
    tongue.lens((0,-.248,1.523),X*.069,Y*.046,Z*.016,'tongue',18,7)
    tongue.stroke([(0,-.282,1.525),(0,-.267,1.537),(0,-.241,1.54)],[.001,.002,.001],'lip',5)
    teeth=Part('06 • Upper teeth','head',.56)
    lower=Part('07 • Lower teeth','jaw',.54)
    for s in both:
        for x,r,drop in [(.092,.016,.032),(.059,.009,.017),(.022,.011,.016)]:
            p=V((s*x,-.292+.081*(x/.106)**2,1.609+.013*x/.1))
            teeth.stroke([p+Z*.007,p-Z*.007,p-Z*(drop*.72)-s*X*.003,p-Z*drop+Y*.005-X*s*.006],
                         [r*.8,r,r*.46,.0012],'ivory',10)
        for x in (.075,.043):
            p=V((x*s,-.272+.033*(x/.08)**2,1.514+.027*(x/.08)**2))
            lower.stroke([p-Z*.012,p,p+Z*.021-X*s*.004],[.011,.011,.001],'ivory',9)
        # Cheek sweep, nasolabial fold and lower smile rim.
        jaw.stroke([(s*x,y,z) for x,y,z in [(.143,-.055,1.605),(.148,-.114,1.609),(.131,-.157,1.591),
                    (.12,-.194,1.549),(.091,-.238,1.501),(.044,-.265,1.484)]],
                   [(.009,.017),(.024,.049),(.022,.041),(.017,.038),(.016,.028),(.011,.015)],'cream',12,X)
        skull.stroke([(s*.156,-.138,1.603),(s*.15,-.15,1.626),(s*.125,-.184,1.637),(s*.112,-.211,1.634)],
                     [.004,.018,.016,.004],'cheek',9)
        nostril=V((s*.059,-.291,1.69))
        normal=V((s*.35,-.63,.69)).normalized()
        h=V((.95,s*.306,-s*.164)).normalized()
        vertical=normal.cross(h).normalized()
        skull.lens(nostril,h*.026,vertical*.018,normal*.01,'cheek',14,6)
        skull.lens(nostril+normal*.007,h*.016,vertical*.01,normal*.005,'lip',12,5)
        eyes(s)
        fins(s)
    crest=Part('15 • Swept crest','head',.31)
    for x,y,z,reach,h,w in [(0,.023,1.802,.145,.169,.067),(-.081,.038,1.795,.117,.129,.045),
                               (.081,.038,1.795,.117,.129,.045),(0,.121,1.766,.156,.083,.05),
                               (0,.133,1.677,.154,.009,.048),(0,.115,1.6,.14,-.056,.043)]:
        base=V((x,y,z))
        crest.stroke([base,base+V((x*.19,.026,h*.39)),base+V((x*.28,reach*.57,h*.57)),base+V((x*.33,reach*.89,h*.82)),base+V((x*.39,reach,h))],
                     [(w*.91,w*1.3),(w,w*1.2),(w*.73,w*.81),(w*.24,w*.32),.002],'hair',12,X)
    for z in (1.531,1.466):
        neck.stroke([(0,.109,z),(0,.17,z-.018),(0,.194,z-.06)],[(.036,.047),(.028,.029),.002],'garnet',10,X)

def eyes(s):
    suffix=side(s)
    eye=Part('08 • Eye white'+suffix,'head',.64)
    iris=Part('09 • Amber gaze'+suffix,'eye'+suffix,.67)
    brow=Part('10 • Expression'+suffix,'brow'+suffix,.56)
    lid=Part('11 • Upper eyelid'+suffix,'lid'+suffix,.76)
    center=V((s*.108,-.148,1.719))
    right=V((.826,s*.564,0)).normalized()
    out=V((s*.564,-.826,0))
    eyeCenter[s]=center
    def point(x,y,d):
        return center+s*right*x+Z*(y+.155*x)+out*d
    eye.lens(center-out*.009,right*.083,Z*.071,out*.039,'garnet',20,10)
    eye.lens(center,right*.069,Z*.059,out*.039,'sclera',24,12)
    pos=point(-.016,.001,.034)
    iris.lens(pos,right*.037,Z*.042,out*.011,'brow',18,9)
    iris.lens(pos+out*.004,right*.033,Z*.038,out*.011,'iris',18,9)
    iris.lens(pos+out*.012,right*.019,Z*.03,out*.008,'black',18,9)
    iris.lens(pos+out*.02-X*.009+Z*.015,right*.009,Z*.01,out*.004,'glint',12,6)
    iris.lens(pos+out*.018+X*.009-Z*.011,right*.003,Z*.003,out*.003,'glint',8,4)
    eye.stroke([point(x,y,d) for x,y,d in [(-.068,0,.009),(-.058,-.04,.009),(-.011,-.058,.012),(.037,-.054,.008),(.07,-.017,.004)]],
               [.002,.009,.011,.009,.002],'cheek',9)
    # Weighted hood rotating about the eye centre. Lower edge follows an inclined lid line.
    rows=[]
    for j in range(8):
        row=[]
        for i in range(17):
            u=i/8-1
            lat=math.asin(u*.996)
            t=.676+.29*u+.14*u*u+j*.32
            row.append(point(.076*sin(lat),.069*cos(lat)*sin(t),.066*cos(lat)*cos(t)))
        rows.append(row)
    lid.surface(rows,'hide',False,False,reverse=s<0)
    lid.stroke(rows[0],[.001+.004*sin(pi*i/16) for i in range(17)],'brow',6)
    brow.stroke([point(x,y,d) for x,y,d in [(-.076,.033,.022),(-.054,.043,.038),(-.023,.06,.043),(.023,.071,.041),(.064,.057,.019),(.093,.033,-.005)]],
                [.004,.017,.019,.018,.012,.002],'brow',12,Z)
    skullRidge=Part('12 • Orbital ridge'+suffix,'head',.33)
    skullRidge.stroke([point(x,y,d) for x,y,d in [(-.085,.035,-.012),(-.055,.062,-.003),(.016,.086,-.007),(.07,.071,-.009),(.097,.031,-.032)]],
                    [.014,.031,.032,.029,.004],'hide',12,Z)

def fins(s):
    tag=side(s)
    horn=Part('13 • Horn'+tag,'head',.53)
    path=[];radii=[]
    # Growth bands change the section, producing fine transverse grooves in silhouette.
    for i in range(6):
        for t,r in [(0,.96),(.12,1.018),(.7,1),(.94,.96)]:
            f=(i+t)/6
            path.append((s*(.119+.222*f-.032*f*f),.046+.183*f,1.77+.042*f+.111*f**3))
            radii.append(max(.001,(.064*(1-f)**.66+.002)*r))
    horn.stroke(path,radii,lambda j,i:'gold' if j%4==3 else 'horn',14,Y)
    horn.stroke([path[0],path[1],path[2]],[.071,.068,.062],'garnet',14,Y)
    ear=Part('14 • Ear fin'+tag,'ear'+tag,.41)
    roots=[(.144,-.014,1.693),(.184,-.003,1.702),(.241,.031,1.746),(.31,.096,1.769),(.361,.123,1.78)]
    rows=[]
    for (x,y,z),h,d in zip(roots,[.035,.063,.059,.032,.002],[.032,.042,.038,.021,.001]):
        rows.append([(s*x,y+d*(v+.65*(1-u*u) if v<0 else v),z+h*u)
                   for u,v in [(sin(a),cos(a)) for a in [i*tau/16 for i in range(16)]]])
    ear.surface(rows,lambda j,i:'ear' if 5<=i<11 and j>=1 else 'hair',reverse=s<0)
    for k in range(2):
        p=V((s*.148,.035,1.63-.036*k))
        ear.stroke([p,p+V((s*.042,.021,-.013)),p+V((s*(.109-.02*k),.081,-.014-.032*k))],
                   [(.03,.037),(.038,.039),.001],'hide',10,Z)
