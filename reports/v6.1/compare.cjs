const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core')
const dir=path.join(__dirname,'comparison')
fs.mkdirSync(dir,{recursive:true})
const pts=[718,740,760,779,804],cues=['入口与道路颗粒','近岸断崖、草木与浅滩','瀑布水帘和花瓣风车','外湾岛礁、拱桥和远景','宫殿、层叠桥面和岸线']
const row=(s,i)=>`<section id="p${s}"><h2>CAM 0${i+1}　${s} m　${cues[i]}</h2><div>${['mobile','high'].flatMap(q=>['before','after'].map(n=>{
 const src='../'+n+'/'+q+'/'+s+'.jpg'
 return '<a href="'+src+'"><b>'+(n==='before'?'V6.0':'V6.1')+'　'+(q==='high'?'高画质':'手机标准档')+'</b><img src="'+src+'"></a>'
})).join('')}</div></section>`
fs.writeFileSync(path.join(dir,'index.html'),`<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width"><title>西湾 · 火宝追尾对照</title><style>
body{margin:0;background:#071a27;color:white;font:16px system-ui}section{padding:16px 20px 22px}h2{font-size:19px;margin:0 0 10px}div{display:grid;grid-template-columns:repeat(4,1fr);gap:8px}a{color:#aecfe1;text-decoration:none}a:nth-child(even){color:#91f0df}img{display:block;width:100%;margin-top:8px}section+section{border-top:1px solid #334957}@media(max-width:800px){div{grid-template-columns:repeat(2,1fr)}section{padding:10px}}</style>`+pts.map(row).join(''))
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1648,height:860}})
  await p.goto(pathToFileURL(path.join(dir,'index.html')).href)
  await p.evaluate(()=>Promise.all([...document.images].map(o=>o.decode())))
  for(const s of pts)await p.locator('#p'+s).screenshot({path:path.join(dir,s+'.jpg'),quality:96})
 }finally{await b.close()}
})()
