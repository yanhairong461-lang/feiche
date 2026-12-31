"""Numerical periodic fields. RG wave slopes, B flow breakup, A refracted ray density."""
import numpy as np
import zlib,struct
from pathlib import Path
n=256
rng=np.random.default_rng(6301)
y,x=np.mgrid[:n,:n]
def field(freq):
    noise=np.fft.fft2(rng.standard_normal((n,n)))
    k=np.fft.fftfreq(n)*n
    f=np.hypot(k[:,None],k[None,:])
    a=np.fft.ifft2(noise*np.exp(-((f-freq)/(.53*freq))**2)).real
    return a/a.std()
def slope(a,d):
    v=np.roll(a,-1,d)-np.roll(a,1,d)
    return v/v.std()
h=field(5)+.47*field(13)+.14*field(32)+.05*field(60)
flow=field(4)+.6*field(11)+.4*field(28)+.25*field(61)
# Focus a dense grid of vertical rays through a smooth wave surface.
a=field(6)+.087*field(14)
dx,dy=slope(a,1),slope(a,0)
L=np.zeros_like(a)
for i in range(10):
    for j in range(10):
        def interp(f):
            f=f+(np.roll(f,-1,0)-f)*i*.1
            return f+(np.roll(f,-1,1)-f)*j*.1
        u=x+.1*j-5.2*interp(dx)
        v=y+.1*i-5.2*interp(dy)
        ix,iy=np.floor(u).astype(int),np.floor(v).astype(int)
        for k in (0,1):
            for l in (0,1):
                val=(1-abs(u-ix-k))*(1-abs(v-iy-l))
                L+=np.bincount((((iy+l)%n)*n+(ix+k)%n).ravel(),weights=val.ravel(),minlength=n*n).reshape(n,n)
data=np.stack([128+42*slope(h,1),128+42*slope(h,0),128+39*flow,2+np.maximum(0,(L-64)*.82)],axis=2)
raw=b''.join(b'\0'+r.tobytes() for r in data.clip(0,255).astype('u1'))
def u(v):return struct.pack('>I',v)
def chunk(tag,b):return u(len(b))+tag+b+u(zlib.crc32(tag+b))
out=Path(__file__).resolve().parents[2]/'web/dist/assets/swell63.png'
out.write_bytes(b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',u(n)+u(n)+bytes([8,6,0,0,0]))+chunk(b'IDAT',zlib.compress(raw,9))+chunk(b'IEND',b''))
print(out.stat().st_size)
