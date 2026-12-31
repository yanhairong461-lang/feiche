from pathlib import Path
import json,math
base=Path(__file__).resolve().parent
def load(key):
    return json.loads((base/'camera-presets'/(key+'.json')).read_text(encoding='utf8'))
def assess(data):
    assert not data['errors']
    points=data['points']
    samples=sorted(v for p in points for v in p['t'])
    return dict(n=len(samples),fps=round(len(samples)*1000/sum(samples),2),p95=round(samples[math.ceil(.95*len(samples))-1],2),
                calls=[p['calls'] for p in points],mirrorCalls=[p.get('mirrorCalls',0) for p in points],
                refreshes=[p.get('updates',0) for p in points],size=points[0]['buffer'],
                triangles=[p['triangles'] for p in points],textures=points[0]['textures'])
result={}
for quality in ['high','mobile','performance','high-extra']:
    a,b=[load(f'{k}-{quality}') for k in ['before','after']]
    assert a['cold']['gpu']==b['cold']['gpu']
    assert len(a['points'])==len(b['points'])
    mx=0
    for i,j in zip(a['points'],b['points']):
        for k in ['s','time','speed','lat','hits','course','buffer']:
            assert i[k]==j[k],(quality,i['s'],k,i[k],j[k])
        mx=max(mx,max(abs(x-y) for x,y in zip(i['shot']['cam'],j['shot']['cam'])))
        for state in ['before','after']:
            assert (base/state/quality.split('-')[0]/(str(int(i['s']))+'.jpg')).stat().st_size>30000
    assert mx<.002,(quality,mx)
    result[quality]={'maxCameraDelta':round(mx,6),'before':assess(a),'after':assess(b)}
    print(quality,result[quality])
result['first-high']=assess(load('first-high'))
(base/'metrics.json').write_text(json.dumps(result,indent=2)+'\n',encoding='utf8')
