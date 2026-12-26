import fs from 'node:fs';
import {TRACK} from '../web/dist/course.js';
const {id,length,ds:spacing,half:halfWidth,pads,checks,stations,pts:points}=TRACK;
fs.writeFileSync(new URL('./track.json',import.meta.url),JSON.stringify({
  id,coordinateSystem:'WebGL Y up; Blender (x,-z,y)',length,spacing,halfWidth,pads,checks,stations,points
}));
console.log({length,spacing,rows:points.length,grade:Math.max(...points.map(p=>Math.abs(p.grade))),
  curvature:Math.max(...points.map(p=>Math.abs(p.curve)))});
console.log(stations.map(Math.round));
