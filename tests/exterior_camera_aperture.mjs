// Pure renderer camera calculation using actual final catalog chunk geometry.
// No fake DOM/browser, collision or frame-rate claims.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {exteriorCameraY,planeZones,planeBounds} from '../web/chunk-stream.js';
const manifest=JSON.parse(fs.readFileSync(new URL('../web/chunks/index.json',import.meta.url)));
const zones=planeZones(manifest,'thanh_khe_thon'),bounds=planeBounds(zones);
assert.deepEqual(bounds,[-2304,-135,2304,704]);
let assertions=0,largestStep=0;
for(const [w,h] of [[240,170],[360,530],[560,320],[760,440],[1000,580],[400,790]]){
 for(const y of [203,281,282,600]){
  let prev;
  for(let x=-2304;x<=2304-w;x++){
    const c=exteriorCameraY(zones,x,w,h,y,y-h*.6);
    assert(Number.isFinite(c));assert(y>=c-1e-8&&y<=c+h+1e-8,'player remains visible');
    if(prev!==undefined){largestStep=Math.max(largestStep,Math.abs(c-prev));assert(Math.abs(c-prev)<=2.5,'camera aperture changes incrementally');}
    prev=c;assertions++;
  }
 }
 if(h<=697){
   const atTown=exteriorCameraY(zones,0,w,h,203,203-h*.6);
   assert(atTown>=0,'no void above authored town');
   const atSeam=exteriorCameraY(zones,Math.max(0,1024-w/2),w,h,282,282-h*.6);
   assert(atSeam>=0&&atSeam+h<=697+1e-7,'shared east corridor fits without upper void');
   const atWest=exteriorCameraY(zones,-w/2,w,h,282,282-h*.6);assert(atWest>=0&&atWest+h<=697+1e-7,'shared west corridor fits without upper void');
 }
 // Northern portion of field remains accessible/visible even when the viewport
 // intersects the town: true un-authored corners are an honest visual void.
 const c=exteriorCameraY(zones,1000,w,h,-80,-80-h*.5);assert(-80>=c&&-80<=c+h);
}
console.log('PASS '+assertions+' actual manifest aperture evaluations; max 1-world-px horizontal step changes cameraY '+largestStep.toFixed(3)+' world px. No browser claims.');
