// Compose evidence from Chrome PNGs and the supplied original, no scene synthesis.
const {chromium}=require('playwright-core')
const fs=require('node:fs'),path=require('node:path')
const pic=f=>'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,f+'.png')).toString('base64')
;(async()=>{
  const browser=await chromium.launch({channel:'chrome'})
  try{
    const page=await browser.newPage({viewport:{width:1344,height:1000}})
    async function board(file,title,items,cols){
      await page.setContent(`<!doctype html><meta charset="utf-8"><style>
        *{box-sizing:border-box} body{margin:0;background:#071927;color:#edf7ff;font-family:"Microsoft YaHei",sans-serif}
        main{padding:26px 30px 32px} h1{margin:0;font-size:29px} small{color:#78e8d2;font-size:18px;letter-spacing:3px;float:right}
        section{display:grid;grid-template-columns:repeat(${cols},1fr);gap:18px}
        figure{margin:0}figcaption{font-size:20px;padding:16px 0 10px;color:#aed7ef}
        img{width:100%;aspect-ratio:9/16;object-fit:contain;display:block;background:#102b40}
      </style><main><h1><small>TURBO ISLAND　/　V2.1</small>${title}</h1><section>${
        items.map(([src,label])=>`<figure><figcaption>${label}</figcaption><img src="${pic(src)}"></figure>`).join('')
      }</section></main>`)
      await page.locator('main').screenshot({path:path.join(__dirname,file+'.png')})
    }
    await board('compare','风车岛　·　起跑后约 2.3 秒',[
      ['../../reference/v21/00_race_art_target','V2.1 原始目标图'],
      ['before/grid','改动前　/　Chrome 实机'],
      ['after/grid','精修后　/　Chrome 实机']],3)
    await board('island','风车岛　·　同一局实机驾驶',[
      ['after/boost','瀑布穿越　/　氮气'],
      ['after/at8','盘山上坡　/　风车'],
      ['after/at21','高位弯道　/　海岸'],
      ['after/at35','下层公路　/　岩壁']],4)
    await board('lineup','六组人车　·　网页车库',['火宝　赤焰号','米卡　青澜号','闪闪　雷鸣号','咕噜　月影号','石墩　林虎号','泡泡　深蓝号'].map((name,id)=>['after/garage'+id,name]),3)
  }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
