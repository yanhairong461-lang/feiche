const {chromium}=require('playwright-core')
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url')
const url=name=>pathToFileURL(path.join(__dirname,name+'.png')).href
const panel=(name,label)=>'<section><b>'+label+'</b><img src="'+url(name)+'"></section>'
const scales=[100,110,115,120]
const html=`<!doctype html><meta charset=utf-8><style>
body{width:1880px;margin:0;padding:28px;background:#141d29;color:white;font:24px Microsoft YaHei}
header{display:flex;align-items:center;font-weight:bold;font-size:40px;gap:40px}
span{color:#ffb663;font-size:24px}
article{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}
img{display:block;width:100%}
b{display:block;padding:15px 0 10px}
section:nth-child(4n+3) b{color:#ffb663}
main{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px}
footer{margin-top:25px;border-top:1px solid #738595;padding-top:10px;display:grid;grid-template-columns:repeat(4,1fr);gap:15px}
footer img{height:780px;object-fit:contain}
</style><header>赤焰号　驾驶比例<span>火宝全身等比缩放　 /　 同机位 Cycles 渲染</span></header>
<article>${['seat','chase'].flatMap((k,i)=>scales.map(n=>panel('proofs/fit'+n+'_'+k,(i?'后侧':'前侧')+'　× '+(n/100).toFixed(2)+(n===115?'　采用':'')))).join('')}</article>
<main>${['front','side','rear'].map((k,i)=>panel('proofs/fit_'+k,['正面','侧面','背面'][i]+'　× 1.15')).join('')}</main>
<footer>${panel('../../../reference/02_竖屏比赛目标画面','项目原图 02')}${panel('checks/high_driving','原版网页　× 1.00')}${panel('checks/fit_high_driving','实机起跑　× 1.15')}${panel('checks/fit_high_garage','实机选车　× 1.15')}</footer>`
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
 const p=await b.newPage({viewport:{width:1936,height:900}})
 const f=path.join(__dirname,'proofs/scale.html')
 fs.writeFileSync(f,html)
 await p.goto(pathToFileURL(f).href)
 await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
 await p.screenshot({fullPage:true,path:path.join(__dirname,'fit_board.png')})
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
