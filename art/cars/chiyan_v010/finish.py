"""PBR atlas for the roadster. No external artwork or image sampling."""
import bpy,numpy as np,zlib,struct,math
from pathlib import Path
HERE=Path(__file__).resolve().parent
TEX=HERE/'textures'
TEX.mkdir(exist_ok=True)
def chunk(k,d):
    return struct.pack('>I',len(d))+k+d+struct.pack('>I',zlib.crc32(k+d))
def save(path,a):
    h,w,_=a.shape
    data=b''.join(b'\x00'+r.tobytes() for r in np.uint8(np.clip(a[::-1],0,255)))
    path.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',w,h,8,2,0,0,0))+chunk(b'IDAT',zlib.compress(data,9))+chunk(b'IEND',b''))
def rgb(s):return list(bytes.fromhex(s))
swatches={
'red':('df2025',.234,.37),'ruby':('9a0c17',.31,.42),'gold':('ffb026',.27,.48),'chrome':('e3e7f4',.164,.94),
'steel':('909db2',.288,.88),'iron':('394052',.34,.82),'recess':('100e1a',.72,.12),'black':('262638',.43,.28),
'edge':('454356',.66,0),'lip':('fff0cf',.23,.6),'copper':('ce6d36',.32,.78),'bore':('931714',.34,.4),
'leather':('713530',.55,0),'welt':('be6645',.41,.12),'carbon':('232536',.4,.46),'rubber':('262431',.72,0)}
rect={k:(i%8*64+6,384+i//8*64+6,51,51) for i,k in enumerate(swatches)}
rect.update(flames=(5,6,501,242),tread=(6,261,499,117))
def uv(key,u=.5,v=.5):
    x,y,w,h=rect[key]
    if key not in ('leather','carbon','tread','flames'):u=v=.5
    return (x+w*u+.5)/512,(y+h*v+.5)/512
def atlas():
    al=np.zeros((512,512,3),np.uint8)
    orm=np.zeros_like(al);nrm=np.zeros_like(al);nrm[:]=(128,128,255)
    for i,(k,(col,r,m)) in enumerate(swatches.items()):
        x=i%8*64;y=384+i//8*64
        a=al[y:y+64,x:x+64];o=orm[y:y+64,x:x+64]
        a[:]=rgb(col);o[:]=(255,round(r*255),round(m*255))
        if k in ('carbon','leather'):
            v,u=np.indices((64,64))
            if k=='carbon':d=(u//4+v//4)%2*12-6
            else:d=np.random.default_rng(109).integers(-3,4,size=(64,64))
            a[:]=a+d[:,:,None]
            o[:,:,1]=o[:,:,1]+d
            dy,dx=np.gradient(d.astype(float))
            nrm[y:y+64,x:x+64,:2]=np.stack([128-dx*2,128-dy*2],-1)
    y,x=np.indices((128,512));v=(y-5)/117;u=(x-6)/499
    groove=(abs((v+.125)% .25-.125)<.014)|(abs((u*38+.88*abs(v-.5)+.08*np.sin(26*v))%1-.5)<.048)
    al[256:384]=np.where(groove[:,:,None],rgb('141322'),rgb('373442'))
    orm[256:384]=np.where(groove[:,:,None],[141,211,0],[255,177,0])
    dy,dx=np.gradient(groove.astype(float))
    nrm[256:384]=np.stack([128+dx*116,128+dy*122,255-36*(dx*dx+dy*dy)],-1)
    # Twin wind-swept scallops with a gold pin edge and warm tips.
    y,x=np.indices((256,512));u=(x-5)/501;v=(y-6)/242
    line=[(-.06,.18)]
    def arc(a,b,c):
        p=line[-1]
        for t in np.linspace(.035,1,32):
            line.append(tuple(p[j]*(1-t)**3+3*a[j]*t*(1-t)**2+3*b[j]*t*t*(1-t)+c[j]*t**3 for j in (0,1)))
    arc((.13,.50),(.34,.12),(.53,.34))
    arc((.41,.28),(.32,.51),(.21,.46))
    arc((.45,.68),(.58,.23),(.79,.64))
    arc((.58,.46),(.61,.89),(.963,.955))
    arc((.62,.99),(.57,.60),(.41,.75))
    arc((.47,.75),(.49,.90),(.60,.93))
    arc((.35,.99),(.18,.65),(-.06,.60))
    inside=np.zeros(u.shape,bool)
    for (a,b),(c,d) in zip(line,line[1:]+line[:1]):
        if b!=d:inside^=((b>v)!=(d>v))&(u<(c-a)*(v-b)/(d-b)+a)
    al[:256]=rgb('df2025');orm[:256]=(255,60,94)
    al[:256][inside]=np.stack([np.full_like(u,255),153+70*v,18+40*v],-1)[inside]
    orm[:256][inside]=(255,65,64)
    for f,img in zip(('base_color','orm','normal'),(al,orm,nrm)):save(TEX/(f+'.png'),img)
def materials():
    mats={}
    for k in ('coach','windscreen','beam','stop'):
        mat=bpy.data.materials.new('chiyan_'+k)
        mats[k]=mat
        nodes=mat.node_tree.nodes
        link=mat.node_tree.links.new
        p=nodes.get('Principled BSDF')
        def image(f,y):
            n=nodes.new('ShaderNodeTexImage');n.location=(-810,y)
            n.image=bpy.data.images.load(str(TEX/(f+'.png')))
            if f!='base_color':n.image.colorspace_settings.name='Non-Color'
            return n.outputs[0]
        if k=='coach':
            link(image('base_color',520),p.inputs['Base Color'])
            sep=nodes.new('ShaderNodeSeparateColor');sep.location=(-425,80)
            link(image('orm',150),sep.inputs[0]);link(sep.outputs[1],p.inputs['Roughness']);link(sep.outputs[2],p.inputs['Metallic'])
            nt=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
            nt.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
            for key in ('Thickness','Iridescence Factor','Iridescence Thickness Minimum'):
                nt.interface.new_socket(name=key,in_out='INPUT',socket_type='NodeSocketFloat')
            oc=nodes.new('ShaderNodeGroup');oc.node_tree=nt;oc.location=(-259,330)
            link(sep.outputs[0],oc.inputs[0])
            normal=nodes.new('ShaderNodeNormalMap');normal.location=(-405,-250)
            link(image('normal',-255),normal.inputs[1]);link(normal.outputs[0],p.inputs['Normal'])
        elif k=='windscreen':
            p.inputs['Base Color'].default_value=(.32,.64,.87,1)
            p.inputs['Alpha'].default_value=.22;p.inputs['Roughness'].default_value=.112
            mat.surface_render_method='BLENDED'
        else:
            color=(1,.39,.056,1) if k=='beam' else (1,.018,.002,1)
            p.inputs['Base Color'].default_value=color;p.inputs['Roughness'].default_value=.21
            p.inputs['Emission Color'].default_value=color
            p.inputs['Emission Strength'].default_value=4.5 if k=='beam' else 1.4
    return mats
