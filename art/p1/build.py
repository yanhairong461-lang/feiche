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

HERE = Path(__file__).resolve().parent
OUT = HERE.parents[1] / 'web/dist/assets'
OUT.mkdir(parents=True, exist_ok=True)
if '--replace' not in sys.argv:
    for model in ('huobao_p1','windmill_p1'):
        if (HERE/(model+'.blend')).exists() or (OUT/(model+'.glb')).exists():
            raise FileExistsError('Archive any hand edits first. Pass -- --replace to rebuild P1 variants.')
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
    rough,metal = {'chrome':(.21,.8),'lacquer':(.23,.25),'skin':(.54,0),
                   'tiles':(.31,.12),'water':(.24,0)}.get(name,(.78,0))
    shader.inputs['Roughness'].default_value = rough
    shader.inputs['Metallic'].default_value = metal
    if name=='lacquer':
        shader.inputs['Coat Weight'].default_value = .5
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


def save(name,objects):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.wm.save_as_mainfile(filepath=str(HERE/(name+'.blend')),compress=True)
    if name=='huobao_p1':
        for obj in objects:
            if obj.name.startswith('wing_'):
                continue
            mod = obj.modifiers.new('web_lod','DECIMATE')
            mod.ratio = .44 if obj.name in ('scarlet_body','huobao_head') else .255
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
    paint.oval((0,1,.79),(.62,.53,.285),red,24,12,.72)
    cabin.oval((0,.04,.954),(.552,.633,.104),dark,32,8,.64)
    cabin.oval((0,.43,1.01),(.398,.122,.271),'593034',20,10,.66)
    rim = [(.555*power(cos(i*tau/48),.7),.042+.64*power(sin(i*tau/48),.71),1.004+.044*sin(i*tau/48)**2) for i in range(48)]
    chrome.tube(rim,.026,silver,8,True)
    chrome.oval((0,1.527,.416),(.939,.095,.099),silver,28,10,.58)
    chrome.oval((0,-1.504,.404),(.76,.084,.073),silver,24,8,.6)
    for side in [-1,1]:
        chrome.oval((0,side*1.512,.717),(.309,.069,.269),silver,24,12,.66)
        cabin.oval((0,side*1.55,.718),(.262,.049,.225),dark,24,12,.63)
        for i in range(-2,3):
            chrome.oval((0,side*1.603,.71+i*.071),(.253-.01*i*i,.016,.014),silver,12,4,.6)
        paint.oval((side*.677,.975,.651),(.282,.639,.402),red,24,14,.83)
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
            for x,r,col in [(0,radius,rubber),(.168,radius*.713,silver),(.179,radius*.581,wine),(.196,.116,red),(.206,.072,amber)]:
                wheel.oval((side*x,0,0),(.177 if x==0 else .025,r,r),col,24,16,.83 if x==0 else 1)
            for a in range(8):
                d = V((0,sin(a*pi/4),cos(a*pi/4)))
                wheel.tube([side*.192*X+d*.08,side*.192*X+d*.21],.017,silver,6)
            objects.append(wheel.build((side*.876,y*1.008,radius)))
    dragon = Mesh('huobao','skin')
    dragon.oval((0,.094,1.232),(.315,.262,.406),red,20,12)
    dragon.oval((0,-.095,1.264),(.213,.114,.289),'ffa44b')
    for s in (-1,1):
        dragon.tube([(s*.19,.06,1.361),(s*.327,.004,1.28),(s*.31,-.163,1.224),(s*.185,-.326,1.29)],
                    [.105,.107,.082,.074],red,10)
        dragon.oval((s*.19,-.318,1.305),(.091,.086,.105),red)
        for j in range(3):
            dragon.oval((s*(.154+j*.034),-.36,1.365),(.029,.044,.04),ruby,8,5)
        for j in range(3):
            dragon.oval((s*.145,.31,1.14+j*.082),(.059,.023,.059),ruby,8,5)
        # Three scalloped membranes, each framed by a swept spar.
        wing = Mesh('wing_'+('l' if s>0 else 'r'),'skin')
        knuckle = V((s*.276,.098,.238))
        edge = [V((s*x,y,z)) for x,y,z in [(.033,.08,-.084),(.212,.15,-.121),(.422,.192,-.083),(.696,.177,.036)]]
        for j in range(3):
            a,b = edge[j:j+2]
            mid = a.lerp(b,.5)+Z*.077
            wing.quad(knuckle,a,mid,b,[orange,amber,'ffce52',amber])
            wing.tube([knuckle,a],[.025,.007],ruby)
        wing.tube([V(),knuckle,knuckle.lerp(edge[-1],.51)+Z*.036,edge[-1]],[.056,.044,.029,.006],red)
        objects.append(wing.build((s*.153,.26,1.33)))
    objects.append(dragon.build())
    head = Mesh('huobao_head','skin')
    head.oval((0,0,.02),(.343,.345,.355),red,24,16)
    head.oval((0,-.209,-.115),(.301,.272,.169),'ffab52',20,12)
    head.oval((0,-.349,-.096),(.269,.218,.09),wine,20,10)
    head.oval((0,-.363,-.005),(.267,.236,.124),'ff4933',20,12)
    for s in (-1,1):
        head.oval((s*.135,-.527,.066),(.037,.038,.019),wine)
        head.tube([(s*.174,-.49,-.063),(s*.168,-.482,-.151)],[.039,.003],cream)
        head.oval((s*.195,-.257,.114),(.106,.081,.129),white,16,10)
        head.oval((s*.204,-.319,.113),(.072,.045,.098),dark)
        head.oval((s*.21,-.361,.137),(.021,.012,.029),white,8,6)
        head.tube([(s*.085,-.327,.199),(s*.193,-.28,.26),(s*.292,-.174,.252)],[.021,.048,.008],wine)
        head.tube([(s*.242,.056,.218),(s*.297,.142,.29),(s*.362,.221,.35),(s*.405,.251,.475)],
                  [.099,.083,.057,.004],amber,14)
        head.tube([(s*.35,.207,.337),(s*.392,.242,.404),(s*.405,.251,.479)],[.06,.035,.003],cream,12)
        head.tube([(s*.251,.04,.02),(s*.359,.165,.06),(s*.459,.264,.147)],[.087,.071,.002],ruby)
        for i in range(3):
            head.oval((s*(.106+i*.059),.306-i*.032,.069-i*.047),(.051,.028,.061),'dc2330',8,6)
    for i in range(5):
        a = i*.52
        head.tube([(0,.24*sin(a),.24*cos(a)),(0,.364*sin(a)+.023,.352*cos(a)),
                   (0,.485*sin(a)+.132,.416*cos(a))],[.11,.083,.004],ruby,10)
    objects.append(head.build((0,.061,1.69)))
    save('huobao_p1',objects)


