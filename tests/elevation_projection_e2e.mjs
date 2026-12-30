// Actual baked generated terrain RGBA + exact authored elevation. No code-drawn art.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createCanvas,loadImage } from '@napi-rs/canvas';
import {heightAt,projectY,unprojectY,projectedBounds} from '../web/elevation.js';
import {matchingRaster} from '../web/ground-raster-stream.js';
const index=JSON.parse(fs.readFileSync(new URL('../web/chunks/index.json',import.meta.url)));
const zone=index.zones.find(z=>z.zone_id==='thanh_khe_tay_lo');
assert(zone?.elevation);
const s=zone.elevation,warped=new Map();const manifest=JSON.parse(fs.readFileSync(new URL("../web/ground/index.json",import.meta.url)));
for(const chunk of zone.chunks){
 const [l,t,r,b]=chunk.bounds_px,w=r-l,h=b-t;
 const im=await loadImage(new URL('../web/ground/'+zone.zone_id+'/'+chunk.cx+'_'+chunk.cy+'.webp',import.meta.url).pathname);
 const expected=projectedBounds(s,chunk.bounds_px);
 const entry=manifest.entries.find(e=>e.zone_id===zone.zone_id&&e.cx===chunk.cx&&e.cy===chunk.cy);
 assert(matchingRaster(entry,{...chunk,zone_id:zone.zone_id},zone));
 assert.equal(im.width,w);assert.equal(im.height,expected.height);assert.equal(entry.projected_top_px,expected.top);
 const c=createCanvas(im.width,im.height),ctx=c.getContext('2d');ctx.drawImage(im,0,0);
 const result={top:expected.top,width:im.width,height:im.height,rgba:ctx.getImageData(0,0,im.width,im.height).data};
 warped.set(chunk.cx+','+chunk.cy,result);
 // Every alpha is either actual authored opaque texel or outside projected column.
 for(let i=3;i<result.rgba.length;i+=4)assert(result.rgba[i]===0||result.rgba[i]===255);
 for(let x=0;x<w;x++){
  const first=Math.ceil(projectY(s,l+x+.5,t)-.5),last=Math.ceil(projectY(s,l+x+.5,b)-.5);
  for(let y=first;y<last;y++)assert.equal(result.rgba[((y-result.top)*w+x)*4+3],255);
 }
}
for(let y=0;y<=zone.height_px;y+=13)for(let x=0;x<=zone.width_px;x+=17){
 const yy=projectY(s,x,y),inv=unprojectY(s,x,yy);assert(inv!==null);assert(Math.abs(y-inv)<.001);
}
for(const chunk of zone.chunks){
 const a=warped.get(chunk.cx+','+chunk.cy),b=warped.get(chunk.cx+','+(chunk.cy+1));if(!b)continue;
 const y=chunk.bounds_px[3],l=chunk.bounds_px[0];
 for(let sx=0;sx<a.width;sx++){
   const seam=Math.ceil(projectY(s,l+sx+.5,y)-.5);
   const first=a.rgba[((seam-1-a.top)*a.width+sx)*4+3];
   const next=b.rgba[((seam-b.top)*b.width+sx)*4+3];
   assert.equal(first,255);assert.equal(next,255);
   if(seam<a.top+a.height)assert.equal(a.rgba[((seam-a.top)*a.width+sx)*4+3],0);
   if(seam-1>=b.top)assert.equal(b.rgba[((seam-1-b.top)*b.width+sx)*4+3],0);
 }
}
assert.equal(heightAt(s,1280,416),0);assert.equal(projectY(s,1280,416),416);
console.log('PASS actual '+warped.size+' lossless preprojected terrain rasters, matching verified descriptor, no gaps or duplicate seam texels, exact inverse pointer, flat seam. No live warp on healthy derivative.');
