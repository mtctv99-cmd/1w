// Actual HTTP static files and real Rust WASM; no browser input/render claims.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {PlaneStream,planeRecords,planeVisible,planeBounds,originOf} from '../web/chunk-stream.js';
const wasm=process.argv[2]||'../1w-outdoor-seam/wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
const child=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','web'],{stdio:['ignore','ignore','pipe']});let logs='';child.stderr.on('data',d=>logs+=d);
const base=new URL('http://127.0.0.1:'+port+'/chunks/');
async function engine(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports,dec=new TextDecoder(),enc=new TextEncoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),cmd(c){const a=call(e.web_command,JSON.stringify(c));assert(a.ok,a.error);return a.state}};
}
try{
 for(let i=0;i<100;i++){try{const r=await fetch(new URL('index.json',base));if(r.ok)break}catch{}await sleep(20)}
 const stream=new PlaneStream(base,24,4);await stream.init();
 let game=await engine(),state=game.state();
 const z=stream.manifest.zones.find(z=>z.zone_id===state.world_id);
 stream.reset(z.zone_id,z.width_px,z.height_px);
 assert.deepEqual(stream.bounds,[-2304,-135,2304,704]);
 let both=false,preload=false,westBoth=false,westPreload=false,peak=0,ownerChanges=0,oldOwner=state.world_id,visChecks=0;
 const viewOf=(s)=>{const [x,y]=s.exterior.player_global;return [Math.max(-2304,x-280),y-160,Math.max(-2304,x-280)+560,y+160]};
 async function inspect(s){
   const z=stream.manifest.zones.find(z=>z.zone_id===s.world_id);
   assert.deepEqual(originOf(z),s.exterior.origin_px);
   assert(Math.hypot(s.player.x+originOf(z)[0]-s.exterior.player_global[0],s.player.y+originOf(z)[1]-s.exterior.player_global[1])<.001);
   // reset is no-op for the same exterior space on owner crossing.
   const old=stream.resident.size;stream.reset(z.zone_id,z.width_px,z.height_px);assert.equal(stream.resident.size,old);
   if(oldOwner!==s.world_id){ownerChanges++;oldOwner=s.world_id}
   const view=viewOf(s);stream.update(view,s.chunk_interest);
   let entries=stream.visible(view);
   for(let i=0;i<200&&(stream.pending||!entries.every(e=>stream.get(e)));i++){await sleep(8);stream.update(view,s.chunk_interest)}
   const chunks=entries.map(e=>stream.get(e));
   assert(chunks.every(Boolean),'all visible chunks arrived over actual HTTP');
   const resident=stream.resident;peak=Math.max(peak,resident.size);assert(resident.size<=24);
   assert(stream.hasPoint(...s.exterior.player_global));
   const ids=new Set(chunks.map(c=>c.zone_id));both||=ids.size===2;
   if(s.world_id==='thanh_khe_thon'&&s.exterior.player_global[0]>800)preload||=ids.has('thanh_khe_ngoai_vuc');
   if(s.world_id==='thanh_khe_thon'&&s.exterior.player_global[0]<220)westPreload||=ids.has('thanh_khe_tay_lo');
   westBoth||=ids.has('thanh_khe_tay_lo')&&ids.has('thanh_khe_thon');
   const records=planeRecords(chunks,stream.zones);assert.equal(records.length,new Set(records.map(r=>r.id)).size);
   for(const c of chunks){const entry=entries.find(e=>e.zone_id===c.zone_id&&e.cx===c.cx&&e.cy===c.cy);assert.deepEqual(entry.global_bounds,c.bounds_px.map((v,i)=>v+entry.origin_px[i%2]));visChecks++}
 }
 async function walk(tx,ty){
  for(let i=0;i<1800;i++){
   const s=game.state(),[x,y]=s.exterior.player_global,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
   if(d<.3){game.cmd({type:'input',dx:0,dy:0});await inspect(game.state());return}
   if(i%10===0)await inspect(s);
   game.cmd({type:'input',dx,dy});game.tick(Math.min(.1,d/(92+s.player.realm*7)));
   const q=game.state().exterior.player_global;assert(Math.hypot(q[0]-x,q[1]-y)<12,'real walking has no coordinate jump');
  }
  assert.fail('actual route blocked');
 }
 await inspect(state);
 assert(![...stream.resident.values()].some(r=>r.data.zone_id==='thanh_khe_ngoai_vuc'),'distant field not downloaded at spawn');
 await walk(519,281);await walk(990,281);await walk(1096,281);
 state=game.state();assert.equal(state.world_id,'thanh_khe_ngoai_vuc');assert(preload&&both);
 const saved=game.save();game=await engine(JSON.stringify(saved));assert.deepEqual(game.state().exterior.player_global,state.exterior.player_global);
 await walk(955,281);assert.equal(game.state().world_id,'thanh_khe_thon');assert(ownerChanges>=2);
 await walk(24,281);await walk(-56,281);assert.equal(game.state().world_id,'thanh_khe_tay_lo');assert(westPreload&&westBoth);
 await walk(24,281);assert.equal(game.state().world_id,'thanh_khe_thon');assert(ownerChanges>=4);
 assert(!logs.includes('GET /api/world'));
 console.log('PASS actual WASM + PlaneStream HTTP exterior continuous route both directions; '+visChecks+' global chunk placements; neighboring field fetched before seam and simultaneously visible; '+ownerChanges+' owner changes retained plane cache; peak '+peak+' chunks, '+stream.requests+' requests/'+stream.bytes+' bytes, save/reload exact. Browser camera/render untested.');
}finally{child.kill('SIGTERM')}
