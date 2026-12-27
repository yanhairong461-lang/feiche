const fs=require('node:fs')
const path=require('node:path')
const assert=require('node:assert/strict')
const folder=path.join(__dirname,'../../../web/dist/assets')
function load(name){
  const data=fs.readFileSync(path.join(folder,name+'.glb'))
  const doc=JSON.parse(data.toString('utf8',20,20+data.readUInt32LE(12)))
  return Object.fromEntries(doc.nodes.map(n=>[n.name,n]))
}
function pivots(nodes){
  return Object.fromEntries(Object.entries(nodes).filter(([key])=>key.startsWith('wheel_')))
}
for(const i of [0,1]){
  const old=load('cars/chiyan_lod'+i)
  const next=load('cars/chiyan_fit_lod'+i)
  for(const [name,w] of Object.entries(pivots(old))){
    for(const k of ['translation','rotation','scale'])assert.deepEqual(w[k],next[name][k])
  }
}
const fleet={}
const profiles=[
  ['mika',1.11,.025,'风挡上缘与天线'],
  ['shanshan',1.08,.019,'发梢与顶灯横梁'],
  ['gulu',1.04,.012,'独眼视线和圆形舱口'],
  ['shidun',1.03,.014,'肩甲与两侧立柱'],
  ['paopao',1.13,.031,'背鳍和后翼内缘']
]
const round=x=>+x.toFixed(5)
for(const [name,scale,lift,check] of profiles){
  const car=load('fleet/'+name)
  const rim=car.steering.translation
  const shoulder=car.arm_l.translation
  const helmet=car.helmet.translation
  const anchor=[0,rim[1]-.26,0]
  const place=v=>v.map((x,i)=>round(anchor[i]+(x-anchor[i])*scale+(i===1?lift:0)))
  fleet[name]={scale,lift,check,anchor,steering:rim,shoulder:place(shoulder),helmet:place(helmet)}
}
fs.writeFileSync(path.join(__dirname,'fleet_fit.json'),JSON.stringify(fleet,null,2)+'\n')
console.log('PASS both wheel pivot sets and five cockpit profiles')
