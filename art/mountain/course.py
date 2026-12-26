"""Build the connected Windmill Island road, spillway, viaduct and cliff foundations."""
from math import pi,tau,sin,cos
from mathutils import Vector as V

def build(track,Mesh,objects,arch,falls,garden,cliff,mill,tower):
    pts=track['points']
    step=track['spacing']
    n=len(pts)
    up=V((0,0,1))
    base=[V((p['x'],-p['z'],p['y'])) for p in pts]
    normal=[V((p['nx'],-p['nz'],0)) for p in pts]
    def at(i,x=0,z=0):
        return base[i%n]+normal[i%n]*x+up*z
    def idx(station):
        return round(station/step)%n
    def clear(p,r):
        return all(p.z<q.z-1 or (p.x-q.x)**2+(p.y-q.y)**2>r*r for q in base)
    road=Mesh('Road_Surface_and_Markings')
    soil=Mesh('Clifftop_Coastal_Road_Support')
    wood=Mesh('Timber_Rails_and_Bunting')
    sea=Mesh('Ocean_and_foam','water')
    sea.quad((-380,-380,-.21),(380,-380,-.21),(380,380,-.21),(-380,380,-.21),'20b8db')
    cream,peach,gold='fff0c4','de9c76','ffb027'
    def strip(m,i,x1,x2,z,c):
        m.quad(at(i,x1,z),at(i+1,x1,z),at(i+1,x2,z),at(i,x2,z),c)
    # The same indexed cross sections close the final seam and join both bridge ends.
    spans=[(idx(a),idx(b)) for a,b in [(54,104),(238,445),(593,648)]]
    for i,p in enumerate(base):
        strip(road,i,-5.74,5.74,.126,'565a68')
        if i%18<6:
            strip(road,i,-.098,.098,.14,'fffdfa')
        bridge=any(a<=i<b for a,b in spans)
        width=7.56
        strip(soil,i,-width,width,-.67,'ad8174' if bridge else '766576')
        for sign in (-1,1):
            strip(road,i,sign*4.83,sign*4.96,.14,'ffd053')
            strip(road,i,sign*5.10,sign*5.74,.17,'fff5df' if (i//5)%2 else 'f34c54')
            strip(soil,i,sign*5.67,sign*width,.1,cream if bridge else '84c537')
            a,b=at(i,sign*width,.1),at(i+1,sign*width,.1)
            soil.quad(a,b,b-up*.77,a-up*.77,peach if bridge else '649825')
            if not bridge:
                def bed(j,f):
                    height=base[j%n].z
                    x=width+(1-f)*(.88+.58*sin(j*.088)+.25*cos(j*.24))
                    return at(j,sign*x,-.67-(1-f)*(height-.34))
                for f,g,col in [(1,.84,'947c68'),(.84,.44,'ab9091'),(.44,0,'786b84')]:
                    soil.quad(bed(i,f),bed(i+1,f),bed(i+1,g),bed(i,g),col)
            if i%6==0:
                j=min(i+6,n)
                a,b=at(i,sign*6.22,.09),at(j,sign*6.22,.09)
                wood.tube([a,a+up*1.19],.14,'b97943' if not bridge else peach,7)
                wood.tube([a+up*1.12,a+up*1.25],.17,cream,7)
                for h in (.4,1.):
                    wood.tube([a+up*h,b+up*h],.092,cream if bridge else 'd89e5a',6)
            if i%42==0 and sign==(1 if i%84 else -1):
                line=[at(i+k,sign*7.14,3.41-.55*sin(k*pi/18)) for k in range(19)]
                for k in (0,18):
                    wood.tube([at(i+k,sign*7.14),line[k]],.073,'a86941',6)
                wood.tube(line,.021,cream,4)
                for k in range(0,18,2):
                    wood.add([line[k],line[k+2],line[k+1]-up*.55],[(0,1,2)],['ff5975','ffbf37','26c9e4'][k%3])
            if not bridge and i%8==0:
                a=at(i,sign*7.07,.25)
                garden.oval(a,(.58,.63,.42),'5ca63d' if i%16 else '94c72a',7,4)
                if i%16:
                    for k,c in enumerate(('ff5d8c','ffbe25','fff1ac')):
                        garden.oval(a+normal[i]*(k-1)*.26+up*.38,(.18,.16,.17),c,6,4)
    # Continuous rounded arch bands; omit any ground pier that would obstruct the lower road.
    for first,last in spans:
        count=round((last-first)*step/14)
        for sign in (-1,1):
            d=sign*7.14
            # Join multiple spans into a long arch over the underpass. Never
            # terminate an arch in thin air when a column cannot reach the sea.
            edges=[first]+[i for k in range(1,count) if clear(at(i:=round(first+(last-first)*k/count),d),9.4)]+[last]
            for a,b in zip(edges,edges[1:]):
                root=at(a,d,-.42)
                if clear(root,8.96):
                    arch.tube([V((root.x,root.y,-.41)),root-up*1.29,root],[1.1,.81,1.06],'c49180',10)
                    arch.tube([root-up*1.36,root-up*.94],1.09,cream,10)
                line=[]
                for j in range(a,b+1):
                    t=(j-a)/(b-a)
                    drop=1.11+min(10.2,(b-a)*step*.27)*(1-(4*t*(1-t))**.5)
                    line.append(at(j,d,-drop))
                    if j>a:
                        arch.quad(line[-2],line[-1],at(j,d,-.46),at(j-1,d,-.46),'e3ad91')
                arch.tube(line,.206,cream,7)
    # Raised timing gates, a chequered grid, hazard chevrons and boost arrows.
    for gate,station in enumerate([0]+track['checks']):
        i=idx(station)
        if gate:
            for s in (-1,1):
                p=at(i,s*6.69)
                wood.tube([p,p+up*4.6],.124,'23658a',8)
                wood.tube([p+up*1.4,p+up*4.45],.137,'32deff',8)
                wood.tube([p+up*4.48,p+up*4.85],.19,gold,8)
                a=p+up*4.36
                wood.quad(a,a+normal[i]*s*1.55,a+normal[i]*s*1.22-up*.88,a-up*.91,'16c8d7')
                strip(road,i,3.64*s,5.04*s,.15,'8cffff')
        else:
            for k in (-1,0):
                for j in range(18):
                    strip(road,k,(j-9)*.56,(j-8)*.56,.158,'fffef1' if (k+j)%2 else '242136')
    for station in track['pads']:
        i=idx(station)
        for k in [-3,0,3]:
            for s in (-1,1):
                for w,h,c in [(2.49,.159,'0fcaee'),(1.93,.172,'a7fffa')]:
                    road.quad(at(i+k-1,w*s,h),at(i+k+1,0,h),at(i+k,0,h),at(i+k-2,w*s,h),c)
    for i in range(0,n,10):
        curve=pts[i]['curve']
        if abs(curve)<.039: continue
        s=-1 if curve>0 else 1
        a=at(i,s*6.63,1.77)
        f=at(i+1)-at(i)
        wood.tube([a-up*1.72,a],.058,'834931',5)
        wood.quad(a-f-up*.49,a+f-up*.49,a+f+up*.49,a-f+up*.49,'353050')
        wood.tube([a-f*.61+up*.35,a+f*.4,a-f*.61-up*.35],.093,'ffce28',5)
    for part in [road,soil,wood,sea]:
        objects.append(part.build(smooth=False))

    # The car passes under the spillway, between the two curtains of water.
    for z in (45.5,67.1):
        cliff(77.4,-z,20,4.46,3.17,far=True)
    arch.tube([(76,-45.5,15.68),(76,-67.1,15.68)],3.46,'a78c81',10)
    def crown(z):
        return 10.48+3.58*max(0,1-((z-56.3)/10.81)**2)**.5
    lip=[V((72.36,-45.5-.54*k,crown(45.5+.54*k))) for k in range(41)]
    arch.tube(lip,.36,cream,8)
    for k,(a,b) in enumerate(zip(lip,lip[1:])):
        cap=V((72.39,a.y,19.98))
        end=V((72.39,b.y,19.98))
        arch.quad(a,b,end,cap,'b78877' if k%4 else 'bd9782')
        arch.quad(a,b,b+V((6.4,0,0)),a+V((6.4,0,0)),'846378')
        arch.quad(cap,end,end+V((7.61,0,0)),cap+V((7.61,0,0)),'70b939')
    for j in range(26):
        z=43+j
        falls.quad((71.9,-z,20.04),(80,-z,20.04),(80,-z-1,20.04),(71.9,-z-1,20.04),'30cfff')
        def hem(z):
            return 13.47+2*sin(pi*(z-43)/26)+.23*cos(z*2.15)
        falls.quad((71.9,-z,20.04),(71.9,-z-1,20.04),(71.37,-z-1,hem(z+1)),(71.37,-z,hem(z)),'bbfaff')
        if 49<=z<=63:
            garden.oval((72.02,-z,hem(z)-.17),(.88,.88,.42),'70b939',8,4)
    mill((77.4,-45.5,20),.78,.08)
    # Palace island and the connected switchback hills. No decorative road rings.
    for k in range(4):
        r=20-k*4
        cliff(113,-86,9+8.7*k,r,r,-.5 if not k else 7+8.7*(k-1))
    tower((113,-86,35),1.22)
    for k in range(6):
        a=tau*k/6
        tower((113+5.1*cos(a),-86+5.1*sin(a),35),.57,'ff5182' if k%2 else '62bef9')
    for x,z,h,r in [(60,-39,32,10),(15,-4,23,19),(-35,-35,27,13),(-13,34,15,11),
                      (176,3,46,13),(182,99,34,15),(134,-59,39,16),(-3,-93,32,14),
                      (105,-29,21,12),(34,32,14,9),(101,139,18,10),(-85,43,14,12)]:
        cliff(x,-z,h*.56,r,r,far=True)
        cliff(x,-z,h,r*.66,r*.63,h*.51)
        tower((x,-z,h),.8,'66c1ff' if x%2 else 'fc6091')
        mill((x-r*.72,-z,h*.55),.65,.2)
    for s in (121,156,191,221,254,286,346,386,475,546,682,783,825):
        for side in (1,-1):
            p=at(idx(s),side*13.6)
            if clear(p+up*15,12.45):
                cliff(p.x,p.y,p.z,4.47,4.47,far=True)
                if s%2:
                    mill(p,.78,s*.77)
                else:
                    tower(p,.82)
                break
