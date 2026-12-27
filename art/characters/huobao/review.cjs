// Lay out the original and the unretouched Blender frames on one review sheet.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const {pathToFileURL}=require('node:url')
const here=f=>pathToFileURL(path.join(__dirname,f)).href
const test=JSON.parse(fs.readFileSync(path.join(__dirname,'readback.json')))
const html=`<!doctype html><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{width:1696px;margin:0;padding:0 38px;background:#f6f4ee;color:#1c2b3c;font:22px "Microsoft YaHei",sans-serif}
header,footer,.row,.name{display:flex;align-items:center}
header{height:110px;border-bottom:2px solid #27384b;gap:20px}
strong{font-size:49px;letter-spacing:2px;line-height:1}
b{font-size:25px;letter-spacing:1px}
i{font:800 italic 36px Arial;background:#d63821;color:white;padding:6px 19px 6px 14px;transform:skew(-9deg)}
small{font:700 16px Arial;letter-spacing:2.3px;color:#697379;margin-left:auto}
.row{gap:15px}.row section{flex:1;min-width:0}
.row section.ref{flex:0 0 430px}
.name{height:60px;font-weight:700;gap:13px}
em{font:italic bold 18px Arial;color:#c73621}
.frame{position:relative;overflow:hidden;height:696px;background:#354152}
img{width:100%;display:block}
.ref img{width:2177.3px}
.lower .frame{height:472px}
.lower .face img{width:120%;margin-left:-10%}
.lower{margin-top:6px}
footer{margin-top:25px;height:66px;border-top:1px solid #9ba3ad;font-size:18px;justify-content:space-between}
footer span{display:flex;gap:15px;align-items:center}
footer span:before{content:'';width:23px;height:9px;transform:skew(-25deg);background:#d63821}
</style><header><i>01</i><strong>火宝</strong><b>红龙赛车手　/　独立站姿</b><small>极速岛屿　　TURBO ISLAND　 ·　 CHARACTER STUDY</small></header>
<div class="row">${[
 ['A','原始设定','图 01 局部','../../../reference/01_六角色六车设定.png','ref'],
 ['B','三分之四视角','BLENDER 母模','views/hero.png',''],
 ['C','同角度减面模型','GLB 回读','views/runtime.png','']
].map(panel).join('')}</div>
<div class="row lower">${[['D','正面','FRONT','front'],['E','侧面','SIDE','profile'],['F','背面','BACK','back'],['G','眉眼与笑口','DETAIL','face']].map(([id,title,sub,file])=>panel([id,title,sub,'views/'+file+'.png',file])).join('')}</div>
<footer><span>母模与 GLB 均由 Blender Cycles 渲染　·　站立待机第 1 帧</span><div>GLB　${test.triangles.toLocaleString('en-US')} 三角形　 /　${test.joints} 根骨骼　 /　3 张 1024 × 1024 贴图</div></footer>`
function panel([id,title,sub,src,cls]){
 return `<section class="${cls}"><div class="name"><em>${id}</em>${title}<small>${sub}</small></div><div class="frame"><img src="${here(src)}"></div></section>`
}
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1696,height:1495}})
  const file=path.join(__dirname,'proofs','review.html')
  fs.mkdirSync(path.dirname(file),{recursive:true})
  fs.writeFileSync(file,html)
  await p.goto(pathToFileURL(file).href)
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
  await p.screenshot({path:path.join(__dirname,'huobao_review.png'),fullPage:true})
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
