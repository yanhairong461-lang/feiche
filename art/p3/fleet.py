"""P3 driver rigs. Blender coordinates, metres, facing -Y. Never rebuilds P1."""
import sys
from pathlib import Path
from math import pi, tau, sin, cos
import bpy
from mathutils import Vector as V, Matrix

HERE = Path(__file__).resolve().parent
sys.path.insert(0,str(HERE.parent/'p1'))
sys.dont_write_bytecode = True
from build import Mesh, X, Y, Z, radial, power, ambient_occlusion, pack_colors, material

OUT = HERE.parents[1]/'web/dist/assets/fleet'
OUT.mkdir(parents=True,exist_ok=True)
navy,black,steel,white = '22233b','121625','bed4ed','fff9ee'
gold,sun,orange,red = 'ffac19','ffda27','f56315','ff2440'
mint,teal,ice = '51efbb','078e8d','63ffff'
violet,lilac,pink = '7335c6','b975ff','ff53d4'
lime,olive,moss = 'c2de33','748424','48652a'
blue,azure,cyan = '173baf','007ee9','20ceff'
sides = (-1,1)

def loop(m,center,u,v,r,c,n=20):
    m.tube([V(center)+u*cos(tau*i/n)+v*sin(tau*i/n) for i in range(n)],r,c,6,True)

def box(m,p,half,c):
    m.oval(p,half,c,12,6,.27)

