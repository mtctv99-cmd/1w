// Calls actual Axum binary or actual compiled Rust WASM. No mock API/state.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import {setTimeout as sleep} from 'node:timers/promises';
import net from 'node:net';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const mode=process.argv[2]||'wasm';
const wasm=process.argv[3]||path.join(ROOT,'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm');
const oldWasm=process.argv[4];
function d(a,b){return Math.hypot(a.x-b.x,a.y-b.y)}
async function openWasm(filename,prior=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(filename),{});
 const e=instance.exports;
 const encoder=new TextEncoder(); const decoder=new TextDecoder();
 const read=(n)=>JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(f,payload){const data=encoder.encode(payload||''); const p=data.length?e.web_alloc(data.length):0;
  try{if(data.length)new Uint8Array(e.memory.buffer,p,data.length).set(data);return read(f(p,data.length))}
  finally{if(data.length)e.web_release(p,data.length)}
 }
 const init=call(e.web_init,prior);
 return {init,state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),
  cmd:(x)=>call(e.web_command,JSON.stringify(x)),tick:(seconds)=>{for(let i=0;i<Math.round(seconds*20);i++)e.web_tick(.05)}};
}
async function wasmTest(){
 let oldSave;
 if(oldWasm){
   const o=await openWasm(oldWasm);
   assert.equal(o.init.npcs,undefined,'previous real build lacks NPC feature');
   o.cmd({type:'meditate',active:true});o.tick(1.0);
   oldSave=JSON.stringify(o.save()); console.log('Previous actual WASM generated a save.');
 }
 const e=await openWasm(wasm,oldSave);
 let s=e.state();assert.equal(s.npcs.length,8);assert.equal(s.world_hour,6);
 const start=s.village_life.residents.map(n=>({...n}));
 assert.equal(e.cmd({type:'talk_npc',npc_id:'field_ly_ve'}).ok,false);
 e.tick(4);
 s=e.state(); assert(s.village_life.residents.some((n,i)=>n.world_id!==start[i].world_id||d(n,start[i])>40),'autonomous movement');
 assert(s.world_hour>6.3);
 const before=e.state(), save=e.save();
 const restored=await openWasm(wasm,JSON.stringify(save));
 assert.equal(before.world_hour,restored.state().world_hour);
 assert.deepEqual(before.village_life.residents.map(n=>[n.id,n.world_id,n.x,n.y,n.facing,n.energy,n.hunger,n.carried_grain,n.carried_meals,n.carried_herbs]),restored.state().village_life.residents.map(n=>[n.id,n.world_id,n.x,n.y,n.facing,n.energy,n.hunger,n.carried_grain,n.carried_meals,n.carried_herbs]));
 let seen=new Set(), mov=0;
 for(let i=0;i<240;i++){
   restored.tick(1);
   const v=restored.state();
   for(const n of v.village_life.residents){
    seen.add(n.activity);if(n.moving)mov++;
    assert(n.x>=5&&n.y>=5&&Number.isFinite(n.x)&&Number.isFinite(n.y));
   }
 }
 for(const a of ['guarding','tending_herbs','sleeping','visiting_market','resting'])assert(seen.has(a),a);
 assert(restored.state().world_day>1);
 console.log('REAL WASM NPC: real clock advanced, activity states observed:',[...seen].join(', '),'moving samples',mov);
 console.log('REAL WASM NPC: save/reload preserved active scene residents and energy; PASS');
}
async function nativeTest(){
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'1w-npc-e2e-'));
 const savePath=path.join(temp,'save.json');
 const socket=net.createServer();await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));const port=socket.address().port;
 await new Promise(resolve=>socket.close(resolve));const base=`http://127.0.0.1:${port}`;
 let child;
 async function start(){
   child=spawn(path.join(ROOT,'target/debug/tu-tien-sandbox'),['--port',String(port)],{cwd:ROOT,env:{...process.env,GAME_SAVE_PATH:savePath},stdio:'ignore'});
   for(let i=0;i<100;i++){try{if((await fetch(base+'/api/health')).ok)return;}catch{} await sleep(100)}
   throw Error('native server did not start');
 }
 async function stop(){if(child&&child.exitCode===null){let done=new Promise(resolve=>child.once('exit',resolve));child.kill();await done}}
 async function state(){return await (await fetch(base+'/api/state')).json()}
 async function command(cmd){return await (await fetch(base+'/api/command',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(cmd)})).json()}
 try{
   await start();let s=await state();assert.equal(s.village_life.residents.filter(n=>n.id.startsWith("town_")).length,8);assert.deepEqual(s.npcs.map(n=>n.id),s.village_life.residents.filter(n=>n.world_id===s.world_id).map(n=>n.id));
   const initial=s.village_life.residents;
   assert.equal((await command({type:'talk_npc',npc_id:'field_ly_ve'})).ok,false);
   await sleep(2000);s=await state();
   assert(s.village_life.residents.some((n,i)=>n.world_id!==initial[i].world_id||d(n,initial[i])>20));
   assert(s.world_hour>6.1);
   assert((await command({type:'save'})).ok);const saved=JSON.parse(fs.readFileSync(savePath));
   assert(saved.npc_save.elapsed>1.8);
   await stop();await start();const restored=await state();
   assert(restored.world_hour>=s.world_hour-0.1&&restored.world_hour<s.world_hour+0.5);
   for (const n of restored.village_life.residents){
     const prior=saved.npc_save.residents[n.id];
     if(n.world_id===prior.current_world_id){assert(d(n,prior)<20,'native resident restored near saved position');}
     else {
       const file=prior.current_world_id==="thanh_khe_thon"?"town.json":prior.current_world_id==="thanh_khe_ngoai_vuc"?"field.json":prior.current_world_id+".json";
       const w=JSON.parse(fs.readFileSync(path.join(ROOT,"content",file)));
       const door=w.pois.find(p=>p.kind==="door"&&p.target_world===n.world_id);
       assert(door&&d(prior,door)<40&&Math.hypot(n.x-door.target_spawn[0],n.y-door.target_spawn[1])<20,"actual paired door during restart tick");
     }
   }
   console.log('REAL AXUM NPC: NPCs moved while player stationary; saved and restarted actual Rust server; clock',restored.world_hour.toFixed(2),'PASS');
 }finally{await stop();fs.rmSync(temp,{recursive:true,force:true});}
}
if(mode==='native')await nativeTest();else await wasmTest();
