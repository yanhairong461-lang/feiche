"""Build P1 variants in Blender 5.3. Run in background with --python-exit-code 1."""
from pathlib import Path
from math import sin, cos, pi, tau, radians, copysign
from random import Random
from functools import lru_cache

import bpy
import bmesh
import json
import struct
import sys
import numpy as np
from mathutils import Vector as V, Matrix
from mathutils.bvhtree import BVHTree

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'web/dist/assets'
OUT.mkdir(parents=True, exist_ok=True)
if __name__ == '__main__' and '--replace' not in sys.argv:
    output_dir=HERE.parent/'mountain' if '--mountain' in sys.argv else HERE
    for model in (('windmill_mountain',) if '--mountain' in sys.argv else ('huobao_p1','windmill_p1')):
        if (output_dir/(model+'.blend')).exists() or (OUT/(model+'.glb')).exists():
            raise FileExistsError('Archive any hand edits first. Pass -- --replace to rebuild generated assets.')
Z = V((0,0,1))
X = V((1,0,0))
Y = V((0,1,0))
red, ruby, wine = 'f22028','bf1026','791530'
orange, amber, cream = 'ff7031','ffbc32','fff1bd'
silver, rubber, dark = 'd4e4fa','272338','22182d'
white, sea, aqua = 'ffffff','0769b6','13deff'
rose, peach, sky = 'ff438a','ffa47c','52ceff'
rng = Random(486)

def radial(a):
    return X*cos(a)+Y*sin(a)

def power(x,p):
    return copysign(abs(x)**p,x)

@lru_cache(None)
def tint(hex_color):
    return tuple(v/255 for v in bytes.fromhex(hex_color))+(1,)

def material(name):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    shader = mat.node_tree.nodes.get('Principled BSDF')
    colors = mat.node_tree.nodes.new('ShaderNodeVertexColor')
    colors.layer_name = 'paint'
    mat.node_tree.links.new(colors.outputs['Color'],shader.inputs['Base Color'])
    rough,metal = {'chrome':(.16,.91),'lacquer':(.235,.34),'skin':(.51,0),
                   'tiles':(.31,.12),'water':(.24,0)}.get(name,(.78,0))
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if name=='lacquer':
        shader.inputs['Coat Weight'].default_value = .9
        shader.inputs['Coat Roughness'].default_value = .14
    if name=='lights':
        mat.node_tree.links.new(colors.outputs['Color'],shader.inputs['Emission Color'])
        shader.inputs['Emission Strength'].default_value = .61
    return mat


class Mesh:
    def __init__(self,name,finish='satin'):
        self.name = name
        self.finish = finish
        self.points, self.faces, self.colors = [],[],[]
        self.transform = Matrix.Identity(4)

    def add(self,pts,faces,col):
        base = len(self.points)
        self.points.extend(self.transform @ V(p) for p in pts)
        self.faces.extend(tuple(base+i for i in f) for f in faces)
        self.colors.extend([col]*len(pts) if isinstance(col,str) else col)

    def quad(self,a,b,c,d,col):
        self.add([a,b,c,d],[(0,1,2,3)],col)

    def loft(self,rings,col,cap=True):
        n = len(rings[0])
        faces = []
        for j in range(len(rings)-1):
            for i in range(n):
                a,b = j*n+i,j*n+(i+1)%n
                faces.append((a,b,b+n,a+n))
        if cap:
            faces.extend([tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))])
        self.add([p for row in rings for p in row],faces,col)

    def oval(self,p,size,col,n=12,m=8,shape=1,rot=0):
        rx,ry,rz = size
        rings = []
        for j in range(m+1):
            a = (j/m-.5)*(pi-.015)
            r = power(cos(a),shape)
            row = []
            for i in range(n):
                u = tau*i/n
                x,y = rx*r*power(cos(u),shape),ry*r*power(sin(u),shape)
                row.append(V(p)+V((x*cos(rot)-y*sin(rot),x*sin(rot)+y*cos(rot),rz*power(sin(a),shape))))
            rings.append(row)
        self.loft(rings,col)

    def tube(self,pts,r,col,n=8,loop=False):
        pts = list(map(V,pts))
        rings = []
        for i,p in enumerate(pts):
            prev = pts[i-1] if i or loop else p
            nxt = pts[(i+1)%len(pts)] if loop or i+1<len(pts) else p
            axis = (nxt-prev).normalized()
            if not i:
                u = axis.orthogonal().normalized()
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            size = r[i] if isinstance(r,list) else r
            rings.append([p+size*(cos(tau*k/n)*u+sin(tau*k/n)*v) for k in range(n)])
        if loop:
            rings.append(rings[0])
        self.loft(rings,col,not loop)

    def spin(self,p,profile,col,n=20):
        self.loft([[V(p)+Z*h+radial(tau*i/n)*r for i in range(n)] for h,r in profile],col)

    def build(self,location=(0,0,0),parent=None,smooth=True):
        data = bpy.data.meshes.new(self.name)
        data.from_pydata(self.points,[],self.faces)
        data.update()
        assert not data.validate(), self.name
        data.polygons.foreach_set('use_smooth',[smooth]*len(data.polygons))
        attr = data.color_attributes.new(name='paint',type='BYTE_COLOR',domain='POINT')
        attr.data.foreach_set('color_srgb',[v for c in self.colors for v in tint(c)])
        data.materials.append(material(self.finish))
        obj = bpy.data.objects.new(self.name,data)
        bpy.context.scene.collection.objects.link(obj)
        obj.parent = parent
        obj.location = location
        return obj


