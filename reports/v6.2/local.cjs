const {spawn}=require('child_process')
module.exports=async fn=>{
 const s=spawn(process.execPath,['server.mjs'],{cwd:__dirname+'/../../web',env:{...process.env,PORT:0,LAN:'0'},stdio:['ignore','pipe','inherit']})
 try{
 const url=await new Promise((ok,no)=>{
  const id=setTimeout(()=>no(Error('server timeout')),10000)
  s.stdout.on('data',data=>{const m=data.toString().match(/http:\/\/127\.0\.0\.1:\d+/);if(m){clearTimeout(id);ok(m[0])}})
 })
 await fn(url)
 }finally{s.kill()}
}
