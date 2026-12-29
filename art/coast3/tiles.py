"""Generate seamless material data; no reference pixels or scene images."""
from pathlib import Path
from PIL import Image
import numpy as np
rng=np.random.default_rng(87)
out=Path(__file__).resolve().parents[2]/'web/dist/assets/coast3'
n=256
y,x=np.mgrid[:n,:n]/n
def value(u,v):
    a=rng.standard_normal((v,u))
    ix=(x*u).astype(int);iy=(y*v).astype(int)
    def ease(t):return t*t*(3-2*t)
    f=ease(x*u-ix);g=ease(y*v-iy)
    def row(j):return a[j,ix]*(1-f)+a[j,(ix+1)%u]*f
    return row(iy)*(1-g)+row((iy+1)%v)*g
def diff(t,i):return np.roll(t,1,i)-np.roll(t,-1,i)
def rgba(*channels):return (np.stack(channels,-1).clip(0,1)*255+.5).astype('uint8')
base=np.zeros((2*n,3*n,4),dtype='uint8');pbr=base[:,:,:3].copy()
for i in range(6):
    dust=value(n,n)
    stone=value(7,9)+.48*value(26,18)
    warp=.068*value(4,3)+.018*value(10,9)
    cracks=abs(np.sin(np.pi*(6*y+.87*warp+.29*stone)))
    veins=np.cos(2*np.pi*(34*y+warp*6+1.4*value(3,4)))
    blade=np.sin(np.pi*(28*y+5*abs(x-.5)+.26*stone))
    heights=[.16*value(93,108)+.28*dust+.08*stone, # aggregate
             .29*veins+.38*value(7,73)+.43*value(5,13)+.07*dust,
             -.94*np.exp(-cracks*5)+.22*stone+.24*value(18,39)+.06*dust,
             .1*dust+.17*stone+.1*value(31,35),
             .26*blade+.29*value(3,14)+.1*stone,
             .47*value(17,27)+.31*value(38,51)+.17*value(62,83)]
    h=heights[i]
    normal=np.stack([diff(h,1),diff(h,0),np.ones_like(h)*[1.95,2.75,1.3,2.3,1.9,1.45][i]],-1)
    normal/=np.linalg.norm(normal,axis=-1,keepdims=True)
    # Horizon approximation at four footprint sizes for cavity occlusion.
    cavity=sum(np.maximum(0,np.roll(h,s,axis)-h)*.038 for s in [1,-2,5,-10] for axis in [0,1])
    albedo=.85+.13*h+.025*stone
    rough=[.79,.6,.89,.62,.54,.21][i]+.083*h+.05*dust
    sl=np.s_[i//3*n:(i//3+1)*n,i%3*n:(i%3+1)*n]
    base[sl]=rgba(albedo+.014*stone,albedo,albedo-.026*stone,1-cavity)
    pbr[sl]=rgba(normal[:,:,0]*.5+.5,normal[:,:,1]*.5+.5,rough)
Image.fromarray(base).save(out/'color_ao.webp',quality=92,method=6)
pbr[:,:,:2]=(pbr[:,:,:2]//4)*4+2
pbr[:,:,2]=(pbr[:,:,2]//8)*8+4
Image.fromarray(pbr).save(out/'normal_rough.webp',lossless=True,method=6)
