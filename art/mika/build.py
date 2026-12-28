import sys
from pathlib import Path
sys.dont_write_bytecode=True
sys.path.insert(0,str(Path(__file__).parent))
from cut import cache,io,here,bpy,V,Matrix,bmesh
from form import loft,finish,X,Y,Z,pi,pack,HERE
from polish import occlusion
from mathutils import Quaternion
import json
assets=here.parents[1]/'web/dist/assets/pilot'
budget={'helmet':(2900,1720),'pilot':(1840,1220),'arm_l':(1020,610),'hub':(510,225),'steering':(688,385),'coachwork':(6630,3830),'brake_lights':(364,191),'seat':(1020,560)}
def material(k):
    finish.TEX=HERE/'textures'
    m=finish.materials()['coach']
    m.name='mika_'+k
    nodes=m.node_tree.nodes
    for n in nodes:
        if n.type=='TEX_IMAGE':
            path=here/k/(Path(n.image.filepath).stem+'.jpg')
            n.image=bpy.data.images.load(str(path))
            if 'base_color' not in path.name:n.image.colorspace_settings.name='Non-Color'
        if n.type=='NORMAL_MAP':n.inputs[0].default_value=.58
    glow=nodes.new('ShaderNodeTexImage')
    glow.location=(-810,-540)
    glow.image=bpy.data.images.load(str(here/k/'glow.jpg'))
    bsdf=nodes.get('Principled BSDF')
    m.node_tree.links.new(glow.outputs[0],bsdf.inputs['Emission Color'])
    bsdf.inputs['Emission Strength'].default_value=1.5 if k=='driver' else .85
    return m
def reduce(o,l):
    if l==2:return
    mod=o.modifiers.new('Curvature budget','DECIMATE')
    mod.ratio=budget[o.name][l]/len(o.data.polygons)
    mod.use_collapse_triangulate=True
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.modifier_apply(modifier=mod.name)
def wheels(hub,mat,l):
    # Reprofile the tread and attach the original textured luminous hub.
    w=loft.Workshop([1,2,0][l],{'coach':mat})
    loft.uv=lambda k,*args:({'tread':.155,'rim':.5,'dark':.84}[k],.03125)
    tire=w.part('profile','coach',(0,0,0),True)
    tire.turn((0,0,0),X,[(-.168,.235),(-.166,.304),(-.155,.353),(-.128,.383),(-.082,.398),(.102,.398),(.151,.387),(.184,.352),(.198,.302),(.195,.282),(.165,.264),(.105,.239)],lambda j,i:'tread' if j<9 else 'dark',w.n(80,24,16),False,1,Z)
    tire.turn((0,0,0),X,[(-.166,.25),(-.155,.25)],'dark',w.n(48,16,10))
    for i in range(3):
        t=-.067+.067*i
        tire.turn((0,0,0),X,[(t-.006,.397),(t,.398),(t+.006,.397)],'dark',w.n(64,24,16),False,1,Z)
    wheel=w.finish()[0]
    wheel.data.uv_layers.active.name=hub.data.uv_layers.active.name
    bpy.ops.object.select_all(action='DESELECT')
    wheel.select_set(True);hub.select_set(True)
    bpy.context.view_layer.objects.active=wheel
    bpy.ops.object.join()
    result=[]
    for axle,y in [('front',-.873),('back',.85)]:
        for side,sign in [('l',1),('r',-1)]:
            o=wheel.copy()
            o.name='wheel_'+axle+'_'+side
            o.location=(sign*.848,y,.398)
            if sign<0:o.rotation_euler.z=pi
            bpy.context.collection.objects.link(o)
            result.append(o)
    bpy.data.objects.remove(wheel,do_unlink=True)
    return result
def fit_clearance(o):
    if o.name=='coachwork':
        for v in o.data.vertices:
            x,y,z=v.co
            # Reserve the swept volume of the turning tread inside the original arch.
            if abs(x)<.493 or abs(y+.873)>.61:continue
            dy,dz=y+.873,z-.398
            radius=(dy*dy+dz*dz)**.5
            if .30<radius<.61:
                factor=max(radius,.461+.67*(radius-.393))/radius
                v.co.y=-.873+dy*factor
                v.co.z=.398+dz*factor
    if o.name=='pilot':
        for v in o.data.vertices:
            x,y,z=o.location+v.co
            blend=max(0,min(1,(.752-z)/.184))
            v.co.y+=blend*(-.322+.33*(y+.30)-y)
            v.co.x*=1-.15*blend
            v.co.z+=blend*.080
    o.data.update()
