// Increment when changing released GLBs, maps, textures or recorded layers.
export const release='ti62-68d58f9-1'
export function asset(url){
 return url.startsWith('./assets/')?url+'?v='+release:url
}

// CacheStorage is optional on mobile HTTP. Keep one validated deck response.
// Other GLBs follow the normal HTTP cache, without a second JS copy.
export async function loadDeck(loader){
  const url=asset('./assets/windmill_mountain.glb')
  const parse=async response=>{
    const data=await response.arrayBuffer()
    if(data.byteLength<20||data.byteLength>32*1024**2)throw Error('地图大小异常')
    const view=new DataView(data)
    if(view.getUint32(0,true)!==0x46546c67||view.getUint32(4,true)!==2||
      view.getUint32(8,true)!==data.byteLength)throw Error('地图下载不完整')
    const {scene}=await loader.parseAsync(data,'./assets/')
    if(!scene.getObjectByName('Road_Surface_and_Markings')?.geometry?.index?.count)throw Error('缺少道路')
    return scene
  }
  let cache
  try{
    cache=await globalThis.caches?.open('ti-racing-deck')
    const hit=await cache?.match(url)
    if(hit){
      try{const scene=await parse(hit);performance.mark('deckCacheHit');return scene}
      catch{await cache.delete(url)}
    }
  }catch{cache=null}
  const response=await fetch(url,{priority:'high'})
  if(!response.ok)throw Error('地图请求失败 '+response.status)
  const backup=cache?response.clone():null
  const scene=await parse(response)
  if(cache){
    const key=new URL(url,location.href).href
    cache.keys().then(async keys=>{
      for(const item of keys)if(item.url!==key)await cache.delete(item)
      await cache.put(url,backup)
    }).catch(()=>{})
  }
  return scene
}
