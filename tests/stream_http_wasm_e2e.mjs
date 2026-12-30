// Actual compiled client loader, actual static HTTP serving candidate bytes,
// real Rust WASM commands/save; not a browser rendering test or mock API.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import net from 'node:net';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import {ChunkStream,orderedRequests,dedupRecords} from '../web/chunk-stream.js';
const wasm=process.argv[2]||'../1w-chunk-streaming/wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const listener=net.createServer();await new Promise(r=>listener.listen(0,'127.0.0.1',r));const port=listener.address().port;await new Promise(r=>listener.close(r));
const child=spawn('python',['-m','http.server',String(port),'--bind','127.0.0.1','--directory','web'],{stdio:['ignore','ignore','pipe']});
let logs='';child.stderr.on('data',d=>logs+=d);
const base=new URL('http://127.0.0.1:'+port+'/chunks/');
async function engine(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports;
 const dec=new TextDecoder(),enc=new TextEncoder(),read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,data=''){const b=enc.encode(data),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),cmd(c){const reply=call(e.web_command,JSON.stringify(c));assert(reply.ok,reply.error);return reply.state}}
}
try{
 for(let i=0;i<50;i++){try{const r=await fetch(new URL('index.json',base));if(r.ok)break}catch{}await sleep(50)}
 let game=await engine(),stream=new ChunkStream(base,4,2);
 await stream.init();
 assert.equal(stream.manifest.zones.length,2);
 let current='',peak=0,visibleOnly=0,subset=false,changes=0,hadField=false;
 const observed=new Set();
 const required=(s,z)=>{const x=Math.max(0,Math.min(z.width_px-240,s.player.x-120)),y=Math.max(0,Math.min(z.height_px-170,s.player.y-85));return [x,y,x+240,y+170]};
 async function inspect(){
   const s=game.state(),z=stream.manifest.zones.find(q=>q.zone_id===s.world_id);
   assert.equal(z.chunk_px,s.chunk_interest.chunk_px);
   assert.equal(typeof z.name,'string');assert(z.river);
   if(current!==s.world_id){stream.reset(s.world_id,z.width_px,z.height_px);current=s.world_id;changes++}
   const view=required(s,z),plan=orderedRequests(z,view,stream.manifest.collision_halo_px,s.chunk_interest);
   stream.update(view,s.chunk_interest);
   for(let i=0;i<200&&(!plan.visible.every(e=>!!stream.get(e))||stream.pending);i++){await sleep(10);stream.update(view,s.chunk_interest)}
   assert(plan.visible.every(e=>stream.get(e)),'actual visible chunk delivered');
   assert.equal(stream.failed,0);
   assert(stream.resident.size<=Math.max(4,plan.pinned.size),'resident budget');
   const wanted=new Set(plan.ordered.map(c=>c.cx+','+c.cy));
   for(const c of stream.resident.values()){
      assert.equal(c.data.zone_id,s.world_id);assert.equal(c.data.source_revision,z.source_revision);
      observed.add(c.data.zone_id+':'+c.data.cx+','+c.data.cy);
   }
   const records=dedupRecords(plan.visible.map(e=>stream.get(e)));
   assert.equal(records.length,new Set(records.map(r=>r.id)).size);
   assert(stream.hasPoint(s.player.x,s.player.y));
   peak=Math.max(peak,stream.resident.size);visibleOnly=Math.max(visibleOnly,plan.visible.length);
   if(s.world_id==='thanh_khe_ngoai_vuc'){hadField=true;subset||=stream.requests>0&&stream.resident.size<z.chunks.length}
   return s;
 }
 async function walk(x,y){
   for(let j=0;j<500;j++){
     const s=game.state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);
     if(d<1){game.cmd({type:'input',dx:0,dy:0});await inspect();return}
     game.cmd({type:'input',dx,dy});game.tick(Math.min(.1,d/(92+s.player.realm*7)));
     if(j%15===0)await inspect();
   }
   assert.fail('blocked route '+x+','+y);
 }
 await inspect();
 await walk(519,281);await walk(33,281);await walk(33,546);await walk(210,546);
 await walk(33,546);await walk(33,281);await walk(990,281);
 game.cmd({type:'interact'});const initial=await inspect();
 assert.equal(initial.world_id,'thanh_khe_ngoai_vuc');assert(hadField&&subset,'current field actually loads subset');
 const fieldInitial=stream.resident.size;
 await walk(420,416);await walk(620,416);await walk(1060,416);
 const before=game.state(),save=game.save();game=await engine(JSON.stringify(save));
 // Cold client reload with saved real WASM location, fresh cache.
 stream.abort();current='';await inspect();const after=game.state();
 assert.deepEqual([after.world_id,after.player.x,after.player.y],[before.world_id,before.player.x,before.player.y]);
 assert(stream.evictions>0,'bounded custom test LRU evictions occurred');
 const reqs=stream.requests,b=stream.bytes;
 // Force pending speculative requests into a previous zone then immediately reset.
 stream.reset(stream.manifest.zones[0].zone_id,1024,704);stream.update([0,0,240,170]);stream.abort();
 const z=stream.manifest.zones.find(q=>q.zone_id===before.world_id);stream.reset(z.zone_id,z.width_px,z.height_px);
 await inspect();
 assert([...stream.resident.values()].every(r=>r.data.zone_id===z.zone_id));
 assert(!logs.includes('GET /api/world'),'no full zone request');
 console.log('PASS actual static HTTP + WASM: initial field subset '+fieldInitial+'/'+z.chunks.length+' chunks; '+changes+' zone/cold transitions; '+observed.size+' unique chunks; '+reqs+' requests, '+b+' received bytes; peak '+peak+' resident, '+visibleOnly+' visible, '+stream.evictions+' LRU evictions, stale abort/reload. Test capacity 4 (production 24). Browser rendering untested.');
}finally{child.kill('SIGTERM')}
