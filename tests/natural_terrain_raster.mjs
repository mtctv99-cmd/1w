// Real Canvas2D implementation (@napi-rs/canvas) + actual generated PNGs and
// exported authored chunks. QA raster only, not a gameplay/browser simulation.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {TerrainLayerPainter,terrainMask,baseGrassMask,extendRoadShape,HABITAT_MASK,ROAD_CORE_MASK,ROAD_SHOULDER_MASK,EARTH_MASK} from '../web/natural-terrain.js';
const {createCanvas,loadImage,DOMMatrix,ImageData}=createRequire(import.meta.url)('@napi-rs/canvas');
// The real Canvas2D objects serve the module's two scratch surface allocations.
globalThis.DOMMatrix=DOMMatrix;globalThis.ImageData=ImageData;
globalThis.document={createElement(name){assert.equal(name,'canvas');return createCanvas(1,1)}};
const painter=new TerrainLayerPainter(),cwd=process.cwd(),qa=process.env.TERRAIN_QA_DIR||path.join(cwd,'qa');
fs.mkdirSync(qa,{recursive:true});
const roots=[[cwd,'thanh_khe_thon'],[cwd,'thanh_khe_ngoai_vuc']];
const tex={};
for(const [key,file] of Object.entries({grass:'terrain/natural-grass.png',meadow:'terrain/natural-meadow.png',forest:'terrain/natural-forest.png',earth:'terrain/natural-earth.png',stone:'terrain/cobble.png',scree:'biome/scree.png',water:'terrain/water.png'}))
 tex[key]=await loadImage(path.resolve('web/assets',file));
