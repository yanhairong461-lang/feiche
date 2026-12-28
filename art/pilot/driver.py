import sculpt
from form import *
from inspect_models import base
def skin():
    # Reuse the project's glTF ORM wiring, replace the images in this material only.
    finish.TEX=HERE/'textures'
    m=finish.materials()['coach'];m.name='pilot_hide'
    for n in m.node_tree.nodes:
        if n.type=='TEX_IMAGE':
            path=base/'skin'/(Path(n.image.filepath).stem+'.jpg')
            n.image=bpy.data.images.load(str(path))
            if 'base_color' not in path.name:n.image.colorspace_settings.name='Non-Color'
        if n.type=='NORMAL_MAP':n.inputs[0].default_value=.64
    return m
def build(level):
    mat=skin()
    w=loft.Workshop(level,{'coach':mat})
    loft.uv=lambda k,*args:({'ruby':.125,'belly':.375,'ember':.625,'claw':.736}[k],.03125)
    b=part(w,'pilot',(0,.127,.842))
    # Seated taper with a broad chest and a narrower throat.
    sections=[(.842,.084,.148,.12),(.884,.074,.218,.16),(1.02,.06,.238,.207),(1.19,.055,.212,.198),(1.326,.059,.239,.157),(1.39,.062,.205,.143),(1.457,.051,.145,.123),(1.55,.026,.133,.123),(1.628,.016,.152,.133)]
    rows=[]
    if not level:sections=loft.path(sections,4)
    count=w.n(40,16,12)
    for z,y,r,d in sections:
        rows.append([(r*sin(t),y-d*cos(t),z-.01*cos(t)) for t in [tau*j/count for j in range(count)]])
    b.surface(rows,lambda j,i:'belly' if min(i,count-i-1)<count*.125 else 'ruby',True,True)
    for s in signs:
        sweep(b,[(s*.115,.057,.959,.102),(s*.153,-.139,.99,.102),(s*.171,-.241,.976,.098),(s*.166,-.326,.784,.064),(s*.166,-.392,.769,.071)],'ruby',8)
        for i in [-1,0,1]:
            sweep(b,[(s*.166+.039*i,-.407,.775,.028),(s*.166+.04*i,-.467+.012*abs(i),.753,.009)],'claw',6)
        a=V((s*.203,.031,1.358));g=V((s*.223,-.373,1.245))
        arm=part(w,'arm_'+('l' if s>0 else 'r'),a)
        sweep(arm,[(*(a-Y*.008),.078),(*(a+.034*X*s-Y*.06-Z*.034),.101),(s*.291,-.12,1.21,.081),(s*.297,-.181,1.187,.077),(s*.281,-.236,1.201,.087),(s*.25,-.308,1.23,.066),(*g,.074)],'ruby',10)
        # Rounded knuckles curl around the outer edge of the wheel.
        for j in [-1,0,1]:
            v=g+Z*(j*.043)
            sweep(arm,[(*(v+X*s*.047+Y*.035),.034),(*(v+X*s*.059-Y*.026),.035),(*(v+X*s*.017-Y*.065),.032),(*(v-X*s*.023-Y*.051),.023)],'ruby',6)
        sweep(arm,[(*(g+Y*.042),.046),(*(g-X*s*.034+Z*.044),.036),(*(g-X*s*.038+Z*.057-Y*.037),.026)],'ruby',7)
    fangs=part(w,'ivory',(0,.012,1.913))
    for s in signs:
        sweep(fangs,[(s*.107,-.39,1.72,.029),(s*.104,-.392,1.689,.027),(s*.097,-.386,1.654,.008)],'claw',8)
    # Curl tail forwards in the side pocket, below the elbow.
    tail=part(w,'tail',(0,.195,.949))
    sweep(tail,[(0,.187,.957,.076),(.164,.202,.943,.068),(.275,.159,.934,.058),(.321,.071,.931,.05),(.323,-.08,.924,.045),(.314,-.185,.921,.025),(.292,-.235,.961,.005)],'ruby')
    for j in range(3):
        y=.106-.074*j
        sweep(tail,[(.313,y,.958,.024),(.331,y-.022,1.009-.01*j,.004)],'ember',6)
    parts=w.finish()+sculpt.shape(mat,level)
    for o in parts:
        if o.name in ('helmet','ivory'):
            o.location.y-=.036
            o.location.z+=.035
        if o.name.startswith('wing_'):
            for v in o.data.vertices:
                d=abs(v.co.x)
                v.co.y+=.178*min(1,d/.188)
                v.co.z-=max(0,v.co.z)*.42*max(0,1-d/.435)
                v.co.z+=.031*min(1,d/.224)
            o.data.update()
    return parts