def sweep(m,points,widths,heights,color,axis=X,n=10):
    # Variable elliptical sections for swept fairings, sculpted hair, fins and leaves.
    pts = list(map(V,points))
    rows = []
    for i,p in enumerate(pts):
        direction = (pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        b = direction.cross(axis).normalized()
        a = b.cross(direction)
        rows.append([p+a*widths[i]*cos(tau*j/n)+b*heights[i]*sin(tau*j/n) for j in range(n)])
    m.loft(rows,[c for c in color for _ in range(n)] if isinstance(color,list) else color)

def arc(m,x,y,h,rx,rz,rad,c):
    m.tube([(x+rx*cos(pi*i/10),y,h+rz*sin(pi*i/10)) for i in range(11)],rad,c,7)

def fender(m,x,y,h,ry,rz,w,c):
    # The wheel rolls in the YZ plane. Span the tyre width along the axle.
    rings=[]
    for i in range(15):
        a=.12+(pi-.24)*i/14
        p=V((x,y+ry*cos(a),h+rz*sin(a)))
        normal=Y*cos(a)+Z*sin(a)
        rings.append([p+X*w*power(cos(tau*j/8),.53)+normal*.047*power(sin(tau*j/8),.53) for j in range(8)])
    m.loft(rings,c)

def headlamp(x,y,z,r,col='fff4ae',back=False):
    p=V((x,y,z))
    axis=Y if back else -Y
    trim.tube([p-axis*.095,p,p+axis*.04],[r*.8,r*1.1,r],steel,14)
    cabin.oval(p+axis*.048,(r,.04,r),black,14,5)
    light.oval(p+axis*.068,(r*.82,.05,r*.82),col,14,6)

def wheel(end,side,center,r,w,accent,tread=0):
    suffix = {-1:'r',1:'l',0:'c'}[side]
    m=Mesh('wheel_'+end+'_'+suffix,'skin')
    m.transform=Matrix.Rotation(pi/2,4,'Y')
    t=r-(.031 if tread else 0)
    profile=[(-.98,.58),(-1,.82),(-.79,.956),(-.58,1),(.58,1),(.81,.96),(1,.84),(1,.61)]
    m.spin(V(),[(w*x,t*y) for x,y in profile],'252435',24)
    for sign in ([1,-1] if not side else [1]):
        m.spin(V(),[(w*sign*x,t*y) for x,y in [(.92,.58),(1.024,.625),(1.05,.568),(1,.5)]],accent,20)
        m.spin(V(),[(w*sign*.97,t*.51),(w*sign*1.008,t*.49)],navy,16)
        m.spin(V(),[(w*sign*1.01,r*.22),(w*sign*1.17,r*.169)],steel,12)
    m.transform=Matrix.Identity(4)
    spokes={'mika':3,'shanshan':6,'gulu':0,'shidun':8,'paopao':7}[name]
    if not spokes:
        m.transform=Matrix.Rotation(pi/2,4,'Y')
        m.spin(V(),[(w*1.01,t*.464),(w*1.18,t*.327)],gold,16)
        m.spin(V(),[(w*1.18,t*.255),(w*1.22,t*.22)],white,12)
        m.transform=Matrix.Identity(4)
    for i in range(spokes):
        d=Y*cos(i*tau/spokes)+Z*sin(i*tau/spokes)
        if name=='shidun':
            m.oval(X*w*1.026+d*r*.353,(.019,.027,.027),steel,6,3)
        elif name=='paopao':
            e=X.cross(d)
            m.quad(X*w*1.1+d*r*.137,X*w*1.03+d*t*.534,X*w*1.03+d*t*.46+e*.088,
                   X*w*1.12+d*r*.17+e*.021,[blue,steel,azure,cyan])
        else:
            m.tube([X*w*1.11+d*r*.13,X*w*1.04+d*t*.54],[.032,.019],steel if tread else accent,5)
    for i in range(tread):
        a=tau*i/tread
        d=Y*cos(a)+Z*sin(a)
        v=X.cross(d)
        # Flat-topped tread blocks with a staggered diagonal cut.
        centerline=d*(r-.009)
        k=.088 if tread==12 else .066
        corners=[centerline+X*w*u*.83+v*(b*k+u*.034) for u,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
        m.loft([[p-d*.058 for p in corners],corners],'353343')
    obj=m.build(center)
    if side<0:
        obj.rotation_euler.z=pi
    return obj

def axles(front,back,accent,tread=0):
    for end,(x,y,r,w) in zip(('front','back'),(front,back)):
        for s in (sides if x else [0]):
            wheel(end,s,(s*x,y,r),r,w,accent,tread)
            if not x: continue
            trim.tube([(s*.32,y,r+.13),(s*(x-w),y,r)],.052,steel,7)
            if tread or name=='gulu':
                cabin.tube([(s*.34,y+.16,r+(.17 if not tread else -.03)),(s*(x-w),y,r)],.049,black,6)
                a=V((s*(x-w-.03),y,r))
                b=V((s*.52,y,.99 if tread else .69))
                trim.tube([a,b],.041,steel,7)
                if tread:
                    u=(b-a).normalized().cross(Y)
                    paint.tube([a.lerp(b,i/27)+.078*(Y*cos(i*1.21)+u*sin(i*1.21)) for i in range(28)],.021,orange,5)

def cockpit(h,seat,grip,individual):
    # Seat and wheel sit in a recessed tub. Hand centres are also the arm rig targets.
    cabin.oval((0,0,h-.055),(.446,.55,.124),navy,20,7,.59)
    box(cabin,(0,.358,h+.139),(.35,.112,.316),seat)
    for s in sides:
        cabin.oval((s*.291,.234,h+.13),(.085,.164,.23),seat,10,6,.65)
        cabin.tube([(s*.23,.27,h+.25),(s*.24,.277,h+.403),(s*.17,.28,h+.442),(0,.28,h+.445)],.014,individual,5)
    pivot=V((0,-.407,h+.238))
    trim.tube([pivot-Y*.2-Z*.13,pivot],.043,steel)
    ring=Mesh('steering','skin')
    loop(ring,V(),X*.218,Z*.187,.027,black)
    for s in sides:
        ring.tube([(0,0,0),(s*.21,0,.01)],.022,steel,6)
        hand=V((s*.208,0,.035))
        ring.oval(hand,(.077,.086,.088),grip,10,6,.76)
        for j in (-1,0,1):
            ring.oval(hand+V((0,-.062,.041*j)),(.05,.042,.026),grip,7,4)
    ring.oval(V(),(.063,.055,.063),individual,10,5)
    ring.build(pivot)

def torso(h,shirt,outer,skin,shoulder,width=.265):
    m=Mesh('pilot','skin')
    m.oval((0,.024,h+.273),(width,.192,.34),shirt,16,10,.77)
    m.oval((0,.016,h+.545),(.147,.119,.16),skin)
    for s in sides:
        m.oval((s*width*.77,.015,h+.329),(width*.38,.18,.242),outer,12,7,.74)
        m.tube([(s*.097,-.16,h+.12),(s*.134,-.163,h+.389),(s*.148,-.119,h+.526)],.015,gold if name=='gulu' else white,5)
        m.oval((s*width,.01,h+.423),(.111,.126,.127),shoulder)
        arm=Mesh('arm_'+('l' if s==1 else 'r'),'skin')
        # Rest direction is -Y. The web rig rotates and stretches the whole bent sleeve.
        arm.tube([(0,0,0),(s*.054,-.163,-.11),(s*.042,-.222,-.115),(0,-.45,0)],
                 [.087,.082,.081,.056],skin,10)
        arm.tube([(s*.023,-.32,-.068),(s*.012,-.38,-.033)],[.092,.087],outer,10)
        arm.oval((s*.052,-.195,-.105),(.085,.091,.084),shoulder,10,6)
        arm.build((s*width,0,h+.423))
    return m

def face(m,eyes,h,skin,iris,wide=False):
    m.oval((0,0,0),(.401 if wide else .376,.318,.348),skin,24,14,.72 if wide else 1)
    if wide:
        m.oval((0,-.166,-.156),(.332,.219,.208),skin,16,8,.67)
        m.oval((0,-.38,-.13),(.192,.034,.089),'451d22')
        m.tube([(-.169,-.393,-.084),(0,-.421,-.116),(.169,-.393,-.084)],[.01,.033,.01],white,7)
        for s in sides:
            eyes.oval((s*.144,-.301,.069),(.079,.033,.078),white)
            eyes.oval((s*.135,-.325,.073),(.042,.023,.06),black)
            m.tube([(s*.031,-.331,.146),(s*.123,-.35,.171),(s*.241,-.304,.187)],[.028,.046,.025],moss,7)
        return
    water=name=='paopao'
    for s in sides:
        x=s*.149
        eyes.oval((x,-.271,.042),(.103,.052,.103),white,16,9)
        eyes.oval((x,-.303,.035),(.076,.03,.086),azure if water else iris,14,8)
        eyes.oval((x,-.324,.039),(.047,.019,.069),black,12,7)
        eyes.oval((x-.021,-.342,.084),(.024,.012,.027),white,8,5)
        m.tube([(s*.062,-.307,.17),(s*.146,-.306,.197),(s*.25,-.241,.167)],[.019,.033,.011],iris,7)
    if water:
        m.tube([(-.116,-.296,-.06),(0,-.315,-.097),(.116,-.296,-.06)],[.007,.019,.007],'762568',7)
        m.oval((0,-.312,-.023),(.029,.028,.023),skin,8,4)
        return
    m.oval((0,-.299,-.104),(.139,.032,.076),'4e2038',16,7)
    m.oval((0,-.33,-.134),(.071,.012,.027),'ff777c',10,5)
    m.tube([(-.126,-.322,-.073),(0,-.345,-.081),(.126,-.322,-.073)],[.007,.02,.007],white,6)
    m.oval((0,-.323,-.013),(.041,.035,.031),skin,10,5)

def finish_head(head,eyes,h,crest=None):
    obj=head.build((0,0,h))
    eyes.build(parent=obj)
    if crest: crest.build(parent=obj)

def glass_cap(p,size,lo,hi,angle=pi):
    # Open thin canopy, with a true transparent material, not a blue opaque sphere.
    m=Mesh('canopy','glass')
    u,v,w=size
    rings=[]
    for i in range(9):
        t=lo+(hi-lo)*i/8
        rings.append([V(p)+V((u*cos(t)*sin(a),-v*cos(t)*cos(a),w*sin(t))) for a in
                     [-angle+j*angle/14 for j in range(29)]])
    m.add([p for row in rings for p in row],[(j,j+1,j+30,j+29) for i in range(8) for j in range(i*29,i*29+28)],'87dbff')
    obj=m.build()
    mat=obj.data.materials[0]
    shader=mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=.1
    shader.inputs['Alpha'].default_value=.23
    mat.surface_render_method='BLENDED'
    if angle<pi:
        trim.tube([row[0] for row in rings]+rings[-1][1:]+[row[-1] for row in rings[-2::-1]],.015,steel,6)

def exhaust(y,z,x,r):
    for s in sides:
        p=V((s*x,y,z))
        trim.tube([p-Y*.266,p-Y*.079,p],[r*.91,r,r],steel,14)
        cabin.tube([p,p+Y*.009],r*.814,black,14)
        light.tube([p+Y*.01,p+Y*.015],r*.465,orange if name in ('shanshan','shidun') else ice,10)

def mika():
    axles((0,-1.134,.375,.137),(.864,.929,.439,.172),ice)
    sweep(paint,[(0,y,z) for y,z in [(-1.7,.77),(-1.53,.845),(-1.05,.91),(-.64,.84),(-.27,.61),(.32,.56),(.97,.694),(1.31,.83)]],
          [.05,.262,.462,.532,.53,.51,.561,.285],[.026,.084,.168,.277,.357,.352,.354,.138],white,n=20)
    for s in sides:
        trim.tube([(s*.19,-1.13,.37),(s*.26,-.857,.767),(s*.255,-.688,.879)],[.05,.065,.078],steel)
        paint.oval((s*.187,-1.135,.375),(.043,.094,.094),teal)
        sweep(paint,[(s*x,y,z) for x,y,z in [(.115,-1.61,.815),(.413,-1.19,.947),(.51,-.62,.867),(.553,-.1,.672),(.453,.54,.991),(.23,1.24,.93)]],
              [.018,.062,.089,.059,.109,.032],[.024,.062,.14,.114,.131,.027],teal,Z)
        light.tube([(s*.16,-1.591,.836),(s*.319,-1.404,.942),(s*.404,-1.212,.98)],[.012,.04,.012],ice,9)
        cabin.oval((s*.502,.018,.498),(.043,.402,.106),navy,16,7,.8)
        light.tube([(s*.518,-.344,.47),(s*.554,.048,.421),(s*.49,.43,.529)],.017,mint,6)
        fender(paint,s*.863,.926,.432,.517,.517,.164,teal)
        trim.tube([(s*.382,.79,.635),(s*.593,.9,.788),(s*.848,.93,.905)],.048,steel)
        trim.tube([(s*.482,1.051,.505),(s*.702,1.093,.417),(s*.861,1.382,.485)],.036,steel)
        light.tube([(s*.089,1.32,.84),(s*.337,1.22,.904),(s*.483,1.071,.907)],.031,ice)
    paint.oval((0,1.177,.6),(.44,.234,.208),teal,18,9,.69)
    cabin.oval((0,1.338,.642),(.347,.097,.129),navy,20,8,.62)
    for z in (.608,.68):
        light.tube([(-.295,1.395,z+.025),(0,1.441,z),(.295,1.395,z+.025)],.017,ice)
    exhaust(1.373,.423,.212,.081)
    paint.oval((0,.584,1.042),(.421,.238,.39),mint,18,10,.73)
    cabin.oval((0,.488,1.06),(.359,.202,.343),black,14,8,.7)
    glass_cap((0,-.756,1.015),(.401,.536,.39),0,1.46,1.48)
    h=.891
    cockpit(h,navy,white,mint)
    m=torso(h,black,mint,white,navy,.213)
    m.oval((0,-.105,h+.42),(.218,.11,.151),mint)
    m.oval((0,-.219,h+.421),(.083,.023,.079),navy)
    m.oval((0,-.239,h+.421),(.055,.016,.054),ice)
    m.build()
    head=Mesh('helmet','tiles')
    eyes=Mesh('eyes','lights')
    head.oval(V(),(.421,.352,.34),white,24,12,.7)
    head.oval((0,0,.21),(.381,.341,.182),mint,22,11,.71)
    head.oval((0,-.216,.006),(.377,.16,.252),teal,22,11,.69)
    for j in (-1,0,1):
        head.oval((j*.082,.35,.014),(.023,.014,.057),teal,8,4)
    head.oval((0,-.237,.005),(.349,.171,.233),'082333',22,12,.69)
    for s in sides:
        head.oval((s*.402,0,0),(.087,.154,.171),steel)
        head.oval((s*.457,0,0),(.047,.134,.139),navy)
        loop(head,(s*.496,0,0),Y*.085,Z*.085,.013,ice,14)
        head.tube([(s*.33,.072,.187),(s*.422,.124,.497)],[.023,.012],teal)
        head.oval((s*.422,.124,.506),(.037,.037,.044),mint)
        arc(eyes,s*.157,-.407,-.027,.079,.104,.016,ice)
    head.tube([(-.06,-.409,-.074),(0,-.414,-.092),(.06,-.409,-.074)],.009,mint,6)
    finish_head(head,eyes,h+.866)

def shanshan():
    axles((.937,-1.065,.466,.204),(.937,1.001,.484,.218),gold,14)
    box(cabin,(0,0,.529),(.607,1.42,.152),black)
    sweep(paint,[(0,-1.563,.74),(0,-1.27,.814),(0,-.66,.901),(0,-.345,.817),(0,.618,.766),(0,1.44,.797)],
          [.389,.58,.675,.63,.637,.498],[.158,.205,.212,.197,.219,.212],sun)
    for s in sides:
        for y in [-1.06,1.]:
            fender(trim,s*.882,y,.589,.611,.498,.193,steel)
            paint.tube([(s*.527,y,.868),(s*.789,y,1.061)],.069,gold)
        paint.tube([(s*.614,-1,.862),(s*.66,-.529,1.15),(s*.623,-.222,1.693),(s*.582,-.117,1.741),
                    (s*.58,.551,1.741),(s*.604,.703,1.673),(s*.632,1.24,.805)],.055,gold)
        cabin.tube([(s*.58,.442,1.699),(s*.561,.837,.794)],.058,black)
        box(paint,(s*.618,.027,.736),(.082,.642,.225),gold)
        paint.tube([(s*.707,-.436,.544),(s*.707,.094,.802),(s*.707,.061,.638),(s*.707,.545,.924)],
                   [.007,.059,.052,.004],navy,5)
        headlamp(.314*s,-1.549,.846,.138)
        headlamp(.443*s,1.402,.789,.093,red,True)
        cabin.tube([(s*.26,-1.418,.49),(s*.26,-1.685,.498),(s*.26,-1.69,.69)],.036,black)
        trim.tube([(s*.671,-1.531,.542),(s*.531,-1.748,.615),(0,-1.781,.615)],.05,steel)
    box(trim,(0,-1.537,.472),(.342,.105,.116),steel)
    for x in (-.18,0,.18):
        cabin.oval((x,-1.643,.485),(.043,.015,.043),navy,8,5)
    for y in (.69,):
        paint.tube([(-.594,y,1.75),(.594,y,1.75)],.05,gold)
    cabin.tube([(-.58,.53,1.74),(-.56,.66,2.265),(-.45,.66,2.354),(.45,.66,2.354),(.56,.66,2.265),(.58,.53,1.74)],.046,navy)
    for i in (-1,0,1):
        headlamp(i*.267,.644,2.497,.116)
    # Spare mounted upright behind the roll cage.
    for r,c,w in [(.253,black,.093),(.157,gold,.033)]:
        loop(cabin,(0,1.344,1.071),X*r,Z*r,w,c,20)
    trim.tube([(0,1.33,1.065),(0,1.452,1.065)],.089,steel)
    exhaust(1.538,.484,.365,.086)
    h=.969
    cockpit(h,'39283b','e18421',gold)
    m=torso(h,'fff0cc','553042','ffa72a',sun)
    for s in sides:
        m.oval((s*.107,-.18,h+.434),(.102,.048,.099),navy)
        m.oval((s*.107,-.219,h+.434),(.073,.027,.075),orange)
    m.build()
    head=Mesh('helmet','skin')
    eyes=Mesh('eyes','skin')
    crest=Mesh('crest','tiles')
    face(head,eyes,h,'ffb62d','752122')
    for s in sides:
        head.oval((s*.348,0,0),(.079,.056,.103),'ff9625')
        head.tube([(s*.24,-.26,-.053),(s*.279,-.241,-.005),(s*.27,-.25,-.067),(s*.304,-.194,-.032)],.012,white,5)
        crest.tube([(s*.253,.143,.182),(s*.484,.325,.389),(s*.5,.34,.527),(s*.706,.391,.586)],
                   [.04,.03,.024,.005],sun,5)
    for i in range(11):
        a=i*tau/11
        d=X*cos(a)+Z*sin(a)
        p=d*.209+Z*.122
        sweep(crest,[p-Y*.137,p+d*.119,p+d*.262+Y*.26,p+d*.318+Y*.541+Z*.106],
              [.068,.113,.066,.005],[.115,.151,.086,.004],[orange,gold,sun,'fff48f'],Z.cross(d)+X*.06 if abs(cos(a))>.2 else X)
    # Crown breaking forward above the brow.
    for i in (-1,0,1):
        sweep(crest,[(i*.108,-.205,.238),(i*.149,-.056,.38),(i*.239,.198,.524),(i*.356,.329,.641)],
              [.069,.122,.081,.003],[.061,.127,.086,.003],[gold,sun,sun,'fff896'])
    finish_head(head,eyes,h+.875,crest)

def gulu():
    axles((.754,-.688,.321,.145),(.754,.688,.321,.145),gold)
    paint.spin(V(),[(.362,.377),(.423,.628),(.609,1.064),(.78,1.332),(.858,1.336)],'ddd8ff',40)
    paint.spin(V(),[(.793,1.32),(.842,1.372),(.942,1.291),(1.09,1.053),(1.132,.861)],violet,40)
    for z,r,c,w in [(.837,1.363,pink,.023),(1.109,.994,white,.032),(1.151,.882,gold,.031)]:
        loop(paint,(0,0,z),X*r,Y*r,w,c,40)
    for i in range(12):
        d=radial(i*tau/12)
        p=d*1.245+Z*.982
        paint.oval(p,(.136,.136,.085),gold)
        light.oval(p+d*.029+Z*.027,(.108,.108,.072),'fff798')
    cabin.spin(V(),[(1.118,.797),(1.145,.801)],'3f1d69',28)
    glass_cap((0,0,1.147),(.876,.876,1.54),.01,1.56)
    exhaust(1.074,.501,.365,.077)
    h=1.116
    cockpit(h,'842291',lilac,gold)
    m=torso(h,'c82968',violet,lilac,white,.224)
    loop(m,(0,0,h+.489),X*.236,Y*.215,.058,cyan)
    m.build()
    head=Mesh('helmet','skin')
    eyes=Mesh('eyes','skin')
    crest=Mesh('crest','skin')
    head.oval(V(),(.403,.324,.391),lilac,24,14)
    head.oval((0,-.261,.07),(.258,.105,.252),'411461',20,10)
    eyes.oval((0,-.282,.068),(.234,.115,.23),white,20,12)
    eyes.oval((0,-.378,.053),(.144,.052,.151),violet,18,10)
    eyes.oval((0,-.412,.052),(.109,.031,.12),black,16,9)
    eyes.oval((-.045,-.437,.102),(.044,.017,.043),white)
    eyes.oval((.057,-.439,.019),(.018,.013,.019),white)
    head.oval((0,-.263,-.197),(.146,.045,.088),'51113a')
    head.oval((0,-.306,-.23),(.073,.015,.037),'ff719d')
    head.tube([(-.123,-.307,-.154),(0,-.326,-.171),(.123,-.307,-.154)],.021,white,6)
    for s in sides:
        head.oval((s*.379,.045,-.092),(.105,.078,.163),violet)
        for j in range(3):
            head.oval((s*(.127+.065*j),.305-.032*j,.072-.074*j),(.047,.024,.048),'9751de',9,5)
        for j in range(3):
            head.oval((s*(.25+j*.033),-.215,-.108+j*.043),(.028,.025,.024),violet)
        crest.tube([(s*x,y,z) for x,y,z in [(.155,.037,.281),(.132,.033,.446),(.188,.015,.545),
                   (.287,.006,.576),(.382,0,.531),(.41,-.018,.448)]],[.061,.045,.043,.044,.036,.033],violet,9)
        crest.oval((s*.41,-.021,.441),(.09,.085,.089),pink)
        crest.oval((s*.41,-.079,.442),(.057,.034,.058),'fff683')
    finish_head(head,eyes,h+.785,crest)

def shidun():
    axles((.932,-1.118,.505,.216),(.932,1.079,.512,.214),lime,12)
    box(cabin,(0,0,.504),(.699,1.583,.179),black)
    box(paint,(0,-.599,.849),(.747,.977,.272),olive)
    box(paint,(0,-1.025,1.109),(.615,.574,.112),lime)
    box(cabin,(0,-1.555,.884),(.458,.067,.212),black)
    for j in range(-3,4):
        box(trim,(j*.107,-1.631,.866),(.027,.029,.168),'596074')
    box(trim,(0,-1.591,.531),(.892,.13,.098),steel)
    trim.tube([(-.384,-1.761,.517),(-.342,-1.776,.811),(-.229,-1.776,.874),
               (.229,-1.776,.874),(.342,-1.776,.811),(.384,-1.761,.517)],.049,'9096ad')
    box(paint,(0,1.025,.669),(.745,.677,.104),olive)
    box(cabin,(0,1.046,.796),(.625,.516,.035),'45273a')
    for j in range(-3,4):
        box(cabin,(j*.158,1.051,.821),(.065,.502,.019),'925134')
    box(paint,(0,1.639,.912),(.753,.069,.217),olive)
    box(trim,(0,1.724,.574),(.811,.069,.078),steel)
    for s in sides:
        for y in (-1.11,1.065):
            trim.tube([(s*.765,y+dy,z) for dy,z in [(-.618,.608),(-.563,1.031),(-.43,1.156),(.41,1.156),(.554,1.031),(.622,.608)]],.078,'545267')
        headlamp(s*.592,-1.571,.944,.129)
        headlamp(s*.624,1.69,.953,.091,red,True)
        loop(trim,(s*.511,-1.742,.462),X*.081,Z*.115,.026,gold,12)
        box(paint,(s*.694,.051,.926),(.089,.474,.25),lime)
        box(paint,(s*.681,1.088,.958),(.076,.536,.188),olive)
        for z in (1.168,1.33):
            box(cabin,(s*.672,1.061,z),(.058,.566,.061),'ac5525')
        for y in (.566,1.546):
            box(trim,(s*.698,y,1.249),(.045,.051,.214),navy)
        paint.tube([(s*.65,-.421,1.091),(s*.64,-.216,1.682),(s*.63,-.08,1.766),(s*.625,.395,1.766),(s*.625,.517,1.645),(s*.625,.53,1.109)],.062,lime)
        box(trim,(s*.824,-.36,1.367),(.099,.071,.116),navy)
        paint.tube([(s*.79,-.24,.842),(s*.79,.035,.964),(s*.79,.219,1.095)],[.008,.069,.006],sun,6)
    for s in sides:
        trim.tube([(s*.625,.38,1.748),(s*.566,.644,2.345),(0,.644,2.345)],.059,navy)
    for i in range(4):
        headlamp((i-1.5)*.261,.59,2.45,.108)
    # Raised mountain emblem on the tailgate.
    for x in (-.138,.097):
        paint.tube([(x-.151,1.72,.849),(x,1.72,1.016),(x+.16,1.72,.849)],.032,lime,5)
    exhaust(1.78,.408,.365,.081)
    h=1.066
    cockpit(h,'472926','988668',gold)
    m=torso(h,'fff0cb','a84421','989268','aea578',.314)
    for s in sides:
        m.oval((s*.331,.03,h+.43),(.156,.175,.176),'969261',9,6,.68)
        m.oval((s*.325,.016,h+.562),(.105,.149,.059),moss,8,5,.82)
        box(m,(s*.205,-.161,h+.296),(.061,.036,.066),'d07822')
    m.build()
    head=Mesh('helmet','satin')
    eyes=Mesh('eyes','skin')
    crest=Mesh('crest','satin')
    face(head,eyes,h,'b6ae80','4c3828',True)
    head.oval((0,-.365,-.018),(.106,.062,.061),'948761',10,6,.69)
    for j in range(8):
        p=radial(j*tau/8)
        head.oval((p.x*.317,p.y*.259,.153),(.124,.112,.122),moss if j%2 else olive,8,5,.65)
    for s in sides:
        head.oval((s*.335,.035,.008),(.088,.17,.13),'8b8659',9,6,.61)
    for i in range(14):
        d=radial(i*tau/14)
        p=Z*(.322+.105*(i%2))
        a=Z.cross(d)
        sweep(crest,[p,p+d*.167+Z*.062,p+d*.334+Z*.031,p+d*.48-Z*(.148 if not i%2 else .06)],
              [.035,.139,.109,.004],[.028,.065,.045,.004],[moss,olive,lime,olive] if i%2 else [moss,moss,olive,lime],a,7)
        if i%3==0:
            c=p+d*.31+Z*.083
            for j in range(5):
                crest.oval(c+radial(j*tau/5)*.047,(.035,.035,.026),white,7,4)
            crest.oval(c+Z*.013,(.034,.034,.032),gold,7,4)
    finish_head(head,eyes,h+.851,crest)

def paopao():
    axles((.863,-1.006,.351,.147),(.882,1.019,.401,.165),cyan)
    sweep(paint,[(0,y,z) for y,z in [(-1.878,.281),(-1.664,.356),(-1.28,.476),(-.62,.597),(0,.519),(.69,.56),(1.276,.54),(1.702,.531)]],
          [.416,.672,.765,.797,.794,.826,.82,.616],[.046,.177,.268,.334,.26,.32,.331,.191],white,n=24)
    for s in sides:
        sweep(paint,[(s*x,y,z) for x,y,z in [(.15,-1.84,.324),(.49,-1.646,.467),(.627,-1.264,.676),(.786,-.912,.761),(.738,-.103,.469),(.817,.654,.753),(.873,1.093,.889),(.722,1.623,.659)]],
          [.042,.302,.352,.275,.227,.289,.238,.031],[.029,.151,.166,.108,.221,.147,.074,.026],
          [blue,azure,cyan,azure,blue,azure,cyan,blue],n=16)
        sweep(paint,[(s*.68,.477,.716),(s*.811,.793,.949),(s*.921,1.148,1.207),(s*.988,1.535,1.39)],
              [.088,.085,.043,.004],[.311,.258,.138,.003],[blue,azure,cyan,ice],X)
        trim.tube([(s*.927,-.686,.256),(s*1.027,-.345,.249),(s*1.039,.313,.246),(s*.916,.69,.264)],[.008,.062,.066,.006],white)
        cabin.tube([(s*.216,-1.845,.402),(s*.481,-1.748,.541),(s*.69,-1.606,.628)],[.018,.095,.015],navy,10)
        light.tube([(s*.239,-1.872,.439),(s*.479,-1.824,.588),(s*.668,-1.66,.661)],[.011,.042,.009],ice,9)
        light.tube([(s*.215,1.703,.535),(s*.537,1.656,.571),(s*.722,1.537,.708)],.036,red)
    paint.oval((0,1.563,.45),(.657,.207,.177),blue,20,8,.6)
    cabin.oval((0,1.655,.402),(.571,.136,.108),navy,18,6,.6)
    exhaust(1.819,.383,.365,.101)
    for s in sides:
        light.tube([(s*.048,1.743,.562),(s*.454,1.723,.604),(s*.626,1.686,.674)],.029,red)
    glass_cap((0,-.57,.841),(.424,.447,.304),0,1.37,1.35)
    # Rear duct, nozzle and separately pivoted impeller.
    hub=V((0,1.227,1.052))
    for dy,r,w,c in [(-.153,.402,.074,azure),(0,.424,.096,white),(.135,.404,.073,blue),(.171,.352,.028,ice)]:
        loop(paint,hub+Y*dy,X*r,Z*r,w,c,28)
    cabin.tube([hub-Y*.09,hub+Y*.091],.359,navy,24)
    fan=Mesh('impeller','tiles')
    fan.oval(V(),(.116,.1,.116),ice)
    for i in range(9):
        a=tau*i/9
        d=X*cos(a)+Z*sin(a)
        e=Y.cross(d)
        fan.quad(d*.067,d*.324+e*.029-Y*.011,d*.305+e*.175,d*.116+e*.047+Y*.041,[blue,cyan,ice,azure])
    fan.build(hub+Y*.163)
    h=.775
    cockpit(h,blue,'86eaff',ice)
    m=torso(h,azure,blue,'5cdcfa',cyan,.216)
    loop(m,(0,-.176,h+.39),X*.069,Z*.069,.016,ice,12)
    m.build()
    head=Mesh('helmet','skin')
    eyes=Mesh('eyes','skin')
    crest=Mesh('crest','tiles')
    face(head,eyes,h,'68ddff','153471')
    for s in sides:
        pts=[(.292,-.052,.082),(.561,.112,.222),(.479,.107,.038),(.516,.116,-.037),(.401,.098,-.063),(.35,.056,-.202),(.31,-.052,-.092)]
        points=[(x*s,y,z) for x,y,z in pts]
        head.add(points,[(0,i,i+1) for i in range(1,6)],['53c7ec','62dafa','ffd6c8','ffc7bb','ffe4d8','42bbef','55d6ff'])
        head.tube(points,[.029,.011,.016,.01,.019,.011,.023],azure,6)
        head.tube([(s*.06,-.317,.095),(s*.165,-.329,.153),(s*.247,-.292,.128),(s*.31,-.268,.187)],
                  [.006,.021,.025,.003],blue,6)
    for j in range(-3,4):
        x=j*.098
        sweep(crest,[(x*.82,-.21,.268-abs(x)*.36),(x,-.034,.393-abs(x)*.332),(x,.254,.288-abs(x)*.346),
                     (x-.042,.384,.029),(x-.196,.439,-.172),(x-.303,.569,-.183),(x-.391,.712,-.073+j*.041)],
              [.061,.102,.116,.123,.102,.072,.004],[.042,.081,.129,.105,.101,.061,.004],
              [cyan,azure if j%2 else blue,blue,azure,cyan,'57eada',ice])
    finish_head(head,eyes,h+.872,crest)

def export():
    objects=list(bpy.context.scene.objects)
    ambient_occlusion(objects,True)
    bpy.ops.object.select_all(action='SELECT')
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(name+'.blend')),compress=True)
    counts={obj:len(obj.data.loop_triangles) for obj in objects}
    weights={'eyes':.73,'helmet':.49,'crest':.41,'coachwork':.55,'impeller':1,'canopy':1,'steering':.32,
             'brightwork':.22,'upholstery':.26,'running_lights':.33,'pilot':.28}
    fixed=sum(n for obj,n in counts.items() if obj.name.startswith('wheel_') or obj.name in ('impeller','canopy'))
    cost=sum(n*weights.get(obj.name,.36) for obj,n in counts.items() if not obj.name.startswith('wheel_') and obj.name not in ('impeller','canopy'))
    for obj in objects:
        if obj.name.startswith('wheel_'):
            if obj.name.endswith('_r'):
                obj.data=bpy.data.objects[obj.name[:-1]+'l'].data
            continue
        if obj.name in ('impeller','canopy'): continue
        mod=obj.modifiers.new('mobile','DECIMATE')
        mod.ratio=min(1,weights.get(obj.name,.36)*(14600-fixed)/cost)
        bpy.context.view_layer.objects.active=obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
    count=sum(len(obj.data.loop_triangles) for obj in objects)
    path=OUT/(name+'.glb')
    bpy.ops.export_scene.gltf(filepath=str(path),use_selection=True,export_yup=True,export_texcoords=False,export_animations=False)
    pack_colors(path)
    print('FLEET',name,len(objects),count,path.stat().st_size,flush=True)
    assert count<15000 and path.stat().st_size<512000

for builder in [mika,shanshan,gulu,shidun,paopao]:
    name=builder.__name__
    if '--only' in sys.argv and name!=sys.argv[sys.argv.index('--only')+1]:
        continue
    if '--replace' not in sys.argv and ((HERE/(name+'.blend')).exists() or (OUT/(name+'.glb')).exists()):
        raise FileExistsError('Preserve hand edits before using --replace: '+name)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.preferences.filepaths.save_version=0
    paint=Mesh('coachwork','lacquer')
    trim=Mesh('brightwork','chrome')
    cabin=Mesh('upholstery','satin')
    light=Mesh('running_lights','lights')
    builder()
    for part in [paint,trim,cabin,light]:
        part.build()
    export()
