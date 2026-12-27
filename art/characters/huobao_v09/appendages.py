from atelier import *

# Anatomical curves are shared with the rig, including attachment clearances.
tailpath=[(0,.073,.902),(-.018,.162,.884),(-.08,.265,.809),(-.18,.361,.751),
          (-.318,.443,.701),(-.446,.49,.65),(-.551,.537,.565),(-.604,.573,.466),
          (-.61,.606,.36),(-.56,.61,.278),(-.503,.606,.239),(-.47,.593,.232)]
tailpath=list(map(V,tailpath))
radii=[.084,.113,.118,.11,.102,.088,.074,.06,.043,.027,.011,.001]
def tail():
    part=Part('40 • Tail counterweight','tail.01',.95)
    spine=Part('41 • Tail spines','tail.01',.32)
    def influence(j,i,p):
        u=min(4.999,max(0,(j-1)/2))
        k=int(u)
        return blend('tail.%02d'%(k+1),'tail.%02d'%(k+2),u-k)
    rows=[]
    for j,(p,r) in enumerate(zip(tailpath,radii)):
        t=(tailpath[min(j+1,11)]-tailpath[max(0,j-1)]).normalized()
        if j==0:d=V((0,0,1))
        ax=t.cross(d).normalized()
        d=ax.cross(t).normalized()
        row=[]
        for i in range(20):
            a=tau*i/20
            row.append(p+r*(d*cos(a)*1.04+ax*sin(a)))
        rows.append(row)
        if 1<=j<=7:
            length=.084-(j-1)*.009
            base=p+d*r*.87
            spine.stroke([base-d*.013,base+d*.02,base+d*length*.78+t*.024,base+d*length+t*.054],
                       [(.029,.045),(.027,.042),(.017,.019),.002],'hair',10,ax,influence(j,0,p))
        if 2<=j<=8:
            spine.stroke([p+(row[k]-p)*1.014 for k in range(7,14)],.0028,'gold',5,weights=influence(j,0,p))
    refined=[]
    params=[]
    for j in range(11):
        refined.append(rows[j]);params.append(j)
        if j>=5:
            refined.append([(-rows[j-1][k]+9*a+9*rows[j+1][k]-rows[min(j+2,11)][k])/16 for k,a in enumerate(rows[j])])
            params.append(j+.5)
    part.surface(refined+[rows[-1]],lambda j,i:'cream' if 6<=i<14 else 'tail',
                 weights=lambda j,i,p:influence((params+[11])[j],i,p))

def wingjoints(s):
    return [V((s*x,y,z)) for x,y,z in [(.116,.108,1.291),(.202,.217,1.324),(.294,.26,1.499),(.456,.295,1.444),(.598,.33,1.36),(.746,.374,1.217)]]
def wing(s):
    tag=side(s)
    inner,tip='wing'+tag,'fan'+tag
    ribs=Part('42 • Wing fingers'+tag,inner,.54)
    silk=Part('43 • Wing membrane'+tag,tip,.45)
    pts=wingjoints(s)
    def follow(j,i,p):
        return blend(inner,tip,(abs(p.x)-.199)/.155)
    root,elbow,hub=pts[:3]
    ribs.stroke([root,root.lerp(elbow,.48),elbow,elbow.lerp(hub,.39),hub,V((s*.309,.275,1.526)),*pts[3:]],
                [.056,.046,.039,.033,.031,.025,.024,.018,.003],'garnet',12,Y,follow)
    ribs.stroke([hub-Z*.02,hub,hub+V((s*.021,-.014,.043)),hub+V((s*.039,-.017,.057))],
                [.021,.027,.014,.001],'hair',10,Y,follow)
    ends=[V((s*x,y,z)) for x,y,z in [(.196,.234,1.2),(.342,.326,1.123),(.544,.364,1.11),(.744,.374,1.216)]]
    def strut(j,v):
        d=hub.lerp(ends[j],v)
        if j==3:
            d.z+=.115*sin(v*pi)
        elif j==0:
            d.x-=s*.039*sin(v*pi)
        else:
            d.x+=s*.017*sin(v*pi)
            d.y-=.021*sin(v*pi)
        return d
    for i in range(4):
        ribs.stroke([strut(i,j/7) for j in range(8)],[.022,.02,.018,.016,.014,.012,.009,.003],
                    'hair' if i==3 else 'garnet',9,Y,follow)
    for j in range(3):
        rows=[]
        for k in range(9):
            v=.035+.965*k/8
            row=[]
            for i in range(7):
                u=i/6
                p=strut(j,v).lerp(strut(j+1,v),u)
                p.z+=.063*sin(u*pi)*v**2
                p.y+=.034*sin(pi*u)*sin(pi*v)+.006*sin(pi*u*3)*v**1.5
                row.append(p)
            rows.append(row)
        silk.surface(rows,'membrane',False,False,follow,reverse=s>0)
        ribs.stroke(rows[-1],.004,'gold',5,weights=follow)
    ribs.stroke([root,root+Z*.022+Y*.029,elbow+Z*.007], [.043,.041,.025],'hair',10,Z,follow)

def create():
    tail()
    for sign in both:wing(sign)
