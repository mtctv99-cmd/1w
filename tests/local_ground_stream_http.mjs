// Real generated WebP, actual HTTP, runtime LOCAL_GROUND policy and actual
// Canvas2D decode adapter. Delayed decode/HTTP faults test lifecycle; no fake
// game state or browser rendering/performance claim.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {setTimeout as wait} from 'node:timers/promises';
const {loadImage,createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
const root=path.resolve('web'),data=JSON.parse(fs.readFileSync(path.join(root,'local-atlas.json')));
const source=fs.readFileSync('world/atlas/local-camera.js','utf8')+fs.readFileSync('world/atlas/local-ground.js','utf8');
const requests=[];let fault='none',decoderActive=0,decoderPeak=0,created=0,closed=0;
const server=http.createServer((req,res)=>{
 const u=new URL(req.url,'http://127.0.0.1');requests.push(u.pathname);
 if(!u.pathname.startsWith('/ground/')){res.writeHead(404);res.end();return}
 if(fault==='timeout'){return} // actual hanging HTTP response, browser abort should cancel
 const f=path.join(root,u.pathname.slice(1));if(!fs.existsSync(f)){res.writeHead(404);res.end();return}
 const bytes=fs.readFileSync(f);if(fault==='hash')bytes[bytes.length-8]^=1;
 res.writeHead(200,{'Content-Length':bytes.length,'Content-Type':'image/webp'});res.end(bytes);
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const context=vm.createContext({URL,fetch,crypto:crypto.webcrypto,Blob,AbortController,setTimeout,clearTimeout,document:{baseURI:`http://127.0.0.1:${server.address().port}/world-map.html`},createImageBitmap:async blob=>{
 decoderActive++;decoderPeak=Math.max(decoderPeak,decoderActive);
 try {
   const img=await loadImage(Buffer.from(await blob.arrayBuffer()));
   // Actual decoded raster, with delayed delivery to exercise rapid pan
   // while non-abortable decoder completion is outstanding.
   await wait(100);created++;let released=false;
   return {image:img,width:img.width,height:img.height,close(){assert(!released);released=true;closed++}};
 }finally{decoderActive--}
}});
const {G,T}=vm.runInContext(source+';({G:LOCAL_GEO,T:LOCAL_GROUND});',context);
const tiles=data.ground_tiles,owners=data.zones.flatMap(z=>z.chunks.map(q=>({zone_id:z.id,cx:q.cx,cy:q.cy,bounds_px:q.bounds_px.map((v,i)=>v+z.origin_px[i%2])}))),cam=(w,h,x,y,z)=>G.make(data.bounds_px,w,h,x,y,z);
const fit=G.make(data.bounds_px,390,650);
const a=cam(390,650,512,300,8),b=cam(390,650,1800,300,8),c=cam(1366,750,1024,281,5),west=cam(390,650,-640,300,8);
assert.equal(T.plan(tiles,cam(1366,750,1024,281,4.5),owners).reason,"capacity","expanded overview stays schematic when exceeding bounded cache");
const canvas=createCanvas(4608,839),ctx=canvas.getContext('2d');let drawCount=0;
const painter={drawImage(im,...args){drawCount++;ctx.drawImage(im.image,...args)}};
function checkDraw(n){drawCount=0;for(const zone of data.zones)stream.draw(painter,zone);assert.equal(drawCount,n)}
const checks=[];const stream=T.create(d=>{assert(d.pending<=2,'actual pending slots bounded');assert(d.decoded<=6);checks.push(d)});
async function until(pred,ms=7000){const t=Date.now();while(!pred()){if(Date.now()-t>ms)assert.fail('condition timed out');await wait(15)}}
try{
 stream.update(tiles,fit,owners);await wait(50);assert.equal(requests.length,0);
 stream.update(tiles,west,owners);await wait(50);assert.equal(requests.length,0,"projected west cannot request a misleading logical raster");assert.equal(stream.diagnostics().mode,"vector");assert.equal(stream.diagnostics().reason,"unavailable");
 stream.update(tiles,a,owners);assert.equal(stream.diagnostics().mode,'vector');checkDraw(0);await until(()=>decoderActive>=1);stream.update(tiles,b,owners);stream.release();stream.update(tiles,c,owners);
 await until(()=>stream.diagnostics().ready>0&&stream.diagnostics().ready<stream.diagnostics().wanted);
 assert.equal(stream.diagnostics().mode,'vector','partial decoded coverage stays all schematic');checkDraw(0);
 await until(()=>stream.diagnostics().pending===0);
 assert(stream.diagnostics().ready>0);assert.equal(stream.diagnostics().ready,T.wanted(tiles,c,owners).length);assert.equal(stream.diagnostics().mode,'raster');checkDraw(stream.diagnostics().visible);
 assert(decoderPeak<=2);assert(stream.diagnostics().decoded<=6);
 stream.release();assert.equal(closed,created);assert.equal(stream.diagnostics().decoded,0);
 const prev=requests.length;fault='hash';stream.update(tiles,b,owners);await until(()=>stream.diagnostics().pending===0);
 assert(requests.length>prev);assert.equal(stream.diagnostics().ready,0);assert.equal(stream.diagnostics().mode,'vector');checkDraw(0);
 const failedRequests=requests.length;for(let i=0;i<6;i++){stream.update(tiles,b,owners);await wait(30)}assert.equal(requests.length,failedRequests,'corrupt derivative no retry spam');
 stream.release();fault='timeout';stream.update(tiles,a,owners);
 await until(()=>stream.diagnostics().pending===0,15000);assert.equal(stream.diagnostics().ready,0);assert.equal(stream.diagnostics().mode,'vector');checkDraw(0);const timeoutRequests=requests.length;
 stream.update(tiles,a,owners);await wait(50);assert.equal(requests.length,timeoutRequests,'timeout no retry spam');
 stream.release();assert.equal(closed,created);assert(decoderPeak<=2);
 console.log(`PASS actual HTTP/WebP decoder: fit0, rapid pan/release/reopen, peak${decoderPeak}/2 real concurrent decoders, ${created} closed${closed}, hash and timeout fallback, no retries, ${checks.length} bounded diagnostics`);
}finally{stream.release();server.closeAllConnections?.();await new Promise(resolve=>server.close(resolve))}