def pack_colors(path):
    """Use normalized RGBA8 for Blender's standalone float vertex color streams."""
    blob = path.read_bytes()
    length = struct.unpack_from('<I',blob,12)[0]
    doc = json.loads(blob[20:20+length])
    binary = memoryview(blob)[28+length:]
    colors = set()
    for mesh in doc['meshes']:
        for prim in mesh['primitives']:
            colors.add(prim['attributes']['COLOR_0'])
    streams = {}
    for index in colors:
        acc = doc['accessors'][index]
        if acc['componentType'] != 5126:
            continue
        view = doc['bufferViews'][acc['bufferView']]
        channels = {'VEC3':3,'VEC4':4}[acc['type']]
        assert not acc.get('byteOffset') and view['byteLength']==acc['count']*channels*4
        start = view.get('byteOffset',0)
        floats = np.frombuffer(binary[start:start+view['byteLength']],'<f4').reshape(-1,channels)
        rgba = np.full((len(floats),4),255,dtype=np.uint8)
        rgba[:,:channels] = np.rint(floats.clip(0,1)*255)
        streams[acc['bufferView']] = rgba.tobytes()
        acc.update(componentType=5121,normalized=True,type='VEC4')
    output = bytearray()
    for i,view in enumerate(doc['bufferViews']):
        offset = view.get('byteOffset',0)
        data = streams.get(i,binary[offset:offset+view['byteLength']])
        view.update(byteOffset=len(output),byteLength=len(data))
        output.extend(data)
        output.extend(bytes(-len(output)%4))
    doc['buffers'][0]['byteLength'] = len(output)
    meta = json.dumps(doc,separators=(',',':')).encode()
    meta += b' '*(-len(meta)%4)
    header = struct.pack('<4sIII4s',b'glTF',2,28+len(meta)+len(output),len(meta),b'JSON')
    path.write_bytes(header+meta+struct.pack('<I4s',len(output),b'BIN\0')+output)


def ambient_occlusion(objects,car):
    """Bake short-range, cosine-weighted occlusion into the existing color layer."""
    bpy.context.view_layer.update()
    vertices,faces = [],[]
    parts = []
    for obj in objects:
        if obj.name.startswith(('petals_', 'Ocean_', 'twin_falls')):
            continue
        data = obj.data
        start = len(vertices)
        vertices.extend(obj.matrix_world @ v.co for v in data.vertices)
        faces.extend(tuple(i+start for i in f.vertices) for f in data.polygons)
        if data.color_attributes and not obj.name.startswith(('Road_Surface','twin_lamps')):
            parts.append((obj,start))
    tree = BVHTree.FromPolygons(vertices,faces)
    count = 18 if car else 14
    # First bounce: sample the albedo of the surface visible along each ray.
    albedo = np.full((len(vertices),3),.2,np.float32)
    for obj,start in parts:
        data = obj.data.color_attributes[0]
        if data.domain == 'POINT':
            rgba = np.empty((len(data.data),4),np.float32)
            data.data.foreach_get('color',rgba.ravel())
            albedo[start:start+len(rgba)] = rgba[:,:3]
    samples = []
    for i in range(count):
        f = (i+.5)/count
        samples.append(radial(i*2.399963)*f**.5 + Z*(1-f)**.5)
    distance = .41 if car else 5.2
    for obj,start in parts:
        mesh = obj.data
        attr = mesh.color_attributes[0]
        if attr.domain!='POINT':
            continue
        rotation = obj.matrix_world.to_quaternion()
        colors = np.empty((len(attr.data),4),np.float32)
        attr.data.foreach_get('color',colors.ravel())
        for v in mesh.vertices:
            n = rotation @ v.normal
            if n.length < .5:
                continue
            origin = vertices[start+v.index]+n*(.004 if car else .035)
            orient = Z.rotation_difference(n)
            occlusion = 0
            bounce = np.zeros(3,np.float32)
            for ray in samples:
                _,_,index,hit = tree.ray_cast(origin,orient @ ray,distance)
                if hit is not None:
                    weight = 1-hit/distance
                    occlusion += weight
                    bounce += albedo[faces[index][0]]*weight
            shade = min(.76,occlusion*.96/count)
            colors[v.index,:3] *= (1-shade,1-shade*.94,1-shade*.8)
            colors[v.index,:3] *= 1+bounce*(.88/count)
        attr.data.foreach_set('color',colors.ravel())


def save(name,objects):
    ambient_occlusion(objects,name=='huobao_p1')
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(name+'.blend')),compress=True)
    if name=='huobao_p1':
        for obj in objects:
            if obj.name.startswith(('wing_','wheel_','iris')):
                continue
            mod = obj.modifiers.new('web_lod','DECIMATE')
            mod.ratio = {'scarlet_body':.39,'huobao_head':.38,'huobao':.27,
                         'polished_trim':.24,'leather':.20}.get(obj.name,.22)
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
        for end in ('front','back'):
            left = bpy.data.objects['wheel_'+end+'_l']
            right = bpy.data.objects['wheel_'+end+'_r']
            right.data = left.data
            right.rotation_euler.z = pi
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),use_selection=True,
                               export_yup=True,export_texcoords=False,export_animations=False)
    pack_colors(OUT/(name+'.glb'))
    print('EXPORTED',name,len(objects),flush=True)


