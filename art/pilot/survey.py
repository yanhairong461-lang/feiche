import os, json,struct,sys,io
import numpy as np
from PIL import Image
from pathlib import Path
root=Path(__file__).resolve().parent
raw=Path(sys.argv[1])/'raw'
buf=(raw/'huobao_raw.glb').read_bytes()
l=struct.unpack_from('<I',buf,12)[0]
g=json.loads(buf[20:20+l])
def view(i):
 b=g['bufferViews'][i];t=28+l+b['byteOffset']
 return buf[t:t+b['byteLength']]
pos=np.frombuffer(view(1),'<f4').reshape(-1,3)
uv=np.frombuffer(view(2),'<f4').reshape(-1,2)
x,z,y=pos.T;y=-y
im=Image.open(io.BytesIO(view(4))).convert('RGB')
r,b,c=np.array(im)[(uv[:,1]*2048).astype(int),(uv[:,0]*2048).astype(int)].T
def stats(name,ind):
 pts=np.column_stack((x,y,z))[ind]
 if len(pts):print(name,len(pts),*(np.round(a,4) for a in [pts.min(0),pts.mean(0),pts.max(0)]))
if __name__=='__main__':
 for i,k in enumerate(['albedo','orm','normal']):
  tex=Image.open(io.BytesIO(view(i+4))).convert('RGB')
  print(k,tex.getextrema())
  tex.thumbnail((400,400));tex.save('verification/pilot/map%d.png'%i)
 for j in (x<.04,x>.04):
  stats('eye',j&(c>130)&(b>135)&(z>.646)&(z<.77))
  stats('brow',j&(r<78)&(z>.65)&(z<.79))
 for h in [.45,.5,.53,.55,.56,.57,.58,.6,.61,.62,.63,.64,.65,.68,.72,.78,.81,.83,.85,.88,.9]:
  k=abs(z-h)<.003
  stats(h,k)
  if h>.8:
   for a in range(-2,4):
    stats(a,k&(x>a*.05)&(x<(a+1)*.05)&(b>105))
 stats('nose',y<-.265)
 for d in [-.45,-.32,-.24,-.15,-.10,-.05,0,.05,.1,.15,.2,.27,.32,.45,.55]:
  stats(d,(abs(x-d)<.005)&(z>.42)&(z<.648))
