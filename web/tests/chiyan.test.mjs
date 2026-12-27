// Check the deployed pair, including the invariants used by rigChiyan when
// it swaps geometry without re-parenting nodes or replacing live materials.
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

async function inspect(level){
  const data=await readFile(new URL('../dist/assets/cars/chiyan_fit_lod'+level+'.glb',import.meta.url));
  assert.equal(data.toString('ascii',0,4),'glTF');
  assert.equal(data.readUInt32LE(4),2);
  assert.equal(data.readUInt32LE(8),data.length);
  assert(data.length<512000);
  const end=20+data.readUInt32LE(12);
  const doc=JSON.parse(data.toString('utf8',20,end));
  const slots={},maps={};
  let triangles=0;
  for(const node of doc.nodes){
    const parts=doc.meshes[node.mesh].primitives;
    assert.equal(parts.length,1);
    const part=parts[0],mat=doc.materials[part.material];
    const position=doc.accessors[part.attributes.POSITION];
    if(node.name.startsWith('wheel_')){
      assert(Math.abs(node.translation[1]+position.min[1])<1e-5);
      assert.equal(node.translation[2]>0,node.name.includes('front'));
      assert.equal(node.translation[0]>0,node.name.endsWith('_l'));
    }
    if(mat.name==='chiyan_coach'){
      assert(mat.normalTexture&&mat.occlusionTexture&&mat.pbrMetallicRoughness.baseColorTexture);
      assert.equal(mat.occlusionTexture.index,mat.pbrMetallicRoughness.metallicRoughnessTexture.index);
      assert('TEXCOORD_0' in part.attributes&&'TANGENT' in part.attributes);
    }
    slots[node.name]=[node.translation,node.rotation,node.scale,mat.name];
    triangles+=doc.accessors[part.indices].count/3;
  }
  for(const name of ['scarlet_body','headlamps','brake_lights','steering','windscreen'])assert(slots[name]);
  for(const kind of ['wheel','link','strut']){
    for(const side of ['front_l','front_r','back_l','back_r'])assert(slots[kind+'_'+side]);
  }
  for(const image of doc.images){
    const view=doc.bufferViews[image.bufferView],start=end+8+(view.byteOffset||0);
    const png=data.subarray(start,start+view.byteLength);
    assert.equal(image.mimeType,'image/png');
    assert.equal(png.readUInt32BE(16),512);
    assert.equal(png.readUInt32BE(20),512);
    maps[image.name]=png;
  }
  assert.deepEqual(Object.keys(maps).sort(),['base_color','normal','orm']);
  assert(triangles<15000);
  console.log('PASS chiyan LOD',level,triangles,'triangles',data.length,'bytes');
  return {slots,maps,triangles};
}
const near=await inspect(0),far=await inspect(1);
assert.deepEqual(near.slots,far.slots);
assert(far.triangles<near.triangles);
for(const name in near.maps)assert(near.maps[name].equals(far.maps[name]),name);
console.log('PASS chiyan pivots, material slots and shared atlas');