def roadster():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    paint = Mesh('scarlet_body','lacquer')
    chrome = Mesh('polished_trim','chrome')
    cabin = Mesh('leather')
    light = Mesh('twin_lamps','lights')
    paint.oval((0,.04,.56),(.71,1.49,.394),red,32,16,.54)
    paint.oval((0,-.88,.86),(.59,.65,.27),ruby,24,10,.66)
    paint.oval((0,1,.79),(.62,.53,.285),'e30e21',28,14,.76)
    cabin.oval((0,.04,.954),(.552,.633,.104),dark,32,8,.64)
    cabin.oval((0,.43,.977),(.398,.122,.222),'3c2132',20,10,.66)
    cabin.tube([(-.37,.47,1.09),(-.317,.522,1.178),(-.207,.545,1.204),(0,.554,1.211),
                (.207,.545,1.204),(.317,.522,1.178),(.37,.47,1.09)],.027,'632c28',8)
    for i in range(-3,4):
        cabin.oval((i*.093,.503,1.045),(.059,.061,.14),'793737',10,6,.6)
    for s in (-1,1):
        cabin.oval((s*.35,.251,1.046),(.081,.25,.113),'482139',12,8,.66)
        chrome.tube([(s*.19,-.39,1.14),(0,-.41,1.085)],.019,silver,6)
    for i in range(-1,2):
        chrome.oval((i*.16,-.518,1.09),(.072,.036,.066),silver,10,6)
        cabin.oval((i*.16,-.493,1.09),(.058,.027,.052),dark,10,6)
    rim = [(.555*power(cos(i*tau/48),.7),.042+.64*power(sin(i*tau/48),.71),1.004+.044*sin(i*tau/48)**2) for i in range(48)]
    chrome.tube(rim,.026,silver,8,True)
    chrome.oval((0,1.527,.416),(.939,.095,.099),silver,28,10,.58)
    chrome.oval((0,-1.504,.404),(.76,.084,.073),silver,24,8,.6)
    for side in [-1,1]:
        chrome.oval((0,side*1.512,.717),(.309,.069,.269),silver,24,12,.66)
        cabin.oval((0,side*1.55,.718),(.262,.049,.225),dark,24,12,.63)
        for i in range(-2,3):
            chrome.oval((0,side*1.603,.71+i*.071),(.253-.01*i*i,.016,.014),silver,12,4,.6)
        paint.oval((side*.679,.969,.651),(.311,.646,.415),'ee1027',28,16,.81)
        paint.tube([(side*.465,1.444,.861),(side*.462,1.33,.933),
                    (side*.46,1.19,.973),(side*.46,.94,.985),(side*.462,.69,.962)],.01,wine,6)
        paint.oval((side*.677,-.99,.633),(.267,.566,.36),red,24,12,.75)
        chrome.tube([(side*.77,-.67,.30),(side*.79,.68,.30)],.054,silver)
        for y in [-1,1]:
            x = side*.652
            chrome.oval((x,y*1.525,.73),(.186,.088,.185),silver,20,12)
            paint.oval((x,y*1.576,.73),(.151,.075,.151),ruby if y>0 else amber,20,10)
            light.oval((x,y*1.622,.73),(.112,.045,.11),'ff4a09' if y>0 else cream,16,8)
            light.oval((x,y*1.662,.73),(.067,.022,.068),'ffb529',12,8)
        chrome.tube([(side*.365,1.24,.265),(side*.365,1.73,.265)],.126,silver,16)
        cabin.tube([(side*.365,1.724,.265),(side*.365,1.744,.265)],.095,dark,16)
        chrome.tube([(side*.58,-.36,.923),(side*.838,-.41,1.137)],.022,silver)
        paint.oval((side*.838,-.413,1.14),(.112,.071,.088),ruby)
        chrome.oval((side*.838,-.355,1.14),(.093,.02,.069),silver)
        for j in range(3):
            paint.tube([(side*.707,-.65,.57),(side*.724,-.30,.56+j*.106),
                        (side*.712,-.06,.53+j*.119),(side*.707,.38-j*.115,.71+j*.086)],
                       [.107,.075,.052,.003],amber)
    cabin.tube([(0,-.57,.925),(0,-.32,1.181)],.038,dark)
    cabin.tube([(.218*cos(tau*i/24),-.317+.064*sin(tau*i/24),1.19+.192*sin(tau*i/24))
                for i in range(24)],.032,dark,8,True)
    objects = [part.build() for part in (paint,cabin,chrome,light)]
    for y in (-1,1):
        for side in (-1,1):
            front = y<0
            wheel = Mesh('wheel_'+('front' if front else 'back')+('_l' if side>0 else '_r'),'skin')
            radius = .355 if front else .401
            # Revolve the tyre cross section about the axle, with a recessed alloy rim.
            wheel.transform = Matrix.Rotation(side*pi/2,4,'Y')
            profile = [(-.17,.74),(-.17,.89),(-.122,.99),(-.089,1),(.091,1),
                       (.13,.983),(.171,.91),(.177,.75),(.159,.67)]
            wheel.spin(V(),[(x,r*radius) for x,r in profile],rubber,24)
            wheel.spin(V(),[(.158,.7*radius),(.187,.688*radius),(.19,.6*radius)],silver,20)
            wheel.spin(V(),[(.189,.59*radius),(.191,.58*radius)],dark,20)
            wheel.spin(V(),[(.19,.102),(.222,.094),(.225,.053)],red,14)
            wheel.spin(V(),[(.223,.053),(.232,.046)],amber,10)
            wheel.transform = Matrix.Identity(4)
            for a in range(8):
                d = V((0,sin(a*pi/4),cos(a*pi/4)))
                wheel.tube([side*.205*X+d*.08,side*.201*X+d*(radius*.606)],.017,silver,5)
            objects.append(wheel.build((side*.876,y*1.008,radius)))
    dragon = Mesh('huobao','skin')
    dragon.oval((0,.062,1.279),(.314,.264,.443),red,20,12)
    dragon.oval((0,.033,1.5),(.245,.237,.291),'ed3023',18,10)
    dragon.oval((0,-.095,1.264),(.213,.114,.289),'ffa44b')
    for s in (-1,1):
        dragon.tube([(s*.19,.06,1.409),(s*.347,.004,1.326),(s*.31,-.163,1.224),(s*.185,-.326,1.29)],
                    [.114,.119,.091,.074],red,10)
        dragon.oval((s*.19,-.318,1.305),(.091,.086,.105),red)
        for j in range(3):
            dragon.oval((s*(.154+j*.034),-.36,1.365),(.029,.044,.04),ruby,8,5)
        for j in range(3):
            dragon.oval((s*.145,.31,1.14+j*.082),(.059,.023,.059),ruby,8,5)
        # Three scalloped membranes, each framed by a swept spar.
        wing = Mesh('wing_'+('l' if s>0 else 'r'),'skin')
        knuckle = V((s*.288,.103,.241))
        edge = [V((s*x,y,z)) for x,y,z in [(.041,.08,-.089),(.237,.158,-.155),(.486,.236,-.107),(.776,.172,.024)]]
        for j in range(3):
            a,b = edge[j:j+2]
            for u in range(5):
                def sail(f,t):
                    bulge = sin(f*pi)
                    hem = a.lerp(b,f)+Z*.062*bulge
                    return knuckle.lerp(hem,t)+Y*(.061*bulge*sin(t*pi))
                for v in range(3):
                    lo,hi = v/3,(v+1)/3
                    hue = ['da3419','ff7d1f','ffb932','ffda67']
                    wing.quad(sail(u/5,lo),sail(u/5,hi),sail((u+1)/5,hi),sail((u+1)/5,lo),
                              [hue[v],hue[v+1],hue[v+1],hue[v]])
            wing.tube([knuckle,knuckle.lerp(a,.47)+Y*.014,a],[.028,.022,.004],ruby,6)
        wing.tube([V(),knuckle*.74,knuckle,knuckle.lerp(edge[-1],.36)+Z*.043,
                   knuckle.lerp(edge[-1],.7)+Z*.042,edge[-1]],[.054,.046,.042,.036,.023,.004],red)
        wing.tube([knuckle,knuckle+Z*.073-X*s*.014],[.029,.002],cream,6)
        objects.append(wing.build((s*.157,.23,1.382)))
    objects.append(dragon.build())
    head = Mesh('huobao_head','skin')
    head.oval((0,0,.02),(.343,.345,.355),red,24,16)
    head.oval((0,-.209,-.115),(.301,.272,.169),'ffab52',20,12)
    head.oval((0,-.349,-.096),(.275,.219,.103),'531429',20,10)
    head.oval((0,-.439,-.153),(.191,.118,.042),'ff6279',14,8)
    head.oval((0,-.363,.014),(.267,.236,.115),'ff4933',20,12)
    eyes = Mesh('iris','skin')
    for s in (-1,1):
        head.oval((s*.135,-.527,.066),(.037,.038,.019),wine)
        head.tube([(s*.174,-.49,-.063),(s*.168,-.482,-.151)],[.039,.003],cream)
        head.tube([(s*.114,-.526,-.065),(s*.112,-.52,-.118)],[.022,.002],cream,8)
        eyes.oval((s*.208,-.247,0),(.11,.091,.132),white,12,8)
        eyes.oval((s*.237,-.303,-.005),(.075,.057,.096),'703321',10,6)
        eyes.oval((s*.245,-.319,.001),(.064,.053,.083),'210e23',10,6)
        eyes.oval((s*.273,-.357,.036),(.023,.02,.026),white,7,4)
        head.tube([(s*.09,-.332,.212),(s*.183,-.294,.265),(s*.247,-.239,.274),
                   (s*.308,-.162,.232)],[.019,.042,.037,.004],wine)
        # Bent swept-back horn with raised growth rings.
        horn = [V((s*x,y,z)) for x,y,z in [(.206,.04,.224),(.282,.152,.25),
                (.35,.245,.285),(.4,.341,.344),(.418,.397,.432),(.397,.413,.558)]]
        radii = [.103,.099,.086,.066,.043,.003]
        head.tube(horn,radii,'ffb13e',12)
        for k in [1,2,3]:
            d = (horn[k+1]-horn[k-1]).normalized()
            head.tube([horn[k]-d*.012,horn[k],horn[k]+d*.008],
                      [radii[k]+.004,radii[k]+.008,radii[k]],'e99135',10)
        head.tube([horn[-2],horn[-2].lerp(horn[-1],.52)+X*s*.004,horn[-1]],[.045,.023,.002],cream,10)
        head.tube([(s*.251,.04,.02),(s*.359,.165,.06),(s*.459,.264,.147)],[.087,.071,.002],ruby)
        for i in range(3):
            head.oval((s*(.106+i*.059),.306-i*.032,.069-i*.047),(.051,.028,.061),'dc2330',8,6)
    for i in range(5):
        a = i*.52
        head.tube([(0,.24*sin(a),.24*cos(a)),(0,.364*sin(a)+.023,.352*cos(a)),
                   (0,.485*sin(a)+.132,.416*cos(a))],[.11,.083,.004],ruby,10)
    face = head.build((0,.035,1.784))
    objects.extend([face,eyes.build((0,0,.121),face)])
    save('huobao_p1',objects)


