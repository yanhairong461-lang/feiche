// Lay out only the saved Cycles renders and browser captures. Never render concept art in the game.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url')
const dims=require('./dimensions.json')
const roster=['火宝 · 赤焰号','米卡 · 青澜号','闪闪 · 雷鸣号','咕噜 · 月影号','石墩 · 林虎号','泡泡 · 深蓝号']
const names=Object.keys(dims)
const colors=['#FF8263','#62F2DD','#FFC841','#CBA7FF','#B0DE7A','#60CDFF']
const img=file=>'<img src="'+file+'.png">'
const style=`*{box-sizing:border-box}body{background:#0c1a2c;color:#f3f7fb;font:19px "Microsoft YaHei",sans-serif;margin:0}
img{display:block;width:100%}
header{display:flex;align-items:center;justify-content:space-between;padding:30px 34px 26px}
h1{margin:0;letter-spacing:1px;font-size:36px}
small{color:#90aec9;letter-spacing:2px;font-size:16px}
.grid{display:grid;gap:12px;padding:0 26px 26px}
.cell{background:#182b40;border-radius:12px;overflow:hidden}
b{font-size:22px;display:block;padding:14px 0 6px}
.cols{display:grid;grid-template-columns:repeat(6,1fr);text-align:center;font-size:17px;background:#192c43;padding:3px 0 17px}
.label{text-align:center;padding:12px 0 16px;font-weight:bold}
aside{padding:18px 32px;color:#aec3d9}
`
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
 async function page(file,w,title,desc,body){
   const p=await browser.newPage({viewport:{width:w,height:710}})
   const html='<base href="'+pathToFileURL(__dirname+path.sep).href+'"><meta charset="utf-8"><style>'+style+'</style><header><h1>'+title+'</h1><small>'+desc+'</small></header>'+body
   await p.goto(pathToFileURL(path.join(__dirname,'dimensions.json')).href)
   await p.setContent(html)
   await p.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
   await p.screenshot({path:path.join(__dirname,file+'.png'),fullPage:true})
   await p.close()
 }
 const grid=(cols,list)=>'<div class="grid" style="grid-template-columns:repeat('+cols+',1fr)">'+list.join('')+'</div>'
 const cell=(file,name,color)=>'<div class="cell">'+img(file)+'<div class="label" style="color:'+color+'">'+name+'</div></div>'
 await page('heroes',1620,'极速岛屿　/　六组人车','V2.1　　BLENDER  ·  CYCLES　　统一镜头与灯光',grid(3,names.map((n,i)=>cell('views/'+n,roster[i],colors[i]))))
 const columns=names.map((n,i)=>{
   const d=dims[n][0]
   return '<div><b style="color:'+colors[i]+'">'+roster[i]+'</b>'+[d.length,d.width,d.wheelbase].map(x=>x.toFixed(3)).join('　/　')+'</div>'
 }).join('')
 await page('lineup',1920,'极速岛屿　/　统一比例检查','V2.1　　 车长　/　车宽　/　轴距　　 单位 m',
   '<div class="cols">'+columns+'</div>'+img('review')+'<aside>从上至下为正面、侧面、背面、后方斜视。六列采用相同正交比例，尺寸取游戏近景网格，包含轮胎及外部附件。</aside>')
 if(fs.existsSync(path.join(__dirname,'checks/chase_5.png')))
   await page('chase',1696,'风车岛　/　追尾视角','V2.1　　 CHROME  ·  WEBGL　　 9∶16',grid(6,names.map((n,i)=>cell('checks/chase_'+i,roster[i],colors[i]))))
 if(fs.existsSync(path.join(__dirname,'checks/v21_high_driving.png')))
   await page('game',1680,'风车岛　/　游戏画面核对','V2.1　　 目标图与网页截图',grid(4,[
     cell('../../reference/v21/00_race_art_target','原始目标图　·　仅供对照','#faca69'),
     cell('checks/v21_high_driving','单人比赛　·　Chrome','#ffffff'),
     cell('checks/online_host','联机房主　·　火宝','#ffffff'),
     cell('checks/online_guest','联机客人　·　米卡','#ffffff')]))
 console.log('PASS boards')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
