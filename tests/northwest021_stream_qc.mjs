// Actual four-zone NW WASM movement + real HTTP files, real lossless decoder.
// Artificial link latency is a network stress condition, not fake state.
import fs from 'node:fs';import path from 'node:path';import http from 'node:http';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';import {createRequire} from 'node:module';import {setTimeout as sleep} from 'node:timers/promises';
const [repo,engine]=process.argv.slice(2);assert(repo&&engine,'Usage: node tests/northwest021_stream_qc.mjs <candidate repo> <actual wasm>');
const root=path.resolve(repo),web=path.join(root,'web'),req=createRequire(path.join(root,'package.json'));
const oldD=JSON.parse(fs.readFileSync(path.join(root,'world/geography/tay_lo-elevation-design.json'))),newD=JSON.parse(fs.readFileSync(path.join(root,'world/geography/tay_bac_lo-elevation-design.json')));
const global=(d,p)=>[p[0]+d.origin_px[0],p[1]+d.origin_px[1]];
const {loadImage}=req('@napi-rs/canvas');
const {PlaneStream,globalChunkKey}=await import(pathToFileURL(path.join(web,'chunk-stream.js')).href);
const {GroundRasterStream}=await import(pathToFileURL(path.join(web,'ground-raster-stream.js')).href);
let activeJson=0,peakJson=0,activeRaster=0,peakRaster=0;const hits=[],access=[];
const server=http.createServer(async(q,res)=>{
 const url=new URL(q.url,'http://127.0.0.1'),p=decodeURIComponent(url.pathname);
 const raster=p.startsWith('/ground/')&&p.endsWith('.webp'),chunk=p.startsWith('/chunks/')&&p.endsWith('.json')&&!p.endsWith('/index.json');
 if(raster){activeRaster++;peakRaster=Math.max(peakRaster,activeRaster)}
 if(chunk){activeJson++;peakJson=Math.max(peakJson,activeJson)}
 let done=false;res.on('close',()=>{if(done)return;done=true;if(raster)activeRaster--;if(chunk)activeJson--;});
 access.push(p);if(raster||chunk)await sleep(80);
 if(res.destroyed)return;
 const actual=path.resolve(web,'.'+p);
 if(!actual.startsWith(web+path.sep)){res.writeHead(403);return res.end();}
 try{const b=fs.readFileSync(actual);hits.push({p,bytes:b.length});res.writeHead(200,{'Content-Type':raster?'image/webp':'application/json','Content-Length':b.length});res.end(b);}catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
let decoded=0,disposed=0;
const decode=async raw=>{const im=await loadImage(Buffer.from(raw));decoded++;let closed=false;return{width:im.width,height:im.height,close(){assert(!closed);closed=true;disposed++;}}};
const stream=new PlaneStream(new URL(base+'/chunks/'),24,4),raster=new GroundRasterStream(new URL(base+'/ground/'),24,12*1024*1024,3,()=>{},decode);
async function game(){const{instance}=await WebAssembly.instantiate(fs.readFileSync(engine),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}call(e.web_init);return{state:()=>read(e.web_state()),cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state;},tick:dt=>e.web_tick(dt)}}
let peakChunks=0,peakRasters=0,peakDecodedBytes=0,peakChunkPending=0,peakRasterPending=0;
try{
 await stream.init();const g=await game();let state=g.state(),halfW=300,halfH=220;
 const initial=stream.manifest.zones.find(z=>z.zone_id===state.world_id);stream.reset(initial.zone_id,initial.width_px,initial.height_px);
 assert.equal(stream.zones.length,4);assert.deepEqual(stream.bounds,[-2304,-135,2304,704]);
 function observe(){
  peakChunks=Math.max(peakChunks,stream.resident.size);peakRasters=Math.max(peakRasters,raster.residentCount);peakDecodedBytes=Math.max(peakDecodedBytes,raster.decodedBytes);peakChunkPending=Math.max(peakChunkPending,stream.pending);peakRasterPending=Math.max(peakRasterPending,raster.pendingCount);
  assert(stream.resident.size<=24,'aggregate resident JSON budget');assert(stream.pending<=4,'aggregate JSON concurrent cap');assert(raster.residentCount<=24&&raster.pendingCount<=3&&raster.decodedBytes<=12*1024*1024);
 }
 function sync(){state=g.state();const current=stream.manifest.zones.find(z=>z.zone_id===state.world_id);stream.reset(current.zone_id,current.width_px,current.height_px);
  const [x,y]=state.exterior.player_global,view=[x-halfW,y-halfH,x+halfW,y+halfH];stream.update(view,state.chunk_interest);const vis=stream.visible(view);
  raster.update(stream.spaceId,vis,stream.wantedEntries,stream.zones);observe();return vis;}
 async function settle(){
  for(let i=0;i<300;i++){let vis=sync();if(vis.every(e=>stream.get(e)&&raster.state(globalChunkKey(e))==='ready')&&stream.pending===0&&raster.pendingCount===0)return;await sleep(10);}
  assert.fail('real HTTP visible chunks or raster did not settle');
 }
 await settle();
 assert(!access.some(p=>p.includes('thanh_khe_tay_lo/')||p.includes('thanh_khe_tay_bac_lo/')||p.includes('thanh_khe_ngoai_vuc/')),'narrow cold spawn requests: '+JSON.stringify(access));
 halfW=500;halfH=300;
 async function walk(target,pace=6){for(let i=0;i<4500;i++){
  let s=g.state(),at=s.exterior.player_global,dx=target[0]-at[0],dy=target[1]-at[1],d=Math.hypot(dx,dy);
  if(d<.2){g.cmd({type:'input',dx:0,dy:0});await settle();assert(stream.hasPoint(...g.state().exterior.player_global));return}
  g.cmd({type:'input',dx,dy});g.tick(Math.min(.075,d/s.traversal.speed_px_per_second));sync();if(i%pace===0)await sleep(3); // compressed input stress: real state and delayed transport
 }assert.fail('actual west/east route blocked '+target)}
 await walk([519,281]);await walk([25,281]);await walk([-24,281]);assert(g.state().world_id==='thanh_khe_tay_lo');
 for(const p of oldD.road.points.slice(1))await walk(global(oldD,p));await walk(global(oldD,[24,224]));
 await walk(global(newD,[1000,224]));assert.equal(g.state().world_id,'thanh_khe_tay_bac_lo');
 for(const p of newD.roads[0].points.slice(1))await walk(global(newD,p));
 assert(stream.resident.size>0);
 for(const p of [...newD.roads[0].points].reverse().slice(1,-1))await walk(global(newD,p));await walk(global(newD,[1000,224]));
 await walk(global(oldD,[24,224]));assert.equal(g.state().world_id,'thanh_khe_tay_lo');
 for(const p of [...oldD.road.points].reverse().slice(0,-1))await walk(global(oldD,p));await walk(global(oldD,[1256,416]));
 await walk([25,281]);await walk([519,281]);await walk([990,281]);await walk([1096,281]);assert(g.state().world_id==='thanh_khe_ngoai_vuc');
 await walk([955,281]);assert(g.state().world_id==='thanh_khe_thon');
 for(const id of ['thanh_khe_thon','thanh_khe_tay_lo','thanh_khe_tay_bac_lo','thanh_khe_ngoai_vuc']){assert(hits.some(p=>p.p.includes('/chunks/'+id+'/')),'actual chunk '+id);assert(hits.some(p=>p.p.includes('/ground/'+id+'/')),'actual raster '+id);}
 observe();stream.abort();raster.clear();for(let i=0;i<200&&(raster.pendingCount||activeJson||activeRaster);i++)await sleep(5);
 assert.equal(stream.resident.size,0);assert.equal(raster.residentCount,0);assert.equal(raster.decodedBytes,0);assert.equal(decoded,disposed);
 assert(peakJson<=4,'actual server concurrently outstanding JSON requests exceeded configured cap: '+peakJson);
 assert(peakRaster<=3,'actual server concurrently outstanding rasters exceeded cap: '+peakRaster);
 console.log(JSON.stringify({result:'PASS_ACTUAL_HTTP_FOUR_ZONE_NW_STREAM_NOT_BROWSER_PERF',peakChunks,peakRasters,peakDecodedBytes,peakChunkPending,peakRasterPending,peakServerJson:peakJson,peakServerRaster:peakRaster,httpResponseBytes:hits.reduce((n,h)=>n+h.bytes,0),httpRequests:access.length,decoded,disposed},null,2));
}finally{await new Promise(r=>server.close(r))}
