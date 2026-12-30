// Compare actual chunk-sourced mask pixels to a whole-zone union reference.
// No fabricated terrain: source payloads from real authored zone exports.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {terrainMask,baseGrassMask,extendRoadShape,HABITAT_MASK,ROAD_CORE_MASK,ROAD_SHOULDER_MASK} from '../web/natural-terrain.js';
const roots=process.argv.slice(2);
if(!roots.length)roots.push('.');
const groups=['meadow','riparian_grass','forest_floor','rocky_ground','shrine_ground','packed_earth','stone_wear'];
let tested=0,partial=0,maxBytes=0,maxTime=0;
function read(root,file){return JSON.parse(fs.readFileSync(path.join(root,'web/chunks',file)))}
function shapes(records,group,z){
 if(group==='road-shoulder'||group==='road-dirt'||group==='road-paved'){
  return records.filter(r=>r.category==='paths'&&(group==='road-shoulder'||(group==='road-dirt'?r.data.kind==='dirt':r.data.kind!=='dirt')))
   .map(r=>extendRoadShape({bounds:[r.data.x,r.data.y,r.data.w,r.data.h]},z.width_px,z.height_px));
 }
 return records.filter(r=>['field_habitats','ground_patches'].includes(r.category)&&r.data.surface===group)
  .map(r=>({bounds:r.data.bounds,outline:r.data.surface_outline}));
}
function style(group){
 if(group==='road-shoulder')return ROAD_SHOULDER_MASK;
 if(group.startsWith('road-'))return ROAD_CORE_MASK;
 return {...HABITAT_MASK,salt:17+groups.indexOf(group)*11};
}
function at(mask,x,y){
 if(!mask)return 0;
 const ix=Math.floor((x-mask.x)/mask.step),iy=Math.floor((y-mask.y)/mask.step);
 if(ix<0||iy<0||ix>=mask.width||iy>=mask.height)return 0;
 return mask.alpha[iy*mask.width+ix];
}
function compare(chunk,z,mask,full,step,name){
 const [l,t,r,b]=chunk.bounds_px,o=z.exterior_origin_px;
 const left=Math.floor((l+o[0])/step)*step,top=Math.floor((t+o[1])/step)*step;
 const right=Math.ceil((r+o[0])/step)*step,bottom=Math.ceil((b+o[1])/step)*step;
 if(mask){
  assert(mask.width<=(r-l)/step+2&&mask.height<=(b-t)/step+2);
  maxBytes=Math.max(maxBytes,mask.alpha.byteLength+(r-l)*(b-t)*4+mask.width*mask.height*4);
 }
 for(let y=top+step/2;y<bottom;y+=step)for(let x=left+step/2;x<right;x+=step){
  const a=at(mask,x,y),v=at(full,x,y);
  assert.equal(a,v,`${z.zone_id} ${chunk.cx},${chunk.cy} ${name} global ${x},${y}`);
  if(a>0&&a<255)partial++;
  tested++;
 }
}
for(const root of roots){
 const index=read(root,'index.json');
 assert(index.collision_halo_px>=64);
 const outdoors=index.zones.filter(z=>z.space_id);
 const roads=new Map();
 for(const z of outdoors){
  const o=z.exterior_origin_px,zone=[0,0,z.width_px,z.height_px];
  const chunks=z.chunks.map(entry=>read(root,entry.path));
  const all=[...new Map(chunks.flatMap(ch=>ch.records.map(r=>[r.id,r]))).values()];
  const fullBase=baseGrassMask(zone,o);
  for(const c of chunks)compare(c,z,baseGrassMask(c.bounds_px,o),fullBase,4,'base-grass');
  for(const group of [...groups,'road-shoulder','road-dirt','road-paved']){
   const st=style(group),allShapes=shapes(all,group,z);
   if(!allShapes.length)continue;
   const full=terrainMask(zone,o,allShapes,st);
   if(group==='road-dirt')roads.set(z.zone_id,full);
   for(const c of chunks){
    const now=performance.now();
    const mask=terrainMask(c.bounds_px,o,shapes(c.records,group,z),st);
    maxTime=Math.max(maxTime,performance.now()-now);
    compare(c,z,mask,full,st.step,group);
   }
  }
 }
 for(const link of index.links.filter(l=>l.travel_mode==='walk_seam')){
  const a=roads.get(link.ends[0].zone_id),b=roads.get(link.ends[1].zone_id);
  assert(a&&b);
  // The authored approach lanes stay fully painted across the actual seam.
  const cy=(link.corridor_y[0]+link.corridor_y[1])/2;
  assert(at(a,link.global_seam_x-2,cy)>=238,'left road must reach seam');
  assert(at(b,link.global_seam_x+2,cy)>=238,'right road must continue across seam');
 }
 console.log('PASS actual chunk source',root);
}
assert(partial>500,'natural feather mask must contain non-binary coverage');
assert(maxBytes<2*1024*1024,'one scratch layer + mask stay under 2 MiB');
console.log(`PASS ${tested.toLocaleString()} exact global aligned alpha samples vs whole-zone reference; ${partial.toLocaleString()} feather samples; scratch canvases max ${maxBytes} bytes, max individual Node-mask ${Math.round(maxTime)}ms (not a device benchmark).`);
