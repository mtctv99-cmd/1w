// Actual Alpha090 Rust WASM commands, actual ChunkStream HTTP and actual
// generated lossless raster files/decodes. Node Canvas decoder adapter is a
// real decoder, not a browser performance or rendered gameplay claim.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import crypto from 'node:crypto';
import {setTimeout as sleep} from 'node:timers/promises';
import {createRequire} from 'node:module';
import {GroundRasterStream,matchingRaster,groundRenderPolicy} from '../web/ground-raster-stream.js';
import {PlaneStream,globalChunkKey,planeVisible} from '../web/chunk-stream.js';
const {loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const engineFile=process.argv[2]||'../1w-alpha090-release/wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const web=path.resolve('web'),access=[];
let activeVariant='normal';
// Fault routes serve real actual files or intentionally missing/corrupt HTTP
// responses, never injected game state. Test only optional raster derivative.
const firstFile='thanh_khe_thon/0_0.webp';
const server=http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://127.0.0.1'),pathname=decodeURIComponent(url.pathname);
 access.push({pathname,query:url.search,variant:activeVariant});
 let file=path.resolve(web,'.'+pathname);
 if(pathname.startsWith('/missing-manifest/')){res.writeHead(404);res.end();return;}
 if(pathname==='/stale-manifest/index.json'){
  const m=JSON.parse(fs.readFileSync(path.join(web,'ground/index.json')));
  m.renderer_revision='0'.repeat(64);
  const b=Buffer.from(JSON.stringify(m));res.writeHead(200,{'Content-Type':'application/json','Content-Length':b.length});res.end(b);return;
 }
 if(pathname.startsWith('/wrong-dimensions/')){
  const other=fs.readFileSync(path.join(web,'ground/thanh_khe_thon/0_1.webp'));
  if(pathname==='/wrong-dimensions/index.json'){
   const m=JSON.parse(fs.readFileSync(path.join(web,'ground/index.json')));
   const e=m.entries.find(e=>e.path===firstFile);
   // Actual wrong-size encoded raster, valid byte/hash, stale dimensions.
   // This exercises the real decoder dimension guard, distinct from SHA.
   e.bytes=other.length;e.sha256=crypto.createHash('sha256').update(other).digest('hex');
   const b=Buffer.from(JSON.stringify(m));res.writeHead(200,{'Content-Type':'application/json','Content-Length':b.length});res.end(b);return;
  }
  if(pathname.endsWith(firstFile)){res.writeHead(200,{'Content-Type':'image/webp','Content-Length':other.length});res.end(other);return;}
  file=path.join(web,'ground',pathname.slice('/wrong-dimensions/'.length));
 }
 if(pathname.startsWith('/missing-raster/')){
  if(pathname.endsWith(firstFile)){res.writeHead(404);res.end();return;}
  file=path.join(web,'ground',pathname.slice('/missing-raster/'.length));
 }
 if(pathname.startsWith('/corrupt-raster/')){
  file=path.join(web,'ground',pathname.slice('/corrupt-raster/'.length));
  if(pathname.endsWith(firstFile)){
   const bad=Buffer.from(fs.readFileSync(file));bad[bad.length-10]^=7;
   res.writeHead(200,{'Content-Type':'image/webp','Content-Length':bad.length});res.end(bad);return;
  }
 }
 if(pathname.startsWith('/slow-raster/')){
  file=path.join(web,'ground',pathname.slice('/slow-raster/'.length));
  if(pathname.endsWith('.webp'))await sleep(80);
 }
 if(!file.startsWith(web+path.sep)){res.writeHead(403);res.end();return;}
 try{
  const b=fs.readFileSync(file);
  res.writeHead(200,{'Content-Type':file.endsWith('.json')?'application/json':'image/webp','Content-Length':b.length});res.end(b);
 }catch{res.writeHead(404);res.end();}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port;
let decoded=0,closed=0;
const decode=async raw=>{
 const im=await loadImage(Buffer.from(raw));decoded++;
 let released=false;
 return{width:im.width,height:im.height,image:im,close(){assert(!released,'decoded image closed only once');released=true;this.image=undefined;closed++;}};
};
function make(route='ground',capacity=24,bytes=12*1024*1024,concurrency=3){
 return new GroundRasterStream(new URL('/'+route+'/',base),capacity,bytes,concurrency,()=>{},decode);
}
async function engine(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(engineFile),{}),e=instance.exports,dec=new TextDecoder(),enc=new TextEncoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state}};
}
async function waitUntil(f,label){
 for(let n=0;n<400;n++){if(f())return;await sleep(10)}
 assert.fail('timeout '+label);
}
try{
 const stream=new PlaneStream(new URL('/chunks/',base));await stream.init();
 let game=await engine(),s=game.state();
 const zone=id=>stream.manifest.zones.find(z=>z.zone_id===id);
 const reset=s=>stream.reset(s.world_id,zone(s.world_id).width_px,zone(s.world_id).height_px);
 reset(s);
 const raster=make();
 let peak=0,peakBytes=0,preloaded=false,crossing=false,visibleChecks=0;
 const valid=new Set();
 async function inspect(){
  const state=game.state();reset(state);
  const [x,y]=state.exterior.player_global,view=[Math.max(0,x-280),y-160,Math.max(0,x-280)+560,y+160];
  stream.update(view,state.chunk_interest);
  const visible=stream.visible(view);
  function sync(){
   stream.update(view,state.chunk_interest);
   for(const e of [...visible,...stream.wantedEntries])valid.add(e.zone_id+'/'+e.cx+'_'+e.cy+'.webp');
   raster.update(stream.spaceId,visible,stream.wantedEntries,stream.zones);
  }
  sync();
  await waitUntil(()=>{sync();return visible.every(e=>stream.get(e)&&raster.state(globalChunkKey(e))==="ready")&&raster.pendingCount===0},'visible actual ground and JSON');
  assert(raster.decodedBytes<=12*1024*1024);assert(raster.residentCount<=24);
  peak=Math.max(peak,raster.residentCount);peakBytes=Math.max(peakBytes,raster.decodedBytes);
  for(const e of visible){
   const bitmap=raster.get(globalChunkKey(e));
   assert.equal(bitmap.width,e.bounds_px[2]-e.bounds_px[0]);assert.equal(bitmap.height,e.bounds_px[3]-e.bounds_px[1]);visibleChecks++;
  }
  const both=new Set(visible.map(e=>e.zone_id)).size===2;
  crossing||=both;
  if(state.world_id==='thanh_khe_thon'&&x>800)preloaded||=raster.residentCount>0&&stream.wantedEntries.some(e=>e.zone_id==='thanh_khe_ngoai_vuc'&&raster.get(globalChunkKey(e)));
 }
 async function walk(tx,ty){
  for(let i=0;i<1800;i++){
   const p=game.state().exterior.player_global,dx=tx-p[0],dy=ty-p[1],d=Math.hypot(dx,dy);
   if(d<.3){game.cmd({type:'input',dx:0,dy:0});await inspect();return}
   if(i%18===0)await inspect();
   game.cmd({type:'input',dx,dy});game.tick(Math.min(.1,d/92));
  }
  assert.fail('real route blocked');
 }
 await inspect();
 assert(!access.some(a=>a.pathname.startsWith('/ground/thanh_khe_ngoai_vuc/')),'distant field raster not fetched at spawn');
 await walk(519,281);await walk(990,281);await walk(1096,281);
 assert.equal(game.state().world_id,'thanh_khe_ngoai_vuc');assert(preloaded&&crossing,'ground prefetched before real owner seam');
 const last=game.state().exterior.player_global,saved=game.save();game=await engine(JSON.stringify(saved));
 assert.deepEqual(game.state().exterior.player_global,last);
 await walk(955,281);assert.equal(game.state().world_id,'thanh_khe_thon');assert.equal(raster.failures,0);
 for(const a of access.filter(a=>a.pathname.startsWith('/ground/')&&a.pathname.endsWith('.webp')))assert(valid.has(a.pathname.slice('/ground/'.length)),'no raster fetched outside actual wanted entries');
 const normalRequests=raster.requests,normalBytes=raster.networkBytes;
 raster.clear();await waitUntil(()=>raster.pendingCount===0,'clear normal');
 assert.equal(raster.residentCount,0);assert.equal(raster.decodedBytes,0);
 console.log('PASS real WASM + actual HTTP raster prefetch; visible',visibleChecks,'peak',peak,'bitmaps',peakBytes,'decoded bytes,',normalRequests,'raster requests',normalBytes,'compressed bytes, save/reload exact');

 const town=zone('thanh_khe_thon'),field=zone('thanh_khe_ngoai_vuc');
 const z=planeVisible([town],[0,0,1024,704]),f=planeVisible([field],[1024,-135,2304,697]),first=z.find(e=>e.cx===0&&e.cy===0);
 assert(first);
 // Node has no browser ImageBitmap decoder: optional optimization disables
 // itself without making any request, selecting the live fallback policy.
 const unsupported=new GroundRasterStream(new URL('/ground/',base));
 unsupported.update('actual-plane',[first],[first],[town,field]);
 assert.equal(unsupported.manifestState,'unavailable');
 assert.equal(unsupported.state(globalChunkKey(first)),'fallback');
 assert.equal(unsupported.requests,0);
 const manifest=JSON.parse(fs.readFileSync(path.join(web,'ground/index.json')));
 const desc=manifest.entries.find(e=>e.zone_id===first.zone_id&&e.cx===first.cx&&e.cy===first.cy);
 assert(matchingRaster(desc,first,town));
 assert(!matchingRaster({...desc,source_revision:'stale'},first,town));
 assert(!matchingRaster({...desc,chunk_sha256:'0'.repeat(64)},first,town));
 assert(!matchingRaster({...desc,width_px:1},first,town));
 const tiny=make('ground',2,2*512*512*4,1);
 const run=(r,entries,plane='actual-plane')=>r.update(plane,entries,entries,[town,field]);
 run(tiny,z.slice(0,2));await waitUntil(()=>{run(tiny,z.slice(0,2));return tiny.residentCount===2},'two cached');
 run(tiny,f.slice(0,2));await waitUntil(()=>{run(tiny,f.slice(0,2));return tiny.residentCount===2},'evicted/reloaded');
 assert(tiny.evictions>=2&&tiny.decodedBytes<=2*512*512*4&&tiny.pendingCount<=1);
 run(tiny,[],'interior-transition');assert.equal(tiny.residentCount,0);
 const slow=make('slow-raster',2,2*512*512*4,1);
 activeVariant='slow';
 run(slow,[first]);await waitUntil(()=>{run(slow,[first]);return slow.pendingCount===1},'pending real HTTP');
 assert.equal(slow.state(globalChunkKey(first)),'pending');
 assert.equal(groundRenderPolicy(slow.state(globalChunkKey(first)),true),'wait','even loaded fallback art must NOT synchronously render during healthy raster fetch');
 run(slow,f.slice(0,1),'new-plane');await waitUntil(()=>{run(slow,f.slice(0,1),'new-plane');return slow.residentCount===1&&slow.pendingCount===0},'cancelled stale fetch/new plane');
 assert(!slow.get(globalChunkKey(first)));assert(slow.pendingCount<=1);
 slow.clear();
 for(const route of ['missing-manifest','stale-manifest','missing-raster','corrupt-raster','wrong-dimensions']){
  activeVariant=route;const broken=make(route,3,3*512*512*4,1);
  run(broken,[first]);
  await waitUntil(()=>{run(broken,[first]);return broken.state(globalChunkKey(first))==='fallback'},route);
  const requests=broken.requests;
  for(let i=0;i<6;i++){run(broken,[first]);await sleep(5)}
  assert.equal(broken.requests,requests,'failed derivative does not create retry storm');
  assert.equal(broken.residentCount,0);
  assert.equal(groundRenderPolicy(broken.state(globalChunkKey(first)),false),'wait','only real art can render fallback');
  assert.equal(groundRenderPolicy(broken.state(globalChunkKey(first)),true),'live','missing or bad raster selects shared live renderer');
  broken.clear();
 }
 await waitUntil(()=>closed===decoded,'all real raster decodes closed');
 console.log('PASS actual HTTP missing/stale manifest, missing/corrupt/wrong-size decoded file, no retry storm, stale metadata rejection, bounded eviction/abort, pending waits without CPU fallback, broken derivative selects live fallback and decoder cleanup',decoded,'closed',closed);
}finally{await new Promise(r=>server.close(r))}
