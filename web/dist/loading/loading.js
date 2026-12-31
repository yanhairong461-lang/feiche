(() => {
 const art=new URL('island.webp',document.currentScript.src).href;
 if(customElements.get('island-loading'))return;
 class IslandLoading extends HTMLElement{
 constructor(){
 super();
 const root=this.attachShadow({mode:'open'});
 root.innerHTML=`<style>
 :host{position:fixed;inset:0;z-index:9999;background:#082442;color:white;display:grid;place-items:center;font:700 16px Arial,'PingFang SC','Microsoft YaHei',sans-serif;touch-action:none;isolation:isolate;overflow:hidden}
 :host([hidden]){display:none}
 .page{position:relative;width:min(100vw,75vh);height:100%;background:linear-gradient(#0976e8,#7dddff 36%,#1b3860 76%);container-type:inline-size}
 .scene,.shade{position:absolute;inset:0;height:100%;width:100%;object-fit:cover}
 .scene{height:min(100%,195cqw);top:auto;bottom:0;mask-image:linear-gradient(transparent,#000 9%)}
 img{width:100%;height:100%;object-fit:cover}
 .scene{animation:breathe 10s ease-in-out infinite alternate;overflow:hidden}
 .scene:before,.scene:after{content:'';position:absolute;width:13%;aspect-ratio:1;background:radial-gradient(ellipse,#fffad6bb, #ff9c2266 28%,transparent 68%);border-radius:50%;left:22.5%;top:71%;animation:pulse .25s ease-in-out infinite alternate}
 .scene:after{left:35%;top:72%;animation-delay:-.13s}
 .glint{position:absolute;width:1.8cqw;height:1.8cqw;background:#fffee0;clip-path:polygon(50% 0,58% 42%,100% 50%,58% 58%,50% 100%,42% 58%,0 50%,42% 42%);animation:glint 3s ease infinite both}
 .spark{position:absolute;width:2px;height:2.6cqw;background:linear-gradient(transparent,#ffdf75,white);border-radius:100%;animation:fly 1.4s ease-in infinite both}
 @keyframes breathe{from{transform:scale(1)}to{transform:scale(1.026)}}
 @keyframes pulse{from{opacity:.5;transform:scale(.78)}to{opacity:.97;transform:scale(1.1)}}
 @keyframes fly{0%{transform:translate(0,0) rotate(40deg);opacity:0}24%{opacity:1}100%{transform:translate(-19cqw,23cqw) rotate(40deg) scaleY(1.9);opacity:0}}
 @keyframes glint{0%,45%,100%{transform:scale(0);opacity:0}65%{transform:scale(1.5);opacity:1}}
 .shade{background:linear-gradient(180deg,#0062a222,transparent 27%,transparent 73%,#071a3d70 82%,#041435f5)}
 header{position:absolute;top:max(6%,calc(env(safe-area-inset-top) + 12px));width:100%;text-align:center;filter:drop-shadow(0 4px 0 #063a72) drop-shadow(0 3px 6px #00386670);transform:rotate(-5deg) skewX(-12deg)}
 strong{font-size:min(14.2cqw,9vh);font-weight:1000;letter-spacing:-.05em;line-height:1.15;-webkit-text-stroke:.035em currentColor}
 em{font-style:normal;color:#ffdf35}
 small{display:flex;align-items:center;justify-content:center;gap:3cqw;letter-spacing:.24em;font-size:min(3.6cqw,2.6vh);font-weight:1000;margin-top:1cqw}
 small:before,small:after{content:'';width:9cqw;height:.32em;background:white}
 i{position:relative;overflow:hidden}i:after{content:"";position:absolute;inset:0;background:linear-gradient(100deg,transparent 30%,#fff9 50%,transparent 70%);animation:shine 2s linear infinite}@keyframes shine{from{transform:translateX(-105%)}to{transform:translateX(105%)}}footer{position:absolute;left:8%;right:8%;bottom:max(6%,calc(env(safe-area-inset-bottom) + 16px))}
 .line{display:flex;align-items:baseline;justify-content:space-between;text-shadow:0 2px 4px #071934;font-size:clamp(14px,4cqw,22px);gap:8px}
 b{font:italic 900 clamp(20px,6.5cqw,34px) Arial;color:#ffdf54}
 .track{margin-top:10px;background:#071833a8;box-shadow:0 0 0 1px #eaf6ff73;border-radius:16px;padding:2px;overflow:hidden}
 i{display:block;height:clamp(7px,2.1cqw,11px);border-radius:16px;background:repeating-linear-gradient(-60deg,transparent 0 10px,#fff4 10px 14px),linear-gradient(90deg,#ff9520,#ffdf38 80%,#fff7a3);transition:width .15s linear}
 .busy i{width:35%;animation:slide 1.3s ease-in-out infinite alternate}
 @keyframes slide{to{transform:translateX(185%)}}
 button{border:0;border-radius:25px;padding:10px 24px;color:#44210a;background:#ffda46;font:inherit}
 .exit{position:absolute;right:max(10px,env(safe-area-inset-right));top:max(10px,env(safe-area-inset-top));background:#072d59db;color:white;min-height:44px;padding:8px 16px;font-size:14px}
 button{cursor:pointer;white-space:nowrap}
 .scene.pending:before,.scene.pending:after,.pending .spark{display:none}
 .scene.pending{height:140cqw;bottom:10%;mask-image:linear-gradient(transparent,#000 14%,#000 80%,transparent)}
 @media(max-height:490px){header{top:15%}.exit{padding:5px 12px}}
 @media(prefers-reduced-motion:reduce){i:after,.busy i,.scene,.scene:before,.scene:after,.glint,.spark{animation:none}.spark,.glint{display:none}i{transition:none}}
 </style><div class="page"><div class="scene pending" aria-hidden="true"><img alt="" fetchpriority="high"></div><div class="shade"></div><header><strong>极速<em>岛屿</em></strong><small>TURBO ISLAND</small></header><footer><div class="line"><span role="status"></span><b></b><button hidden>重试</button></div><div role="progressbar" aria-label="加载进度" class="track"><i></i></div></footer></div><button class="exit" type="button">返回</button>`;
 const get=s=>root.querySelector(s);

 for(let n=0;n<16;n++){
 const a=document.createElement('div'),star=n<6;
 a.className=star?'glint':'spark';
 a.style.cssText='left:'+(star?49+n*7.6:(n%2?28:41)+(n*7%11)-5)+'%;top:'+(star?39.6+n%3*.8:74+n%4*.8)+'%;animation-delay:-'+(n*.607)+'s';
 get('.scene').append(a)
 }
 get('img').onerror=e=>{e.target.hidden=true;get('.scene').hidden=true};
 get('img').onload=e=>{
   const img=e.target,scene=get('.scene');
   // Avoid placing exhaust particles on an incomplete proof of the poster.
   const pending=img.naturalHeight<1.45*img.naturalWidth;
   scene.classList.toggle('pending',pending);
   if(pending)scene.querySelectorAll('.glint').forEach((g,n)=>g.style.top=(69+n%3)+'%');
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
