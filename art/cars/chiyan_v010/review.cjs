// Lay out the supplied reference, Cycles PNGs and unchanged browser captures.
const {chromium}=require('playwright-core')
const path=require('path'),{pathToFileURL}=require('url')
const url=file=>pathToFileURL(path.join(__dirname,file)).href
const cell=(file,title,desc='',cls='')=>'<section class="'+cls+'"><div>'+title+'<small>'+desc+'</small></div><figure><img src="'+url(file.includes('/')?file:'views/'+file+'.png')+'"></figure></section>'
const css=`<!doctype html><html lang="zh"><meta charset="utf-8"><style>
*{box-sizing:border-box}
body{margin:0;width:1920px;background:#f4f0e7;color:#182330;font:24px "Microsoft YaHei",sans-serif;padding:0 40px}
header,footer,section div{display:flex;align-items:center}
header{height:112px;border-bottom:3px solid #1a2841;gap:26px}
header b{background:#bf311e;color:#fff;transform:skewX(-12deg);padding:7px 20px;font:italic 900 34px Arial}
strong{font-size:49px;letter-spacing:3px}
header span{font-size:28px;font-weight:bold}
small{margin-left:auto;font:600 18px "Microsoft YaHei",Arial;color:#65707b;letter-spacing:1px}
article{display:grid;gap:16px}
section{min-width:0}
section div{height:64px;font-weight:bold}
figure{margin:0;overflow:hidden}
img{width:100%;display:block}
.top{grid-template-columns:488px 660px 660px}
.top figure{height:440px}
.ref img{width:2350px;margin-top:-242px;margin-left:-294px}
.three{grid-template-columns:repeat(3,1fr)}
.four{grid-template-columns:repeat(4,1fr)}
.four div{font-size:22px}
.game figure{height:796px;background:#162234}
.game img{height:100%;object-fit:contain}
footer{border-top:2px solid #1a2841;margin-top:27px;padding:21px 0 25px;font-size:20px;font-weight:bold}
</style>`
const header=txt=>'<header><b>V0.10</b><strong>赤焰号</strong><span>'+txt+'</span><small>极速岛屿　 /　 TURBO ISLAND　　 01　–　06</small></header>'
const render=header('火宝的机械增压赛车')+
 '<article class="top">'+cell('../../../reference/01_六角色六车设定.png','原始设定','图 01 局部','ref')+
 cell('hero','前方三分之四视角','BLENDER　/　CYCLES')+cell('seat','火宝乘坐效果','V0.9 驾驶骨骼')+'</article>'+
 '<article class="three">'+cell('front','正面','纵向镀铬格栅')+cell('side','侧面','轴距 2.268 m')+cell('rear','背面','后胎宽 0.528 m')+'</article>'+
 '<article class="four">'+cell('engine','外露引擎与三孔进气口')+cell('pipes','双侧排气与火焰涂装')+cell('dash','座舱与仪表')+cell('chase','背后视角与龙翼间隙')+'</article>'+
 '<footer>原设定只提供前侧视角，后轮局部被画框裁切。其余视角均由同一台三维母模渲染。<small>母模　142,468 三角面　　/　　LOD 0　14,000　　/　　LOD 1　8,278</small></footer>'
const game=header('风车岛实机画面对照')+'<article class="four game">'+
 cell('../../../reference/02_竖屏比赛目标画面.png','比赛目标','原始图 02')+cell('checks/garage.png','选车页','Chrome')+
 cell('checks/high_driving.png','六车起跑','Chrome')+cell('checks/online_host.png','联机氮气加速','房主视角')+
 '</article><footer>左侧为项目参考图。右侧三张均为本机 Chrome 的网页游戏截图，竖屏 9∶16。<small>THREE.JS　/　WEBGL 2</small></footer>'
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const p=await browser.newPage({viewport:{width:1920,height:900}})
  const fs=require('fs')
  fs.mkdirSync(path.join(__dirname,'proofs'),{recursive:true})
  for(const [file,html] of [['comparison',render],['game',game]]){
   const page='proofs/'+file+'.html'
   fs.writeFileSync(path.join(__dirname,page),css+html)
   await p.goto(url(page))
   await p.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode())))
   console.log('Layout',file,await p.evaluate(()=>[document.images.length,document.body.clientHeight]))
   await p.screenshot({path:path.join(__dirname,file+'.png'),fullPage:true})
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
