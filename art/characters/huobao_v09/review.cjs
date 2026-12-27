const {chromium}=require('playwright-core')
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url')
const url=f=>pathToFileURL(path.join(__dirname,f)).href
const r=JSON.parse(fs.readFileSync(path.join(__dirname,'checks.json')))
const phone=JSON.parse(fs.readFileSync(path.join(__dirname,'checks/mobile_1798344144418.json')))
const view=(file,title,tag='',cls='')=>`<section class="${cls}"><div>${title}<small>${tag}</small></div><figure><img src="${url(file.includes('/')?file:'views/'+file+'.png')}"></figure></section>`
const html=`<!DOCTYPE html><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{background:#f7f5ee;color:#182e3b;font:22px 'Microsoft YaHei',sans-serif;width:1960px;padding:0 40px;margin:0}
header,footer,section div{display:flex;align-items:center}
header{height:109px;border-bottom:2px solid #132e3e;gap:25px}
header b{background:#d23c22;color:white;transform:skew(-9deg);padding:6px 18px;font:italic 900 35px Arial}
header strong{font-size:46px;letter-spacing:2px}
header span{font-size:27px;font-weight:bold}
small{margin-left:auto;letter-spacing:2px;color:#576a71;font:700 17px 'Microsoft YaHei',Arial}
.row{display:grid;gap:16px}
.a{grid-template-columns:400px 550px 550px 332px}
section div{height:58px;font-weight:bold}
img{width:100%;display:block}
figure{margin:0;overflow:hidden}
.ref figure{height:660px}.ref img{width:2060px}
.stack{display:flex;flex-direction:column;gap:10px}
.stack section div{height:32px;font-size:19px}
.stack figure{height:322px}.stack img{margin-top:-4px}
.b{grid-template-columns:repeat(5,1fr);margin-top:5px}
.c{margin-top:27px;border-top:2px solid #1b3343;grid-template-columns:repeat(4,350px) 1fr}
.stats{padding:0 0 0 20px}
.stats b{font:900 59px Arial;color:#cf4128}
.stats p{margin:0 0 24px;font-size:20px;line-height:1.6}
.stats h3{font-size:23px;border-top:1px solid #a2acaf;margin:24px 0 15px;padding-top:19px}
.stats span{color:#be381f;font-size:26px;font-weight:800}
footer{margin-top:23px;padding:18px 0 24px;border-top:1px solid #98a4a6;font-size:18px;font-weight:600}
</style><header><b>V0.9</b><strong>火宝</strong><span>角色精修对照　/　赤焰号</span><small>极速岛屿　　TURBO ISLAND　 ·　 01 / 06</small></header>
<div class="row a">
${view('../../../reference/01_六角色六车设定.png','原始设定','图 01 局部','ref')}
${view('before_hero','精修前','V0.8　母模')}
${view('hero','精修后','V0.9　母模')}
<div class="stack">${view('before_face','面部　/　精修前')}${view('face','面部　/　精修后')}</div>
</div>
<div class="row b">${[['front','正面','FRONT'],['profile','侧面','SIDE'],['back','背面','BACK'],['drive','驾驶握姿','DRIVE'],['victory','胜利庆祝','VICTORY']].map(a=>view(...a)).join('')}</div>
<div class="row c">
${view('checks/garage.png','车库','WEB')}
${view('checks/online_host.png','联机驾驶','WEB')}
${view('checks/race_clean.png','单人比赛','WEB')}
${view('checks/race_finish.png','三圈结算','WEB')}
<div class="stats"><h3>iPhone 17　/　Safari 实测</h3>
<b>${phone.fps}</b>　<span>FPS</span>
<p>平均帧率 · 近景模型<br>${phone.width} × ${phone.height}　/　${(phone.elapsedMs/1000).toFixed(2)} 秒<br>P95 帧耗时　${phone.p95Ms} ms<br>超过 50 ms　${phone.over50} 帧</p>
<h3>运行资源</h3><p>近景　${r.lod[0].triangles.toLocaleString('en-US')} 三角形<br>远景　${r.lod[1].triangles.toLocaleString('en-US')} 三角形<br>37 根骨骼　/　3 段动画<br>材质　基础色、法线、ORM</p>
<h3>画面来源</h3><p>上两排为设定局部和 Blender 棚拍。<br>下排为桌面 Chrome 网页实拍。<br>右栏帧率来自独立的手机采样。</p></div></div>
<footer>前后对照使用相同相机、灯光与色彩变换　·　Blender Cycles 5.3.1<small>THREE.JS　R175　　 /　　 GLTF 2.0</small></footer>`
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const p=await b.newPage({viewport:{width:1960,height:1200}})
  const f=path.join(__dirname,'proofs','sheet.html')
  fs.mkdirSync(path.dirname(f),{recursive:true})
  fs.writeFileSync(f,html)
  await p.goto(pathToFileURL(f).href)
  await p.evaluate(async()=>{await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()))})
  await p.screenshot({path:path.join(__dirname,'huobao_v09_review.png'),fullPage:true})
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
