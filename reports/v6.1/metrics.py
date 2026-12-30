from pathlib import Path
import json, math, statistics as st
d=Path(__file__).resolve().parent
def get(k):
    return json.loads((d/'camera-presets'/(k+'.json')).read_text(encoding='utf-8'))
def stats(t):
    t=sorted(t)
    return [len(t),round(1000/st.mean(t),2),round(1000/st.mean(t[-math.ceil(len(t)*.01):]),2),
            round(t[math.ceil(.95*len(t))-1],2),round(t[math.ceil(.99*len(t))-1],2),round(max(t),2)]
out={}
for side in ['before','after']:
    for tier in ['mobile','high','performance']:
        if tier=='performance' and side=='before':continue
        k=side+'-'+tier
        a=get(k)
        pts=a['points']
        if tier!='performance':
            ref=get('before-'+tier)['points']
            for l,r in zip(pts,ref):
                for field in ['buffer','lat','s','course','speed','time']:
                    assert l[field]==r[field],(k,field,l[field],r[field])
            delta=max(abs(v-w) for l,r in zip(pts,ref) for v,w in zip(l['cam'],r['cam']))
        out[k]=dict(ms=stats([t for p in pts for t in p['t']]),calls=[p['calls'] for p in pts],
            tris=[p['triangles'] for p in pts],tex=[p['textures'] for p in pts],buffer=pts[0]['buffer'],
            load=[a[c]['init'] for c in ('cold','warm')],assets=a['cold']['bytes'],cameraDelta=delta if tier!='performance' else None)
    a=get(side+'-race')
    for title,fn in [('six',lambda v:v[3] and v[4]<5),('bay',lambda v:v[1]==0 and 705<v[0]<805),('approach',lambda v:v[1]==0 and 692<v[0]<706)]:
        t=[v[2] for v in a['frames'] if fn(v)]
        out[side+'-'+title]=stats(t) if t else []
    out[side+'-laps']=a['laps']
out['additions']={p.name:p.stat().st_size for p in (d.parents[1]/'web/dist/assets/coast61').glob('*')}
for k,v in out.items():print(k,v)
(d/'metrics.json').write_text(json.dumps(out,indent=2)+'\n',encoding='utf-8')
