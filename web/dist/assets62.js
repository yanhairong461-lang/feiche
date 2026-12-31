// Increment when changing released GLBs, maps, textures or recorded layers.
export const release='ti62-68d58f9-1'
export function asset(url){
 return url.startsWith('./assets/')?url+'?v='+release:url
}
