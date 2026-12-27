from loft import V

def adjust(ws,s):
    if s==1:return
    t=(s-1)/.2
    dz=.165*t-.867*(s-1)
    for name,p in ws.parts.items():
        if name.startswith(('wheel','link','strut')):continue
        if name=='steering':
            p.pivot=p.pivot*s+V((0,0,dz))
            p.v=[v*s for v in p.v]
            continue
        for v in p.v:
            x,y,z=v
            if name.startswith(('05','06','07','08','wind')):
                v*=s
                if name.startswith(('05','wind','08')) and y<-.39:
                    v.x*=1-.107*t
                    v.z-=.091*t*max(0,min(1,(z-1.33)/.16))
                if name.startswith('05') and y>.5:
                    v.x*=1-.027*t+.107*t*max(0,1-abs(z-1.34)/.34)
                v.z+=dz
            elif name.startswith(('01','02','03')):
                weight=max(0,min(1,(1.53-abs(y))/.72))
                v.x*=1+.055*t*weight
                v.y+=y*.11*t*weight
                if y<-.5:
                    v.y-=.166*t*min(1,(-y-.5)/.416)
                if y<-.395:
                    v.y-=.006*t*max(0,min(1,(-y-.64)/.27))*max(0,min(1,(1.18-z)/.21))
                    v.z+=.177*t*max(0,min(1,(z-.67)/.36))
                else:
                    v.z-=.043*t*weight*max(0,(z-.63)/.55)
            elif name.startswith(('11','12','13','15')):
                v.x*=1-.12*t
                v.z=.36+(z-.36)*(1-.091*t)
                v.y=-1.54+(y+1.54)*(1-.432*t)
            elif name.startswith('14'):
                v.x*=1-.12*t*max(0,min(1,(.82-abs(x))/.36))
                v.z-=.051*t*max(0,min(1,(z-.3)/.38))

def mount(arm,s):
    arm.scale*=s
    arm.location.z+=.825*(s-1)-.867*(s-1)