def cabin(o,mat,l):
    w=loft.Workshop([1,2,0][l],{'coach':mat})
    loft.uv=lambda k,*args:(.5 if k=='alloy' else .155,.03125)
    p=w.part('support','coach',(0,0,0),True)
    if o.name=='seat':
        p.turn((0,.103,0),Z,[(.503,.237,.173),(.62,.271,.181),(.696,.264,.18),(.729,.24,.161),(.741 if l==1 else .749,.206,.14)],'pad',w.n(44,16,10),True,.66,X)
    else:
        p.turn((0,-.401,1.183),(0,-.68,-.75),[(0,.057),(.055,.058),(.067,.041),(.236,.041),(.251,.069),(.336,.077)],lambda j,i:'alloy' if j==2 else 'pad',w.n(36,12,8))
    f=w.finish()[0]
    f.data.uv_layers.active.name=o.data.uv_layers.active.name
    bpy.ops.object.select_all(action='DESELECT')
    f.select_set(True);o.select_set(True)
    bpy.context.view_layer.objects.active=o
    bpy.ops.object.join()
def assemble(l):
    io.clean()
    with bpy.data.libraries.load(str(cache)) as (_,dst):dst.objects=list(budget)
    skin=material('driver')
    metal=material('kart')
    driver=[];kart=[]
    for o in dst.objects:
        bpy.context.collection.objects.link(o)
        role=o.name in ['helmet','arm_l','pilot']
        o.data.materials.append(skin if role else metal)
        reduce(o,l)
        fit_clearance(o)
        if o.name in ['seat','coachwork']:cabin(o,metal,l)
        if role:
            uv=o.data.uv_layers.active.data
            for f in o.data.polygons:
                display=o.name=='helmet' and f.center.y<-.30
                for idx in f.loop_indices:
                    if display:
                        x,y,z=o.data.vertices[o.data.loops[idx].vertex_index].co
                        uv[idx].uv=((704+320*(x/2.12+.218)/.44)/1024,1-(100+256*(.191-z/2.12)/.41)/1024)
                    else:
                        uv[idx].uv.x*=704/1024
        o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons))
        if o.name=='hub':continue
        if o.name=='brake_lights':
            o.data.materials[0]=metal.copy()
            o.data.materials[0].name='tail_signal'
        if o.name=='arm_l':
            # Short bearing between the shoulder socket and the articulated upper arm.
            w=loft.Workshop([1,2,0][l],{'coach':skin})
            loft.uv=lambda k,*args:(.5 if k=='metal' else .155,.03125)
            joint=w.part('bearing','coach',o.location,True)
            axis=V((.42,-.57,-.71)).normalized()
            joint.turn(o.location,axis,[(-.073,.062),(-.032,.082),(.002,.087),(.026,.079),(.042,.063),(.081,.054),(.144,.051)],lambda j,i:'metal' if j in [1,3] else 'black',w.n(36,12,8))
            sleeve=w.finish()[0]
            sleeve.data.uv_layers.active.name=o.data.uv_layers.active.name
            bpy.context.view_layer.update()
            bpy.ops.object.select_all(action='DESELECT')
            sleeve.select_set(True);o.select_set(True)
            bpy.context.view_layer.objects.active=o
            bpy.ops.object.join()
            right=o.copy();right.name='arm_r';right.data=o.data.copy()
            right.location.x*=-1
            for p in right.data.vertices:p.co.x*=-1
            right.data.flip_normals()
            bpy.context.collection.objects.link(right)
            driver.append(right)
        (driver if role else kart).append(o)
    kart.extend(wheels(bpy.data.objects['hub'],metal,l))
    bpy.context.view_layer.update()
    return driver,kart
def checkviews(label):
    io.studio(520,468,16)
    for j,v in enumerate(io.angles+[(.7,1,.37),(0,-.01,1)]):
        io.snap(label+str(j),v,3.65,(0,0,1.14))
if __name__=='__main__':
    assemble(0)
    checkviews('fit')
