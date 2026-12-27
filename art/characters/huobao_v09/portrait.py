from atelier import *

eyeCenter={}
def portrait():
    skull=Part('01 • Brow, cheek and muzzle','head',1.2)
    # One occiput-to-snout cage. Lower contour lifts at the smile corner.
    cuts=[(.159,.023,1.689,.023,.024),(.147,.099,1.678,.107,.09),
          (.104,.165,1.674,.161,.137),(.046,.195,1.674,.18,.146),
          (-.028,.202,1.674,.181,.14),(-.089,.195,1.671,.17,.122),
          (-.136,.174,1.66,.15,.082),(-.17,.138,1.654,.096,.044),
          (-.195,.122,1.65,.058,.035),(-.235,.121,1.647,.056,.034),
          (-.274,.114,1.644,.057,.035),(-.304,.089,1.643,.046,.032),
          (-.315,.045,1.641,.027,.021),(-.317,.012,1.637,.012,.008)]
    rows=[]
    for j,(y,rx,z,hi,lo) in enumerate(cuts):
        row=[]
        for i in range(32):
            a=tau*i/32
            u=cos(a);v=sin(a)
            # Snout broadens toward the lip; recesses under eyes and nostrils.
            x=rx*signed(u,.87 if j<8 else .77)
            h=z+(hi if v>=0 else lo)*signed(v,.94 if j<7 else .7)
            if 4<=j<=7:
                x*=1+.117*max(-v,0)
                h-=.011*math.exp(-((abs(x)-.10)/.058)**2-((h-1.702)/.046)**2)
            if 7<=j<=11:
                h+=.012*abs(u)**2
            row.append((x,y,h))
        if j in (5,6,7,9,11):
            rows.append([V(a).lerp(V(b),.58)+Z*(.004 if j in (5,6,9) else -.0015) for a,b in zip(rows[-1],row)])
        rows.append(row)
    skull.surface(rows,lambda j,i:'cream' if 3<=j<=9 and 17<=i<=30 else ('cheek' if j>=10 else 'hide'))
    neck=Part('02 • Neck and throat','neck',.33)
    neck.cross([(0,.021,1.315,.113,.117),(0,.025,1.378,.126,.123),(0,.014,1.443,.105,.112),
                (0,.014,1.505,.107,.127),(0,.011,1.566,.128,.137),(0,.004,1.641,.133,.118)],
               lambda j,i:'cream' if 6<=i<=13 else 'hide',20,
               weights=lambda j,i,p:blend('chest','neck',(p.z-1.32)/.16) if p.z<1.48 else blend('neck','head',(p.z-1.48)/.14))
    jaw=Part('03 • Lower jaw','jaw',.92)
    rows=[]
    for y,w,top,bottom in [(-.052,.047,1.594,1.517),(-.087,.133,1.62,1.516),(-.116,.175,1.657,1.507),(-.149,.17,1.656,1.496),(-.165,.148,1.655,1.48),
          (-.195,.126,1.566,1.47),(-.231,.106,1.539,1.457),(-.263,.083,1.524,1.465),(-.28,.058,1.517,1.475),(-.286,.012,1.504,1.49)]:
        rows.append([(w*signed(cos(a),.72),y,(top+bottom)/2+(top-bottom)*.5*signed(sin(a),.72)) for a in [tau*i/24 for i in range(24)]])
    jaw.surface(rows,'cream')
    mouth=Part('04 • Smile interior and lip','head',.64)
    rows=[]
    for k in range(7):
        t=k/6
        row=[]
        for i in range(23):
            u=i/11-1
            row.append((u*(.139-.017*t),-.165-(.113-.025*t)*(1-u*u)**.73+.041*sin(t*pi)*(1-u*u),
                        (1-t)*(1.618+.022*u*u)+t*(1.502+.137*abs(u)**2.52)))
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
        for x,r,drop in [(.089,.017,.036),(.057,.011,.017),(.018,.011,.013)]:
            p=V((s*x,-.292+.081*(x/.106)**2,1.609+.013*x/.1))
            teeth.stroke([p+Z*.007,p-Z*.007,p-Z*(drop*.54)-s*X*.002,p-Z*(drop*.86)+Y*.003-X*s*.004,p-Z*drop+Y*.008-X*s*.007],
                         [(r*.87,r*.7),(r,r*.79),r*.67,r*.33,.0012],'ivory',10)
        for x in (.074,):
            p=V((x*s,-.272+.033*(x/.08)**2,1.514+.027*(x/.08)**2))
            lower.stroke([p-Z*.012,p,p+Z*.021-X*s*.004],[.011,.011,.001],'ivory',9)
        # Smile corners flow into the same jaw rings.
        skull.stroke([(s*.151,-.144,1.629),(s*.142,-.151,1.639),(s*.13,-.181,1.64),(s*.115,-.208,1.624)],
                     [.001,.003,.004,.002],'lip',8)
        nostril=V((s*.059,-.291,1.682))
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
    center=V((s*.108,-.148,1.712))
    right=V((.826,s*.564,0)).normalized()
    out=V((s*.564,-.826,0))
    eyeCenter[s]=center
    def point(x,y,d):
        return center+s*right*x+Z*(y+.17*x)+out*d
    eye.lens(center-out*.009,right*.078,Z*.06,out*.039,'garnet',20,10)
    eye.lens(center,right*.068,Z*.049,out*.039,'sclera',24,12)
    pos=point(-.013,.001,.034)
    iris.lens(pos,right*.034,Z*.036,out*.011,'brow',18,9)
    iris.lens(pos+out*.004,right*.031,Z*.034,out*.011,'iris',18,9)
    iris.lens(pos+out*.012,right*.018,Z*.026,out*.008,'black',18,9)
    iris.lens(pos+out*.02-X*.009+Z*.015,right*.009,Z*.01,out*.004,'glint',12,6)
    iris.lens(pos+out*.018+X*.009-Z*.011,right*.003,Z*.003,out*.003,'glint',8,4)
    eye.stroke([point(x,y,d) for x,y,d in [(-.068,0,.009),(-.052,-.027,.025),(-.011,-.044,.022),(.038,-.039,.022),(.07,-.017,.004)]],
               [.003,.013,.016,.014,.003],'cheek',12)
    # Weighted hood rotating about the eye centre. Lower edge follows an inclined lid line.
    rows=[]
    for j in range(8):
        row=[]
        for i in range(17):
            u=i/8-1
            lat=math.asin(u*.996)
            t=.574+.193*u+.123*u*u+j*.343
            row.append(point(.076*sin(lat),.061*cos(lat)*sin(t),.063*cos(lat)*cos(t)))
        rows.append(row)
    lid.surface(rows,'cheek',False,False,reverse=s<0)
    lid.stroke(rows[0],[.001+.004*sin(pi*i/16) for i in range(17)],'brow',6)
    brow.stroke([point(x,y,d) for x,y,d in [(-.072,.036,.019),(-.059,.042,.039),(-.041,.054,.048),(-.012,.067,.051),(.018,.076,.044),(.044,.076,.03),(.067,.063,.019),(.087,.038,-.009)]],
                [.005,.014,.016,.018,.021,.018,.012,.002],'brow',12,Z)
    skullRidge=Part('12 • Orbital ridge'+suffix,'head',.33)
    skullRidge.stroke([point(x,y,d) for x,y,d in [(-.085,.035,-.012),(-.055,.062,-.003),(.016,.086,-.007),(.07,.071,-.009),(.097,.031,-.032)]],
                    [.009,.022,.025,.023,.003],'hide',12,Z)

def fins(s):
    tag=side(s)
    horn=Part('13 • Horn'+tag,'head',.53)
    path=[];radii=[]
    # Growth bands change the section, producing fine transverse grooves in silhouette.
    for i in range(6):
        for t,r in [(0,.96),(.105,1.047),(.7,1),(.94,.918)]:
            f=(i+t)/6
            path.append((s*(.119+.208*f-.042*f*f),.046+.233*f,1.77+.074*f+.078*f**5))
            radii.append(max(.001,(.068*(1-f)**.61+.002)*r))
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
