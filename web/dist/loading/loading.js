(() => {
 const art=new URL('island.jpg',document.currentScript.src).href;
 if(customElements.get('island-loading'))return;
 class IslandLoading extends HTMLElement{
 constructor(){
 super();
 const root=this.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{position:fixed;inset:0;z-index:9999;color:white;display:grid;place-items:center;font:700 16px Arial,'PingFang SC','Microsoft YaHei',sans-serif;touch-action:none;isolation:isolate;overflow:hidden}
 :host([hidden]){display:none}
 :host{background:linear-gradient(#0876e8 8%,#3cacf9 22%,#3073a9 45%,#20385b 62%,#061832 93%)}
 .page{position:relative;width:min(100vw,calc(100vh * 787 / 1536));height:100%;container-type:inline-size}
 .scene{position:absolute;top:50%;width:100%;aspect-ratio:787/1536;transform:translateY(-50%);animation:breathe 10s ease-in-out infinite alternate;overflow:hidden}
 img,.shade{position:absolute;inset:0;width:100%;height:100%;object-fit:contain}
 .shade{background:linear-gradient(#0876e8,transparent 5%),linear-gradient(transparent 83%,#06183290 91%,#061832 100%)}
 .flare{position:absolute;width:12%;aspect-ratio:1;background:radial-gradient(ellipse,#fffbdabf,#ffa32066 32%,transparent 69%);border-radius:50%;left:23.1%;top:72.43%;animation:pulse .25s ease-in-out infinite alternate;mix-blend-mode:screen}
 .flare.second{left:35.8%;top:73.62%;animation-delay:-.13s}
 .glint{position:absolute;width:1.8cqw;height:1.8cqw;background:#fffee0;clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:glint 3s ease infinite both}
 .spark{position:absolute;width:2px;height:2.6cqw;background:linear-gradient(transparent,#ffdf75,white);border-radius:100%;animation:fly 1.4s ease-in infinite both}
 @keyframes breathe{from{transform:translateY(-50%) scale(.997)}to{transform:translateY(-50%)}}
 @keyframes pulse{from{opacity:.5;transform:scale(.78)}to{opacity:.97;transform:scale(1.1)}}
 @keyframes fly{0%{transform:translate(0,0) rotate(40deg);opacity:0}24%{opacity:1}100%{transform:translate(var(--dx),var(--dy)) rotate(40deg) scaleY(1.9);opacity:0}}
 @keyframes glint{0%,45%,100%{transform:scale(0);opacity:0}65%{transform:scale(1.5);opacity:1}}
 header{position:absolute;top:max(calc(50% - 80cqw),calc(env(safe-area-inset-top) + 11cqw));width:100%;text-align:center;filter:drop-shadow(0 4px 0 #063a72) drop-shadow(0 3px 6px #00386670);transform:translateY(-45%) rotate(-5deg) skewX(-12deg)}
 strong{font-size:14.2cqw;font-weight:1000;letter-spacing:-.05em;line-height:1.15;-webkit-text-stroke:.035em currentColor}
 em{font-style:normal;color:#ffdf35}
 small{display:flex;align-items:center;justify-content:center;gap:3cqw;letter-spacing:.24em;font-size:3.6cqw;font-weight:1000;margin-top:1cqw}
 small:before,small:after{content:'';width:9cqw;height:.32em;background:white}
 i{position:relative;overflow:hidden}i:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,#fff9 50%,transparent 70%);animation:shine 2s linear infinite}@keyframes shine{from{transform:translateX(-105%)}to{transform:translateX(105%)}}footer{position:absolute;left:8%;right:8%;bottom:max(calc(50% - 86cqw),calc(env(safe-area-inset-bottom) + 14px))}
 .line{display:flex;align-items:baseline;justify-content:space-between;text-shadow:0 2px 4px #071934;font-size:clamp(14px,4cqw,22px);gap:8px}
 b{font:italic 900 clamp(20px,6.5cqw,34px) Arial;color:#ffdf54}
 .track{margin-top:10px;background:#071833a8;box-shadow:0 0 0 1px #eaf6ff73;border-radius:16px;padding:2px;overflow:hidden}
 i{display:block;height:clamp(7px,2.1cqw,11px);border-radius:16px;background:repeating-linear-gradient(-60deg,transparent 0 10px,#fff4 10px 14px),linear-gradient(90deg,#ff9520,#ffdf38 80%,#fff7a3);transition:width .15s linear}
 .busy i{width:35%;animation:slide 1.3s ease-in-out infinite alternate}
 @keyframes slide{to{transform:translateX(185%)}}
 button{border:0;border-radius:25px;padding:10px 24px;color:#44210a;background:#ffda46;font:inherit}
 .exit{position:absolute;right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));background:#072d59db;color:white;min-height:44px;padding:8px 16px;font-size:14px}
 button{cursor:pointer;white-space:nowrap}
 .pending .flare,.pending .spark,.pending .glint{display:none}
 @media(max-height:650px){footer{bottom:max(4%,calc(env(safe-area-inset-bottom) + 6px))}}
 @media(max-height:490px){.exit{padding:5px 12px}.line{font-size:12px}footer{left:1%;right:1%;bottom:max(2%,env(safe-area-inset-bottom))}footer button{padding:6px 10px}.track{margin-top:4px}}
 @media(max-width:359px){.exit{padding:6px 11px;min-height:36px}}
 @media(prefers-reduced-motion:reduce){i:after,.busy i,.scene,.flare,.glint,.spark{animation:none}.spark,.glint{display:none}i{transition:none}}
 </style><div class="page"><div class="scene pending" aria-hidden="true"><img alt="" fetchpriority="high"><div class="shade"></div><div class="flare"></div><div class="flare second"></div></div><header><strong>极速<em>岛屿</em></strong><small>TURBO ISLAND</small></header><footer><div class="line"><span role="status"></span><b></b><button hidden>重试</button></div><div role="progressbar" aria-label="加载进度" class="track"><i></i></div></footer></div><button class="exit" type="button">返回</button>`;
 const get=s=>root.querySelector(s);

 // Points are expressed in the unscaled poster's native pixel space.
 const sea=[[480,622],[515,613],[543,628],[625,616],[661,610],[716,674]];
 for(let n=0;n<16;n++){
   const a=document.createElement('div'),star=n<sea.length;
   const [x,y]=star?sea[n]:(n%2?[229,1160]:[329,1178]);
   a.className=star?'glint':'spark';
   a.style.cssText='left:'+100*x/787+'%;top:'+100*y/1536+'%;--dx:-'+(5+n%5*1.2)+'cqw;--dy:'+(4+n%4*1.6)+'cqw;animation-delay:-'+(n*.607)+'s';
   get('.scene').append(a)
 }
 get('img').onerror=e=>{e.target.hidden=true;get('.scene').hidden=true};
 get('img').onload=e=>{
   const img=e.target;
   if(img.naturalWidth===787&&img.naturalHeight===1536)get('.scene').classList.remove('pending')
 };
 get('img').src=art;
 this.label=get('span');this.num=get('b');this.bar=get('.track');this.fill=get('i');this.retry=get('button');
 this.cancel=get(".exit");
 }
 update(value=null,label='正在加载风车岛'){
 this.hidden=false;this.retry.onclick=null;this.retry.hidden=true;this.bar.hidden=false;
 if(this.label.textContent!==label)this.label.textContent=label;
 const known=Number.isFinite(value);
 this.bar.classList.toggle('busy',!known);
 const p=Math.min(100,Math.max(0,Math.floor(value||0)));
 this.num.textContent=known?p+'%':'';
 this.fill.style.width=known?p+'%':'';
 if(known)this.bar.setAttribute('aria-valuenow',p);else this.bar.removeAttribute('aria-valuenow');
 }
 fail(restart,message='地图加载失败'){
 this.update(null,message);this.bar.hidden=true;this.retry.hidden=false;
 this.retry.onclick=()=>{this.update();restart()};
 }
 finish(){this.hidden=true;this.retry.onclick=null;this.cancel.onclick=null}
 }
 customElements.define('island-loading',IslandLoading);
})();