def island(mountain=False):
    if mountain:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.context.preferences.filepaths.save_version=0
    else:
        bpy.ops.wm.open_mainfile(filepath=str(HERE.parent/'deluxe_island.blend'),load_ui=False)
    scene = bpy.context.scene
    objects = []
    for obj in list(scene.objects):
        if obj.type!='MESH':
            continue
        if obj.name=='Sky_Clouds':
            bpy.data.objects.remove(obj,do_unlink=True)
            continue
        # Replace the east vista and the first two roadside landmarks only.
        if obj.name.startswith(('Multi_Level','Roadside_')):
            mesh = bmesh.new()
            mesh.from_mesh(obj.data)
            def replaced(p):
                if obj.name.startswith('Multi_Level'):
                    return p.x>63
                return 7<p.x<29 and -62.7<p.y<-48 and p.z>2.9
            bmesh.ops.delete(mesh,geom=[v for v in mesh.verts if replaced(v.co)],context='VERTS')
            mesh.to_mesh(obj.data)
            mesh.free()
        objects.append(obj)
    stone = Mesh('coral_limestone')
    garden = Mesh('hibiscus_gardens')
    tile = Mesh('sunset_palace','tiles')
    falls = Mesh('twin_falls','water')
    road = Mesh('terrace_viaduct')
    foliage = Mesh('tropical_leaves')
    def leaf(base,d,span,width,color):
        side = Z.cross(d).normalized()
        normal = d.cross(side).normalized()
        twist = .48*sin(base.x*3.8+base.y*2.4+d.z)
        # Roll the margins away from the raised midrib. Vines use a shorter profile.
        steps = 3 if mountain and span<=.82 else (7 if span>.65 else 4)
        pts,faces,colors = [],[],[]
        for j in range(steps+1):
            f = j/steps
            blade = max(.018,sin(pi*f)**.77)*(1.15-.34*f)
            curl = Z*(.24*span*sin(pi*f)-.13*span*f*f)
            center = base+d*(span*f)+curl+side*(twist*width*f*f)
            cross = side*cos(twist*f)+normal*sin(twist*f)
            edge = center-normal*(.34*width*blade)-d*(.085*blade)
            pts.extend([edge-cross*(width*blade),center,edge+cross*(width*blade)])
            colors.extend(['1b6035' if j<2 else color,'a6d743' if j else '4d8326',color])
            if j:
                a = (j-1)*3
                faces.extend([(a,a+3,a+4,a+1),(a+1,a+4,a+5,a+2)])
        foliage.add(pts,faces,colors)
        if span>.82:
            for j in range(1,steps):
                a = pts[j*3+1]
                b = pts[(j+1)*3+1]
                w = side*.009*(1-j/(steps+1))
                foliage.quad(a-w+normal*.003,b+normal*.003,b+w+normal*.003,a+w+normal*.003,'d3e568')

    def vine(root,rad,length):
        path = [root+rad*(.07+.24*sin(pi*j/7))+Z*(-j*length/7)+Z.cross(rad)*(.17*sin(1.3*j)) for j in range(8)]
        garden.tube(path,[.065,.062,.055,.046,.036,.03,.022,.009],'436530',4)
        for j,point in enumerate(path):
            side = Z.cross(rad)*(-1 if j%2 else 1)
            leaf(point,(side*.76+rad*.3-Z*.7),.58-j*.041,.19-j*.013,'69b32a')

    def cliff(x,y,h,rx,ry,base=-.5,far=False):
        p = V((x,y,base))
        n = 16 if far else 58
        height = h-base
        local = Random(321+int(37*x+11*y+h))
        edges = []
        for i in range(n):
            a = tau*i/n
            r = .978+.057*sin(5*a+rx)+.029*sin(8*a+ry)+.019*sin(15*a)+local.uniform(-.018,.018)
            edges.append(V((rx*cos(a),ry*sin(a),0))*r)
        # Share each broken seam between the two beds above and below it.
        rings,colors = [],[]
        for f,r,c in [(0,1.1,'565774'),(.17,1.02,'756981'),(.24,.964,'63607a'),
                      (.255,1.009,'b8a3a1'),(.52,.963,'9087a0'),(.547,.93,'6c617a'),
                      (.572,1,'b39a92'),(.81,.99,'a4888b'),(.925,1.01,'83715d'),
                      (.964,1.017,'46873a'),(.994,.976,'91ca27'),(1,.78,'bce24a')]:
            row = []
            for i,e in enumerate(edges):
                a = i*tau/n
                offset = .054*sin(3*a+f*3+x)+.028*sin(8*a+f*5)+.011*cos(14*a+x)
                relief = (.032*sin(a*14+f*5)+.035*cos(a*5+f*9)+.016*sin(a*20-f*17))*min(1,height/6)
                row.append(p+e*(r+relief)+Z*height*(f+offset*min(1,(1-f)*8,f*10)))
            rings.append(row)
            colors.extend([c]*n)
        stone.loft(rings,colors)
        for i,e in enumerate(edges):
            normal = e.normalized()
            if not far and height>5 and i%3==0:
                radius = local.uniform(1.1,2.7)*min(1,rx/10)
                bottom = height*local.uniform(-.02,.61)
                rise = min(height*.91-bottom,local.uniform(2.8,7.2))
                center = p+e*.936+Z*bottom
                tangent = Z.cross(normal)
                dip = local.uniform(-.29,.29)
                skew = local.uniform(-.45,.45)
                rows = []
                for v,w,depth in [(0,.57,-.84),(.26,1,-.18),(.54,.97,0),(.6,.9,-.14),(.67,1,.02),(.9,.87,-.04),(1,.63,-.65)]:
                    row = []
                    for j in range(10):
                        a = j*tau/10
                        u = power(sin(a),.78)*w*radius*1.35
                        reach = power(cos(a),.76)*w*radius*local.uniform(.75,1.02)
                        row.append(center+tangent*(u+skew*v*radius)+normal*(reach+depth*radius)
                                   +Z*(v*rise+dip*u+local.uniform(-.065,.065)))
                    rows.append(row)
                stone.loft(rows,local.choice(['978791','ac968d','998594','7b7789','b9a7a2']))
            if i%2==0 or (not far and height>6 and i%3==1):
                size = min(rx,ry)*local.uniform(.068,.143)
                root = rings[-3][i]
                garden.oval(root,(size,size*.82,min(.86,size*.61)),local.choice(['78af23','68a52b','9dc738']),7,4)
                if not far and height>5:
                    for _ in range(3):
                        patch = root+radial(local.random()*tau)*size*.81
                        garden.oval(patch,(.65,.64,local.uniform(.43,.84)),local.choice(['509132','88c429','3a8733']),6,3)
                    if i%3!=0:
                        vine(root+normal*(size*.73),normal,local.uniform(1.24,4.6))
                    for j in range(3):
                        side = Z.cross(normal)*(j-2)*.27
                        leaf(root+side+Z*.27,normal+side+Z*local.uniform(.35,1.12),.81,.164,'95cb2c')
                if i%4==0 and height>5:
                    garden.oval(root+Z*.64,(.31,.37,.29),rose if i%8 else amber,6,3)
            if base<0 and i%3==0:
                falls.oval(p+e*1.096+Z*.5,(1.5,1.1,.12),'bffffb',8,4)
    def tower(p,s,roof=rose):
        tile.transform = Matrix.Translation(p) @ Matrix.Scale(s,4)
        tile.spin(V(),[(0,3.2),(.49,3.2),(.69,2.86),(6.9,2.51),(7.49,2.69)],'ffae81')
        for h,r in [(.6,3.04),(2.2,2.97),(6.77,2.93),(7.3,2.89)]:
            tile.spin(V(),[(h-.19,r-.14),(h,r),(h+.19,r)],cream)
        for i in range(9):
            a = i*tau/9
            d = radial(a)
            side = Z.cross(d)
            for offset,w,color in [(0,.62,cream),(.061,.48,'225590')]:
                pos = d*(2.77+offset)+Z*2.53
                curve = [pos+Z*(1.97+w*sin(j*pi/10))+side*w*cos(j*pi/10) for j in range(11)]
                tile.add([pos-side*w,pos+side*w]+curve,[tuple(range(13))],color)
            tile.tube([pos+d*.02,pos+d*.02+Z*2.44],.049,sky,5)
        tile.spin(V(),[(7.49,2.69),(8.38,2.53),(9.07,2.16),(9.77,1.39),(10.32,.19)],roof,24)
        for i in range(8):
            d = radial(tau*i/8)
            tile.tube([Z*h+d*r for h,r in [(7.52,2.69),(8.39,2.53),(9.08,2.16),(9.78,1.39),(10.33,.19)]],.061,amber,5)
        tile.spin(V(),[(10.2,.23),(11.67,.024)],amber,10)
        tile.oval((0,0,10.7),(.3,.3,.34),amber)
        tile.transform = Matrix.Identity(4)
    def mill(p,s,angle):
        base = V(p)
        tile.spin(base,[(h*s,r*s) for h,r in [(0,2.53),(.46,2.63),(8.94,1.31),(9.4,1.52),(10,.3)]],peach)
        for h,r in [(.47,2.64),(2.2,2.41),(8.9,1.69)]:
            tile.spin(base,[(h*s,r*s),((h+.29)*s,r*s)],cream)
        axle = V((-cos(angle),-sin(angle),0))
        center = base+Z*(9.6*s)+axle*(2.1*s)
        tile.tube([base+Z*(9.6*s),center],.32*s,amber)
        rotor = Mesh('petals_'+str(len(objects)),'tiles')
        for i in range(6):
            a = i*tau/6
            d = Y*cos(a)+Z*sin(a)
            side = X.cross(d)
            rows = []
            for t,w,bend in [(.53,.22,0),(1.35,.55,.13),(2.45,.91,.37),(3.64,1.12,1.05),
                             (4.54,.93,1.47),(5.02,.54,1.69),(5.16,.049,1.78)]:
                pos = d*t+side*bend
                rows.append([pos+side*(w*cos(j*tau/10))+X*(w*.274*sin(j*tau/10)) for j in range(10)])
            rotor.loft(rows,rose if i%2 else amber)
            rotor.tube([r[6] for r in rows],.043,'ff91af' if i%2 else 'ffda56',6)
        rotor.tube([X*.23,-X*.32],.843,'ad4a29',20)
        rotor.oval((-.36,0,0),(.37,.67,.67),amber,16,10)
        rotor.oval((-.68,0,0),(.134,.37,.37),rose)
        blade = rotor.build(center)
        blade.scale = (s,)*3
        blade.rotation_euler.z = angle
        objects.append(blade)
    track=json.loads(((HERE.parent/'track.json') if mountain else (HERE/'track_original.json')).read_text())
    if mountain:
        sys.dont_write_bytecode=True
        sys.path.insert(0,str(HERE.parent/'mountain'))
        import course
        course.build(track,Mesh,objects,road,falls,garden,cliff,mill,tower)
    # Legacy scenic ribbon only for the archived P1 build.
    for i in range(0 if mountain else 3):
        h = 1+i*10
        terrace_radius = 32-i*6
        def edge(k,delta,z=0):
            a = k*tau/96
            r = terrace_radius+delta-6*k/96
            return V((113+r*cos(a),-73+r*.876*sin(a),h+10*k/96+z))
        for j in range(96):
            for a,b,z,c in [(-1.78,1.78,0,'747490'),(-1.94,-1.67,.048,cream),(1.68,1.94,.048,cream)]:
                road.quad(edge(j,a,z),edge(j,b,z),edge(j+1,b,z),edge(j+1,a,z),c)
            road.quad(edge(j,1.91),edge(j,1.91,-.68),edge(j+1,1.91,-.68),edge(j+1,1.91),peach)
            if j%4==0:
                # Continuous arched stone spandrels tie the scenic road into the cliff.
                road.tube([edge(j,.94,-10),edge(j,.94,-3.45),edge(j,.94,-2.8)],[1.25,.93,1.01],'c29e96',8)
                span,deck = [],[]
                for k in range(11):
                    t = k*pi/10
                    u = j+2-1.62*cos(t)
                    span.append(edge(u,1.86,-3.73+2.54*sin(t)))
                    deck.append(edge(u,1.86,-.54))
                for k in range(10):
                    road.quad(span[k],span[k+1],deck[k+1],deck[k],'d6b7a2')
                road.quad(edge(j-.4,1.86,-3.75),span[0],deck[0],edge(j-.4,1.86,-.54),'cbaea0')
                road.tube(span,.19,'ffe6c9',6)
                for k in range(6):
                    u = j+k*.66
                    root = edge(u,1.8,-.39+.12*sin(u))
                    radius = .84+.22*sin(u*2.4)
                    garden.oval(root,(radius,radius,.33+.14*sin(1.7*u)),rng.choice(['779f38','509039','78ac25']),7,4)
                    if k%3==0:
                        leaf(root,radial(tau*u/96)+Z*.82,.59,.22,'82bd32')
                if j%12==0:
                    vine(edge(j,1.88,-.27),radial(j*tau/96),rng.uniform(1.4,3.7))
                road.tube([edge(j,1.66),edge(j,1.66,.99)],.088,amber,5)
                road.tube([edge(j,1.66,.92),edge(j+4,1.66,.92)],.095,cream,5)
    if not mountain:
        for i in range(4):
            cliff(113,-73,6+9*i,26-i*5.8,22-i*5, -1 if i==0 else 9*i-4)
        tower((113,-73,33),.97)
        for i in range(5):
            d = radial(tau*i/5)
            tower(V((113,-73,33))+d*5,.53,'6693ef' if i%2 else rose)
        cliff(84,-56,20,10,13)
        cliff(94,-54,26,8,10,17)
        mill((85,-54,20),.81,.08)
        mill((109,-87,15),.72,.08)
        tower((115,-90,6),.72)
    for y in ((-47.8,-69.4) if mountain else (-55,-62)):
        width = 36
        rows = []
        for i in range(width+1):
            p = V((72.08+.048*sin(i*.68)+.032*sin(i*1.74),y+i*4.56/width,0))
            profile = [(9,20.12),(2.27,20.16),(1.79,20.12),(1.41,20.02),(.94,19.82),(.51,19.38)]
            for k in range(19):
                f = k/18
                profile.append((.32-3.14*f,19.09-5.27*f-13.82*f*f))
            rows.append([p+V((dx,(i/width-.5)*max(0,16-h)**2*.008,h)) for dx,h in profile])
            if i%3==0:
                falls.oval(p-X*2.62+Z*.43,(1.87,.91,rng.uniform(.66,1.64)),'eeffff',8,5)
        stride = len(profile)
        quads = []
        for i in range(width):
            for j in range(stride-1):
                a = i*stride+j
                quads.append((a,a+1,a+stride+1,a+stride))
        falls.add([pt for row in rows for pt in row],quads,'44d6f3')
    cliff(13,-59,2.68,4.3,4)
    tower((13,-59,2.65),1.02)
    verge=53.8 if mountain else 56.35
    cliff(30,-verge,3.04,3.19,3.09)
    mill((30,-verge,3),1.06,-.44)
    samples = track['points']
    # Arch the fronds over the verge while leaving the driving corridor clear.
    palms=[(6,7.17,1.09),(20,7.18,.88),(34,7.17,1.04),(47,7.13,.71)] if mountain else [(6,8.45,1.09),(20,8.38,.88),(34,8.49,1.04),(47,8.6,.71)]
    if mountain:
        palms.extend((s,(-1 if i%2 else 1)*7.15,.74+.065*(i%4)) for i,s in enumerate(
            [131,158,180,203,223,449,457,492,517,551,575,661,704,726,755,792,812,829]))
    for station,offset,size in palms:
        point = samples[round(station/track['spacing'])]
        bottom = V((point['x']+offset*point['nx'],-point['z']-offset*point['nz'],point['y']-.65))
        crown = bottom+V((-.72,-.45,6.24))*size
        if mountain:
            crown.z=max(crown.z,bottom.z+7.55)
        for j in range(9):
            def trunk(t):
                return bottom.lerp(crown,t)+X*(.42*sin(t*pi))
            garden.tube([trunk(j/9),trunk((j+1)/9)],[.27*size,.215*size],'915534' if j%2 else 'b56937',8)
        for j in range(11):
            d = radial(j*2.4+station)
            across = Z.cross(d)
            def frond(t):
                return crown+size*(d*(3.24*t)+Z*((2.9+j%3)*t-4.34*t*t))
            foliage.tube([frond(k/8) for k in range(9)],.04,'77a324',5)
            for k in range(1,10,2 if mountain and station>50 else 1):
                t = k/10
                for sign in (-1,1):
                    leaf(frond(t),across*sign*.93+d*.62-Z*(.42+.59*t),
                         size*(.32+.54*sin(t*pi)),.184,'47a039' if k%2 else '62ad32')
    for k in range(68):
        station = -11+k*.802+rng.uniform(-.22,.22)
        point = samples[round(station/track['spacing']) % len(samples)]
        offset = 7.18+rng.uniform(-.14,.25) if mountain else 7.38+rng.uniform(-.24,.42)
        p = V((point['x']+offset*point['nx'],-point['z']-offset*point['nz'],point['y']-.02))
        size = rng.uniform(.46,1.04)
        garden.oval(p,(size,.77,size),rng.choice(['538e26','589829','327538']),7,4)
        for j in range(10):
            d = radial(rng.uniform(0,tau))+Z*rng.uniform(.42,1.9)
            leaf(p+Z*.23,d,rng.uniform(.58,1.12),rng.uniform(.146,.34),rng.choice(['a9ce28','27833a','72c041']))
        if rng.random()<.23:
            continue
        # Overlapping cupped petals with a warm throat and a projecting stamen.
        center = p+Z*rng.uniform(1.02,2.04)-Y*.342
        axis = V((-.64+rng.uniform(-.3,.3),-.64,rng.uniform(.1,.73))).normalized()
        u = Z.cross(axis).normalized()
        v = axis.cross(u)
        color,tip = rng.choice([('ff3a14','ff9b46'),('eb2982','ff93cb'),('f89115','ffdb43'),('b721ae','fa84ef')])
        radius = rng.uniform(.28,.59)
        for i in range(5):
            a = i*tau/5+k
            d = u*cos(a)+v*sin(a)
            across = axis.cross(d)
            rows = []
            for t,w in [(.03,.065),(.36,.31),(.75,.45),(.955,.29),(1,.03)]:
                rows.append([center+radius*(d*t+across*w*j+axis*(.35*sin(t*2.3)+.16*j*j*t+.08*j))
                             for j in (-1,-.35,.35,1)])
            for j in range(4):
                for m in range(3):
                    c = [ruby,color,color,tip,tip]
                    garden.quad(rows[j][m],rows[j+1][m],rows[j+1][m+1],rows[j][m+1],[c[j],c[j+1],c[j+1],c[j]])
        garden.tube([center,center+axis*.29,center+axis*.38+Z*.11],[.045,.028,.018],amber,6)
        garden.oval(center+axis*.38+Z*.115,(.061,.061,.069),cream,7,4)
    for j in range(19):
        a = tau*j/19
        vine(V((13,-59,5.04))+radial(a)*2.88,radial(a),rng.uniform(.58,1.77))
    # Break up the open-water horizon on the climb and the descent.
    for x,y,h in [(22,121,31),(-42,145,40),(-101,36,22),(-124,-33,32),(-69,-107,19)]:
        cliff(x,y,h*.59,20,16,far=True)
        cliff(x+2,y,h,13,11,h*.52,far=True)
        tower((x+2,y,h),.84,rose if y>0 else sky)
        mill((x-11,y-7,h*.59),.78,pi if x<0 else 1.3)
    blades = [o for o in objects if o.name.startswith('petals_')]
    for blade in blades[1:]:
        blade.data = blades[0].data
    assert min(pt.x for pt in road.points)<84 and max(pt.y for pt in road.points)>-49
    for part in [tile,stone,garden,foliage,falls,road]:
        objects.append(part.build())
    if mountain:
        if '--draft' not in sys.argv:
            ambient_occlusion([o for o in objects if not o.name.startswith(('Timber_','Clifftop_','Road_'))],False)
        name='windmill_mountain'
        bpy.ops.object.select_all(action='SELECT')
        bpy.context.view_layer.objects.active=objects[0]
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE.parent/'mountain'/(name+'.blend')),compress=True)
        bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),use_selection=True,export_yup=True,
                                   export_texcoords=False,export_animations=False)
        pack_colors(OUT/(name+'.glb'))
        print('EXPORTED',name,len(objects),flush=True)
    else:
        save('windmill_p1',objects)


if __name__ == '__main__':
    if '--island-only' not in sys.argv and '--mountain' not in sys.argv:
        roadster()
    island('--mountain' in sys.argv)
