"""Build compact offline maps from the supplied high mesh, no screen projections."""
from survey import *
from PIL import ImageDraw,ImageFilter
# Discard unused islands (standing legs, opposite wing, opposite profile).
select=((z>.50)&(.963*(x-.032)+.270*(y+.018)<.022))|((x<-.07)&(y>-.025)&(y<.13)&(z>.35))
mask=Image.new('L',(512,480))
draw=ImageDraw.Draw(mask)
for tri in np.frombuffer(view(0),'<u4').reshape(-1,3)[select[np.frombuffer(view(0),'<u4').reshape(-1,3)].any(1)]:
 draw.polygon((uv[tri]*[512,480]).astype(int).ravel().tolist(),fill=255)
mask=mask.filter(ImageFilter.MaxFilter(13))
tex=root/'skin'
tex.mkdir(exist_ok=True)
for i,(k,size,quality) in enumerate([('base_color',1024,86),('orm',256,77),('normal',512,85)]):
 t=Image.open(io.BytesIO(view(4+i))).convert('RGB')
 if i==0:
  # Relax the generated inward gaze without shifting the dark limbus or brows.
  pixels=np.array(t);Y,X=np.mgrid[1000:1100,1050:1160]
  dist=((X-1107)/53)**2+((Y-1059)/37)**2
  offset=11*np.clip((1-dist)*1.8,0,1)
  pixels[Y,X]=pixels[Y,(X+offset).round().astype(int)]
  t=Image.fromarray(pixels)
 t=t.resize((size,15*size//16),Image.Resampling.LANCZOS)
 a=np.zeros((size,size,3),np.float32)
 a[:len(np.asarray(t))]=np.asarray(t)
 strip=a[len(np.asarray(t)):]
 if i==0:a[:480*size//512][np.asarray(mask.resize(t.size))==0]=[222,46,26]
 if i==0:
  # Lift the red shadow bias. Keep eye and mouth darks intact.
  v=a[:len(np.asarray(t))]
  v+=np.clip((v[:,:,0:1]-105)/95,0,1)*np.clip((135-v[:,:,1:2])/68,0,1)*[10,8,10]
  strip[:]=[226,48,29]
  strip[:,size//4:size//2]=[250,181,82]
  strip[:,size//2:3*size//4]=[186,31,21]
  strip[:,int(.72*size):int(.75*size)]=[255,227,170]
  yy,xx=np.indices(strip[:,3*size//4:].shape[:2])
  row=(1-(yy+.5)/len(strip)-.112)/.752
  ridge=row-(.43+.109*(2*xx/(size/4)-1)**2)
  shade=1-.81*np.exp(-(ridge/.039)**2)+.12*np.exp(-((ridge-.08)/.06)**2)
  strip[:,3*size//4:]=shade[:,:,None]*[230,53,34]
 elif i==1:
  a[:,:,0]=255
  a[:,:,2]=0
  a[:,:,1]=np.clip(66+a[:,:,1]*.55,78,158)
  strip[:]=[255,132,0]
 else:
  a[:,:,:2]=128+(a[:,:,:2]-128)*.64
  a[:,:,2]=np.sqrt(np.maximum(0,127**2-((a[:,:,:2]-128)**2).sum(2)))+128
  strip[:]=[128,128,255]
 Image.fromarray(np.clip(a,0,255).astype('uint8')).save(tex/(k+'.jpg'),quality=quality,subsampling=2 if not i else 0,optimize=True)
