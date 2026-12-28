import numpy as np, json,struct,io,os
from pathlib import Path
from PIL import Image
here=Path(__file__).parent
def read(k):
    f='mika_raw' if k=='driver' else 'mika_tech_kart_raw'
    b=(Path(os.environ['MIKA'])/'raw'/(f+'.glb')).read_bytes()
    l=struct.unpack_from('<I',b,12)[0]
    g=json.loads(b[20:20+l])
    def view(i):
        v=g['bufferViews'][i]
        start=28+l+v['byteOffset']
        return b[start:start+v['byteLength']]
    x,z,y=np.frombuffer(view(1),'<f4').reshape(-1,3).T
    uv=np.frombuffer(view(2),'<f4').reshape(-1,2)
    return x,-y,z,uv,[Image.open(io.BytesIO(view(i))).convert('RGB') for i in [4,5,6]]
if __name__=='__main__':
    for k in ['driver','kart']:
        x,y,z,uv,imgs=read(k)
        folder=here/k
        folder.mkdir(exist_ok=True)
        for i,(name,size,q) in enumerate([('base_color',1024,75),('orm',256,76),('normal',512,78)]):
            a=np.array(imgs[i].resize((size,size),Image.Resampling.LANCZOS))
            if i==1:
                a[:,:,0]=255
                a[:,:,1]=np.clip(a[:,:,1]*.81+19,48,184)
                a[:,:,2]=np.clip(a[:,:,2]*.64+29,30,165)
            if i==2:
                a[:,:,:2]=128+(a[:,:,:2]*1.-128)*.56
                a[:,:,2]=np.sqrt(np.maximum(0,127**2-((a[:,:,:2]*1.-128)**2).sum(2)))+128
            if k=='driver':
                patch=np.load(Path(os.environ['TEMP'])/'mika_display.npy')
                xx,yy=np.clip((patch*2048).astype(int),0,2047).transpose(2,0,1)
                projected=np.array(imgs[i])[yy,xx]
                if i==2:projected[:]=(128,128,255)
                if i==1:
                    projected[:,:,0]=255
                    projected[:,:,1]=63
                    projected[:,:,2]=68
                image=Image.new('RGB',(1024,960))
                image.paste(Image.fromarray(a).resize((704,960)))
                image.paste(Image.fromarray(projected),(704,100))
                a=np.array(image.resize((size,size)))
            if i==0:
                red,green,blue=a.astype(float).transpose(2,0,1)
                light=np.clip((blue-red-48)/90,0,1)*np.clip((green-100)/86,0,1)
                glow=Image.fromarray((a*light[:,:,None]).astype('uint8')).resize((512,480))
                dest=Image.new('RGB',(512,512))
                dest.paste(glow)
                dest.save(folder/'glow.jpg',quality=83)
            tile=Image.new('RGB',(size,size))
            tile.paste(Image.fromarray(a).resize((size,size*15//16)))
            colors=[[(24,28,37),(51,60,72),(9,15,22)],[(255,178,0),(255,86,164),(255,140,25)],[(128,128,255)]*3]
            for j,col in enumerate(colors[i]):
                tile.paste(col,(j*size//3,size*15//16,(j+1)*size//3,size))
            tile.save(folder/(name+'.jpg'),quality=q,optimize=True)
