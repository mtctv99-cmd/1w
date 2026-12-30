import fs from 'node:fs';import assert from 'node:assert/strict';import {performance} from 'node:perf_hooks';
const file=process.argv[2],out=process.argv[3];const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
const state=()=>read(e.web_state());
function cmd(type,extra={}){const b=enc.encode(JSON.stringify({type,...extra})),p=e.web_alloc(b.length);try{new Uint8Array(e.memory.buffer,p,b.length).set(b);const r=read(e.web_command(p,b.length));assert(r.ok,r.error)}finally{e.web_release(p,b.length)}}
assert.notEqual(read(e.web_init(0,0)).ok,false);
function wait(t){for(let i=0;i<Math.ceil(t*5);i++)e.web_tick(.2)}
function walk(x,y){for(let i=0;i<1600;i++){const s=state(),p=s.player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.25){cmd('input',{dx:0,dy:0});return;}cmd('input',{dx,dy});e.web_tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('route blocked')}
function measure(n){const times=[];for(let i=0;i<10;i++)state();for(let i=0;i<n;i++){const t=performance.now();state();times.push(performance.now()-t)}times.sort((a,b)=>a-b);return {median_ms:times[Math.floor(n/2)],p95_ms:times[Math.floor(n*.95)],max_ms:times.at(-1),mean_ms:times.reduce((a,b)=>a+b,0)/n}}
const baseline=measure(100);
walk(519,281);walk(952,281);walk(952,384);for(let i=0;i<30;i++){if(i)wait(19);cmd('interact')}
walk(952,281);walk(504,281);walk(504,218);for(let i=0;i<30;i++)cmd('trade',{action:'sell_herb'});cmd('buy_storage',{kind:'space'});assert.equal(state().storage.slot_capacity,80);
while(state().storage.used_slots<80&&state().player.spirit_stones>0)cmd('buy_gear',{item_id:'copper_ring'});
const s=state(),full=measure(100);console.log(JSON.stringify({baseline,full,slots:s.storage.used_slots,capacity:s.storage.slot_capacity,instances:s.player.equipment_instances.length,bytes:JSON.stringify(s).length,coins:s.player.spirit_stones},null,2));
fs.writeFileSync(out+'.full-save.json',JSON.stringify(read(e.web_save())));
fs.writeFileSync(out,JSON.stringify({baseline,full,slots:s.storage.used_slots,capacity:s.storage.slot_capacity,instances:s.player.equipment_instances.length,bytes:JSON.stringify(s).length,coins:s.player.spirit_stones},null,2));
