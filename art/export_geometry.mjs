import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
import {environment,makeCar} from '../web/dist/render.js';import {TRACK,RACERS} from '../web/dist/race.js';
const root=path.dirname(fileURLToPath(import.meta.url)),target=path.join(root,'mesh_exchange');
fs.mkdirSync(target,{recursive:true});
function write(name,obj){const vertices=obj.vertices;fs.writeFileSync(path.join(target,name+'.bin'),Buffer.from(vertices.buffer,vertices.byteOffset,vertices.byteLength));return{name,vertices:vertices.length/9,groups:obj.groups};}
const items=[write('island',environment(null))];for(let i=0;i<6;i++)items.push(write('car_'+(i+1),makeCar(null,i)));
fs.writeFileSync(path.join(target,'manifest.json'),JSON.stringify({format:'Float32 LE interleaved position xyz, normal xyz, color srgb',items},null,2));
fs.writeFileSync(path.join(root,'track.json'),JSON.stringify({coordinateSystem:'WebGL X right, Y up, Z forward; Blender (x,-z,y)',length:TRACK.length,spacing:TRACK.ds,halfWidth:TRACK.half,pads:TRACK.pads,points:TRACK.pts},null,2));
console.log('Exported source mesh and track',items.map(x=>[x.name,x.vertices]));
