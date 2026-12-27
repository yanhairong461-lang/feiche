"""Seated driver contours, coach trim and a soft baked visibility field."""
from form import *
from mathutils.bvhtree import BVHTree

def contour(w,b,head):
    h=w.head
    for s in signs:
        if w.i==0:
            # Pointed overlapping scutes, behind the cheek and down the neck.
            for j in range(3):
                for k in range(3-j):
                    angle=.45+.27*k+.1*j
                    z=h+.108-.092*j
                    r=.347-.011*abs(j-1)
                    x,y=r*cos(angle),r*sin(angle)
                    sweep(head,[(s*x,y,z,.047),(s*(x+.024),y+.035,z-.022,.052),
                                (s*(x+.018),y+.107,z-.091,.003)],'scarlet' if k%2 else 'ruby',7)
            sweep(head,[(s*.14,.219,h+.119,.094),(s*.178,.376,h+.142,.076),
                        (s*.215,.486,h+.189,.049),(s*.24,.567,h+.273,.003)],'ember')
            tube(b,[(s*.297,1.446,.426),(s*.31,1.455,.712),(s*.266,1.446,.889),
                    (s*.192,1.436,.956),(0,1.434,.965)],.024,'chrome',8)
            ring(b,(s*.653,1.486,.751),Y,.136,.022,'chrome',24)
            ring(b,(s*.327,1.519,.304),Y,.103,.015,'chrome',20)
            tube(b,[(s*.435,.6,1.114),(s*.452,.887,1.122),(s*.442,1.195,1.016),
                    (s*.415,1.34,.865),(s*.383,1.382,.597)],.009,'ember')
        elif w.i==1:
            # Helmet shell gasket, separate motor housing and illuminated shoulder hubs.
            line=[]
            for j in range(17):
                t=j*pi/16
                line.append((s*.433*sin(t),.015,h+.403*cos(t)))
            tube(head,line,.009,'gun',5)
            ring(head,(s*.454,.011,h),X,.118,.009,'metal')
            arm=w.parts['arm_'+('l' if s>0 else 'r')]
            oval(arm,(s*.254,.021,w.shoulder),(.094,.098,.101),'pearl',12,7)
            disk(arm,(s*.34,.02,w.shoulder),X,.058,.028,'teal',12)
            tube(b,[(s*.525,1.423,.612),(s*.703,1.376,.639),(s*.848,1.22,.721)],.022,'metal')
            ring(b,(s*.526,1.454,.476),Y,.088,.019,'teal',20)
        elif w.i==2:
            for j in range(3):
                sweep(head,[(s*.167,.153,h+.11-j*.082,.104),(s*.267,.304,h+.162-j*.083,.082),
                       (s*.344,.476,h+.214-j*.078,.051),(s*.382,.59,h+.33-j*.109,.003)],'yellow' if j==0 else 'taxi',9)
            tube(b,[(s*.447,1.243,.516),(s*.604,1.245,.634),(s*.769,1.242,.643)],.042,'gun')
            ring(b,(s*.469,-1.499,.967),Y,.124,.019,'taxi')
        elif w.i==3:
            for j in range(3):
                t=.53+j*.36
                oval(head,(s*.429*cos(t),.389*sin(t),h+.112-j*.101),(.057,.052,.055),'lavender',8,5)
            tube(b,[(s*.248,1.296,.953),(s*.455,1.186,.961),(s*.661,1.021,.966)],.012,'lavender')
            ring(b,(s*.522,1.298,.717),Y,.082,.018,'lavender',18)
        elif w.i==4:
            for j in range(3):
                v=V((s*(.11+.073*j),.338-j*.024,h+.052+j*.025))
                sweep(head,[(*v,.047),(*(v+V((.031*s,.025,.059))),.053),
                            (*(v+V((.087*s,.055,.137))),.003)],'lime' if j==1 else 'leaf',6)
            for y in (-1.571,1.541):
                b.block((s*.464,y,.585),(.112,.126,.269),.034,'metal')
            tube(b,[(s*.425,1.47,.736),(s*.434,1.469,1.15),(0,1.468,1.15)],.019,'leaf')
        else:
            for j in range(3):
                sweep(head,[(s*.128,.115,h+.159-j*.088,.11),(s*.202,.344,h+.129-j*.099,.098),
                      (s*.249,.552,h+.158-j*.096,.057),(s*.261,.672,h+.229-j*.099,.005)],'marine' if j%2 else 'aqua',10)
                tube(head,[(s*.28,.281,h+.149-j*.09),(s*.306,.403,h+.142-j*.08),
                           (s*.289,.524,h+.174-j*.089)],.009,'cyan',5)
            tube(b,[(s*.193,1.456,.73),(s*.453,1.453,.738),(s*.706,1.367,.768)],.024,'navy')
            tube(b,[(s*.352,1.301,.891),(s*.513,1.249,.967),(s*.696,1.116,1.078)],.018,'aqua')
    if w.i==5:
        # Swept, cambered foil spanning the two existing tips.
        rows=[]
        for j in range(19):
            t=2*j/18-1
            z=1.184+.211*t*t
            y=1.294-.096*(1-t*t)
            rows.append([(.738*t,y+u,z+v) for u,v in [(-.126,0),(-.072,.043),(.08,.034),(.101,.019),(.045,-.013),(-.086,-.021)]])
        b.surface(rows,lambda j,k:'aqua' if k==1 else 'marine',True,True,True)

def occlusion(objects):
    bpy.context.view_layer.update()
    vertices=[]
    faces=[]
    for o in objects:
        offset=len(vertices)
        vertices.extend(o.matrix_world@v.co for v in o.data.vertices)
        faces.extend(tuple(offset+i for i in f.vertices) for f in o.data.polygons)
    tree=BVHTree.FromPolygons(vertices,faces)
    # Fibonacci hemisphere in each vertex's local tangent frame.
    rays=[]
    for j in range(12):
        z=sqrt((j+.5)/12)
        r=sqrt(1-z*z)
        rays.append((r*cos(j*2.4),r*sin(j*2.4),z))
    for o in objects:
        if o.name in ('running_lights','brake_lights','smile') or o.name.startswith('wheel_') and o.name.endswith('_r'):continue
        mesh=o.data
        attr=mesh.color_attributes.new(name='visibility',type='BYTE_COLOR',domain='POINT')
        mesh.color_attributes.active_color=attr
        rotation=o.matrix_world.to_3x3()
        for vertex in mesh.vertices:
            n=(rotation@vertex.normal).normalized()
            tangent=n.orthogonal().normalized()
            bitangent=n.cross(tangent)
            p=o.matrix_world@vertex.co+n*.006
            blocked=0
            for x,y,z in rays:
                d=tree.ray_cast(p,tangent*x+bitangent*y+n*z,.39)[3]
                if d is not None:blocked+=1-d/.39
            lum=max(.43,1-.046*blocked)
            if o.name in ('eyes','helmet'):lum=max(.69,lum)
            if o.name.startswith('wheel_'):lum=max(.75,lum)
            attr.data[vertex.index].color=(lum,lum**.94,lum**.83,1)
