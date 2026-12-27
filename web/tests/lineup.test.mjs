import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import * as modules from 'node:module';
import {resolve} from './three-imports.mjs';
import {RACERS} from '../dist/race.js';

if(modules.registerHooks)modules.registerHooks({resolve});
else modules.register('./three-imports.mjs',import.meta.url);
const {names,ports}=await import('../dist/lineup.js');
assert.equal(names.length,RACERS.length);
assert.equal(ports.length,names.length);
const images=new Map(),lengths=[],bodies=new Set();
for(const [id,name] of names.entries()){
  for(const type of ['driver','kart']){
    let layout,near;
    for(const lod of [0,1]){
      const file=name+'_'+type+lod+'.glb';
      const buf=await readFile(new URL('../dist/assets/v21/'+file,import.meta.url));
      assert.equal(buf.toString('ascii',0,4),'glTF');
      assert.equal(buf.readUInt32LE(8),buf.length);
      assert(buf.length<512000,file);
      const end=20+buf.readUInt32LE(12);
      const doc=JSON.parse(buf.toString('utf8',20,end));
      assert.equal(doc.images.length,3);
      for(const img of doc.images){
        const view=doc.bufferViews[img.bufferView],offset=end+8+(view.byteOffset||0);
        const png=buf.subarray(offset,offset+view.byteLength);
        if(!images.has(img.name))images.set(img.name,png);
        assert(png.equals(images.get(img.name)),file+' incompatible atlas '+img.name);
      }
      const nodes=Object.fromEntries(doc.nodes.map(n=>[n.name,n]));
      const slots=doc.nodes.map(n=>[n.name,n.translation,n.rotation,n.scale]).sort(([a],[b])=>a.localeCompare(b));
      let triangles=0;
      for(const n of doc.nodes)for(const p of doc.meshes[n.mesh].primitives){
        triangles+=doc.accessors[p.indices].count/3;
      }
      assert(triangles>0&&triangles<(type==='driver'?10000:15000),file);
      if(!lod){layout=slots;near=triangles}
      else {assert.deepEqual(slots,layout,file);assert(triangles<near,file)}
      if(type==='driver'){
        for(const key of ['arm_l','arm_r','helmet','pilot',id===1?'smile':'eyes'])assert(nodes[key],file+' missing '+key);
        continue;
      }
      assert(nodes.steering&&nodes.brake_lights&&nodes.running_lights,file);
      for(const side of ['l','r']){
        const [x,y,z]=nodes['wheel_front_'+side].translation;
        const [a,b,c]=nodes['wheel_back_'+side].translation;
        assert(x===a&&y===b&&y>0&&z>0&&c<0&&Math.sign(x)===(side==='l'?1:-1),file);
      }
      if(!lod){
        const body=doc.meshes[nodes.coachwork.mesh].primitives[0];
        const shape=doc.accessors[body.attributes.POSITION];
        bodies.add(shape.count);
        let lo=Infinity,hi=-Infinity;
        for(const n of doc.nodes)for(const p of doc.meshes[n.mesh].primitives){
          const a=doc.accessors[p.attributes.POSITION],z=n.translation?.[2]||0;
          lo=Math.min(lo,z+a.min[2]);hi=Math.max(hi,z+a.max[2]);
        }
        lengths.push(hi-lo);
      }
    }
  }
}
assert.equal(images.size,3);
assert.equal(bodies.size,6);
const sorted=lengths.slice().sort((a,b)=>a-b);
assert(Math.abs(lengths[names.indexOf('paopao')]/((sorted[2]+sorted[3])/2)-1)<.1);
console.log('PASS V2.1 GLB contracts, atlas, dimensions and LOD budgets');
