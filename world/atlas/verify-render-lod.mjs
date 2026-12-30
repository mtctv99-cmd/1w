// Test the exact loader/policy embedded in the runtime page and real manifest.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {selectLevel,terrainMode,visibleTiles} from './tile-layer.mjs';
const page=fs.readFileSync(new URL('./world-map.html',import.meta.url),'utf8');
const script=page.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
const m=JSON.parse(script.match(/^const TILES=(.*);$/m)[1]);
const disk=JSON.parse(fs.readFileSync(new URL('./atlas-tiles/manifest.json',import.meta.url)));
assert.deepEqual(m,disk);
const loader=fs.readFileSync(new URL('./tile-layer.mjs',import.meta.url),'utf8').replaceAll('export function ','function ').replaceAll('export class ','class ');
assert(script.includes(loader),'real runtime tile policy identical to module');
assert(!script.includes('const ART=')&&!script.includes('texuredFill'),'old single huge texture not embedded');
const full={cx:6000,cy:4000,width:1200,height:800,scale:.1};
assert.equal(selectLevel(m,.1,1),0);
assert.equal(selectLevel(m,.2,1),1);
assert.equal(selectLevel(m,.2,2),2);
assert.equal(visibleTiles(m,0,full).length,6);
assert.equal(visibleTiles(m,2,{...full,width:1,height:1,cx:-20}).length,0);
for(const [w,h] of [[360,530],[390,844],[844,390],[1366,768],[1920,1080]])
 for(const dpr of [1,2]){
 const fit=Math.min(w/12000,h/8000)*.98;
 assert.equal(terrainMode(m,fit,dpr,true,1),'tiles');
 assert.equal(terrainMode(m,fit*12,dpr,true,12),'vector-detail');
 assert.equal(terrainMode(m,fit*19.59,dpr,true,19.59),'vector-detail');
 assert.equal(terrainMode(m,fit,dpr,false,1),'vector-manual');
 }
assert.equal(terrainMode(m,.7,1,true,2),'vector-detail');
const mShift={...m,bounds:[-12000,-8000,0,0]};
assert.deepEqual(visibleTiles(mShift,0,{...full,cx:-6000,cy:-4000}),visibleTiles(m,0,full));
console.log('PASS: actual embedded tile manifest/loader, L0-L2 selection, exact visible-tile bounds, manual toggle, low-noise vector at 1200%/1959% desktop/mobile/DPR1-2 and density limit.');
