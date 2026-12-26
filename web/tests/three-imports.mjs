// Apply the same local Three.js mapping as dist/index.html when running Node tests.
export function resolve(specifier,context,nextResolve){
  if(specifier==='three'){
    return {url:new URL('../dist/vendor/three/three.module.min.js',import.meta.url).href,shortCircuit:true};
  }
  return nextResolve(specifier,context);
}