def island():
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
    def cliff(x,y,h,rx,ry,base=-.5,far=False):
        p = V((x,y,base))
        n = 14 if far else 36
        edges = [V((rx*cos(tau*i/n),ry*sin(tau*i/n),0))*rng.uniform(.926,1.047) for i in range(n)]
        height = h-base
        rings,colors = [],[]
        for k,r,col in [(0,1.06,'656084'),(.19,1,'817599'),(.6,.96,'9a8792'),(.81,1,'bf9d98'),
                        (.88,.998,'7d7454'),(.94,1.024,'74aa32'),(1,.966,'a6d735'),(1,.8,'bade4c')]:
            rings.append([p+Z*height*k+e*r for e in edges])
            colors.extend([col]*n)
        stone.loft(rings,colors)
        for i,e in enumerate(edges):
            if far and i%2:
                continue
            size = min(rx,ry)*rng.uniform(.084,.179)
            tip = height*rng.uniform(.72,.978)
            point = p+e*.947
            stone.spin(point,[(0,size*1.26),(tip*.28,size),(tip*.72,size*.91),(tip,size*.55)],
                       rng.choice(['95849a','8f8498','be9fa1','82768c','ad9398']),6)
            if i%2==0:
                garden.oval(point+Z*height*.948,(size,size*.92,min(.99,size*.58)),'82be25',8,4)
                garden.tube([point+Z*height*.965,point+e*.108+Z*height*.87,point+e*.13+Z*height*rng.uniform(.68,.82)],
                            [size*.47,size*.36,.17],'71ab29',6)
                for j in range(0 if far else 2):
                    patch = point+Z*height*.97+radial(i+j*1.8)*size*.67
                    garden.oval(patch,(size*.74,size*.68,.62),['75af22','368533'][j],6,3)
                    garden.oval(patch+Z*.55,(.32,.32,.32),rose if i%4 else amber,5,2)
            if base<0 and i%3==0:
                falls.oval(point+e*.144+Z*.51,(size*1.34,size,.14),'bffffb',8,4)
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
    # A rising scenic ribbon and stone arches on the far island.
    for i in range(3):
        h = 1+i*10
        radius = 32-i*6
        def edge(k,delta,z=0):
            a = k*tau/96
            r = radius+delta-6*k/96
            return V((113+r*cos(a),-73+r*.876*sin(a),h+10*k/96+z))
        for j in range(96):
            for a,b,z,c in [(-1.78,1.78,0,'747490'),(-1.94,-1.67,.048,cream),(1.68,1.94,.048,cream)]:
                road.quad(edge(j,a,z),edge(j,b,z),edge(j+1,b,z),edge(j+1,a,z),c)
            road.quad(edge(j,1.91),edge(j,1.91,-.68),edge(j+1,1.91,-.68),edge(j+1,1.91),peach)
            if j%4==0:
                road.tube([edge(j,.64,-9.6),edge(j,.64,-1.99),edge(j,.64,-.3)],[.87,.78,1.78],'ffe1b0',7)
                road.tube([edge(j,1.66),edge(j,1.66,.99)],.088,amber,5)
                road.tube([edge(j,1.66,.92),edge(j+4,1.66,.92)],.095,cream,5)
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
    for y in (-55,-62):
        for i in range(12):
            p = V((72.12+rng.uniform(-.24,.24),y+i*.38,0))
            points = [p+V((dx,0,h)) for dx,h in [(9,20.12),(2,20.09),(.71,19.3),(0,17.4),(-.9,9.8),(-2.7,0)]]
            col = rng.choice(['4edffa','83f1ff','a6f8ff','3acafa'])
            for a,b in zip(points,points[1:]):
                falls.quad(a,b,b+Y*.406,a+Y*.406,col)
            falls.oval(p-X*2.62+Z*.43,(1.87,.91,rng.uniform(.66,1.64)),'eeffff',8,5)
    cliff(13,-59,2.68,4.3,4)
    tower((13,-59,2.65),1.02)
    cliff(30,-56.35,3.04,3.19,3.09)
    mill((30,-56.35,3),1.06,-.44)
    track = json.loads((HERE.parent/'track.json').read_text())
    samples = track['points']
    for k in range(55):
        point = samples[round((-9+k*.899)/track['spacing']) % len(samples)]
        offset = 7.44+rng.uniform(-.37,.37)
        p = V((point['x']+offset*point['nx'],-point['z']-offset*point['nz'],point['y']+.03))
        garden.oval(p,(1,.72,.82),rng.choice(['4f9f37','73b72a','398f3c']),8,5)
        for j in range(4):
            d = radial(rng.uniform(0,tau))
            side = Z.cross(d)
            tip = p+d*.98+Z*rng.uniform(.83,1.67)
            mid = p.lerp(tip,.6)
            garden.quad(p,mid+side*.28,tip,mid-side*.28,'aada2b' if j%2 else '389424')
        if k%3==0:
            continue
        center = p+Z*rng.uniform(.79,1.73)-Y*.29
        color = rng.choice(['ff5835','ff5aa2','ffad21','fc64c1'])
        for i in range(5):
            d = radial(tau*i/5)
            garden.oval(center+V((d.x,.23*d.y,d.y))*.29,(.234,.131,.237),color,8,5)
        garden.oval(center-Y*.145,(.153,.144,.15),amber,8,5)
    # Break up the open-water horizon on the climb and the descent.
    for x,y,h in [(22,121,31),(-42,145,40),(-101,36,22),(-124,-33,32),(-69,-107,19)]:
        cliff(x,y,h*.59,20,16,far=True)
        cliff(x+2,y,h,13,11,h*.52,far=True)
        tower((x+2,y,h),.84,rose if y>0 else sky)
        mill((x-11,y-7,h*.59),.78,pi if x<0 else 1.3)
    blades = [o for o in objects if o.name.startswith('petals_')]
    for blade in blades[1:]:
        blade.data = blades[0].data
    for part in [tile,stone,garden,falls,road]:
        objects.append(part.build(smooth=part!=stone))
    save('windmill_p1',objects)


if __name__ == '__main__':
    roadster()
    island()