const materials={meadow:['meadow',128,.72],riparian_grass:['meadow',128,.78],forest_floor:['forest',128,.92],rocky_ground:['scree',64,.74],shrine_ground:['earth',128,.68],packed_earth:['earth',128,.84],stone_wear:['stone',64,.76]};
const surfaces=Object.keys(materials);
function pattern(ctx,im,size,o){const p=ctx.createPattern(im,'repeat');p.setTransform(new DOMMatrix().translate(-o[0],-o[1]).scale(size/im.width,size/im.height));return p}
function drawGround(records,rect,z){
 const [l,t,r,b]=rect,o=z.exterior_origin_px;
 const cv=createCanvas(r-l,b-t),c=cv.getContext('2d');
 c.imageSmoothingEnabled=false;c.translate(-l,-t);
 c.fillStyle=pattern(c,tex.grass,128,o);c.fillRect(l,t,r-l,b-t);
 painter.draw(c,tex.meadow,128,rect,o,baseGrassMask(rect,o));
 for(const [i,surface] of surfaces.entries()){
  const shapes=records.filter(q=>['ground_patches','field_habitats'].includes(q.category)&&q.data.surface===surface)
    .map(q=>({bounds:q.data.bounds,outline:q.data.surface_outline}));
  if(!shapes.length)continue;
  const [key,repeat,opacity]=materials[surface];
  painter.draw(c,tex[key],repeat,rect,o,terrainMask(rect,o,shapes,{...HABITAT_MASK,salt:17+i*11,opacity}));
 }
 const river=z.river;
 if(river.width>0){
  const shores=[{bounds:[river.x-17,0,17,z.height_px]},{bounds:[river.x+river.width,0,17,z.height_px]}];
  painter.draw(c,tex.meadow,128,rect,o,terrainMask(rect,o,shores,{...EARTH_MASK,inner:5,outer:9,roughness:4,opacity:.76,salt:61}));
 }
 const paths=records.filter(q=>q.category==='paths').map(q=>q.data);
 const shape=p=>extendRoadShape({bounds:[p.x,p.y,p.w,p.h]},z.width_px,z.height_px);
 const dirt=paths.filter(p=>p.kind==='dirt').map(shape),paved=paths.filter(p=>p.kind!=='dirt').map(shape);
 painter.draw(c,tex.earth,128,rect,o,terrainMask(rect,o,[...dirt,...paved],ROAD_SHOULDER_MASK));
 painter.draw(c,tex.earth,128,rect,o,terrainMask(rect,o,dirt,ROAD_CORE_MASK));
 painter.draw(c,tex.stone,64,rect,o,terrainMask(rect,o,paved,ROAD_CORE_MASK));
 if(river.width>0){
  c.fillStyle=pattern(c,tex.water,64,o);c.fillRect(river.x,0,river.width,z.height_px);
  c.fillStyle=pattern(c,tex.stone,64,o);
  for(const [lo,hi] of river.bridges)c.fillRect(river.x-9,lo,river.width+18,hi-lo);
 }
 return cv;
}
let compared=0,maxBuild=0,totalBuild=0,buildCount=0;
const seamPixels=new Map();
const earthTile=createCanvas(128,128);
earthTile.getContext('2d').drawImage(tex.earth,0,0);
for(const [source,id] of roots){
 const index=JSON.parse(fs.readFileSync(path.join(source,'web/chunks/index.json')));
 const z=index.zones.find(z=>z.zone_id===id),chunks=z.chunks.map(x=>JSON.parse(fs.readFileSync(path.join(source,'web/chunks',x.path))));
 const all=[...new Map(chunks.flatMap(c=>c.records.map(q=>[q.id,q]))).values()];
 const complete=drawGround(all,[0,0,z.width_px,z.height_px],z);
 const cv=createCanvas(z.width_px,z.height_px),ctx=cv.getContext('2d');
 for(const chunk of chunks){
  const start=performance.now(),part=drawGround(chunk.records,chunk.bounds_px,z),ms=performance.now()-start;
  maxBuild=Math.max(maxBuild,ms);totalBuild+=ms;buildCount++;
  const [x,y,r,b]=chunk.bounds_px;
  ctx.drawImage(part,x,y);
 }
 // Exact actual RGBA raster seam comparison to rendering in one zone canvas.
 // Testing only terrain layers (not actor/riverbank overlays).
 const actual=ctx.getImageData(0,0,z.width_px,z.height_px).data;
 const ref=complete.getContext('2d').getImageData(0,0,z.width_px,z.height_px).data;
 let worst=0,mismatch=0;
 for(let i=0;i<actual.length;i++){
   worst=Math.max(worst,Math.abs(actual[i]-ref[i]));
   if(Math.abs(actual[i]-ref[i])>2)mismatch++;
   compared++;
 }
 assert.equal(mismatch,0,`${id} real Canvas2D chunk vs full raster differences ${mismatch}/${actual.length}, worst ${worst}`);
 fs.writeFileSync(path.join(qa,id+'-natural-ground.png'),cv.toBuffer('image/png'));
 // Both actual owner road lanes have the same material and global phase.
 const globalX=id==='thanh_khe_thon'?1023:1024,globalY=281;
 const localX=globalX-z.exterior_origin_px[0],localY=globalY-z.exterior_origin_px[1];
 const sampled=[...ctx.getImageData(localX,localY,1,1).data];
 const expected=[...earthTile.getContext('2d').getImageData((globalX%128+128)%128,(globalY%128+128)%128,1,1).data];
 assert(sampled.every((v,i)=>Math.abs(v-expected[i])<=1),'actual seam-core road pixel equals same global generated earth tile (one-channel compositor rounding)');
 seamPixels.set(id,{globalX,globalY,sampled});
 // Actual generated prop art on authored feet coordinates; internal QA
 // raster context only, no fake NPC/player state or gameplay screenshot.
 const layers=[];
 for(const r of all){
  if(r.category==='trees'){
   const [x,y]=r.data;layers.push({x,y:y+9,id:'prop-tree.png'});
  }else if(r.category==='props'&&!r.data.kind.startsWith('interior-')){
   const d=r.data;layers.push({x:d.x,y:d.y,id:'prop-'+d.kind+'.png',width:d.art_width});
  }else if(r.category==='buildings'){
   const b=r.data;layers.push({x:b.x+b.w/2,y:b.y+b.h,id:'building-'+b.kind+'.png',width:b.w});
  }
 }
 const images=new Map();
 for(const layer of layers.sort((a,b)=>a.y-b.y)){
  if(!images.has(layer.id)){
   const files=[path.resolve(source,'web/assets',layer.id),path.resolve('web/assets',layer.id)];
   const file=files.find(x=>fs.existsSync(x));
   images.set(layer.id,file?await loadImage(file):null);
  }
  const im=images.get(layer.id);if(!im)continue;
  const w=layer.width||im.width,h=Math.round(im.height*w/im.width);
  ctx.drawImage(im,Math.round(layer.x-w/2),Math.round(layer.y-h+1),w,h);
 }
 fs.writeFileSync(path.join(qa,id+'-natural-art-layout.png'),cv.toBuffer('image/png'));
 console.log('PASS real Canvas2D terrain render:',id,'max channel delta',worst);
}
console.log('PASS actual seam material phase',JSON.stringify([...seamPixels]));
console.log('PASS',compared.toLocaleString(),'actual RGBA values across revised authored chunk layouts; per-chunk render',Math.round(totalBuild/buildCount),'ms average /',Math.round(maxBuild),'ms max on Node Canvas2D, not browser FPS.');
