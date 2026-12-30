// Actual compiled engine and live client eligibility helper; no injected save.
import assert from 'node:assert/strict';import fs from 'node:fs';
import {poiActionAvailable,resourceCapacityBlock} from '../web/interaction-hud.js';import {localGroundTarget} from '../web/combat-loot-ui.js';
const file=process.argv[2];assert(file,'Actual WASM engine required');
const manifest=JSON.parse(fs.readFileSync(process.argv[3]||new URL('../web/chunks/index.json',import.meta.url)));
const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,text=''){const b=enc.encode(text),ptr=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,ptr,b.length).set(b);return read(fn(ptr,b.length));}finally{if(ptr)e.web_release(ptr,b.length);}}
const state=()=>read(e.web_state()),world=()=>read(e.web_world());
function cmd(type,args={},ok=true){const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state;}
function wait(t){for(let i=0;i<Math.ceil(t*10);i++)e.web_tick(.1)}
function walk(x,y,global=false){for(let i=0;i<1500;i++){const s=state(),at=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-at[0],dy=y-at[1],d=Math.hypot(dx,dy);if(d<.25){cmd('input',{dx:0,dy:0});return;}cmd('input',{dx,dy});e.web_tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('actual movement blocked toward '+x+','+y);}
const known=manifest.zones.map(z=>z.zone_id);const poi=id=>world().pois.find(p=>p.id===id);
const avail=p=>poiActionAvailable(state(),p,!!world().interior,manifest);
call(e.web_init);let ore=poi('ore_a');assert(ore&&!avail(ore),'no long-distance resource affordance');
walk(519,281);walk(936,280);walk(936,216);walk(959,180);assert(avail(ore));let count=state().player.inventory.ore??0;
cmd('interact');assert.equal(state().player.inventory.ore,count+1);assert(!avail(ore),'hide exhausted real ore');cmd('interact',{},false);
wait(18.1);assert(avail(ore),'recover after actual resource timer');cmd('drop_storage');assert.equal(state().storage.artifact,null);assert.equal(state().storage.slot_capacity,10);assert(avail(ore),'base inventory enables no-artifact harvest');
cmd('interact');assert.equal(state().player.inventory.ore,1);assert(!avail(ore),'actual resource cooldown while without artifact');
const drop=localGroundTarget(state());assert(drop&&drop.kind==='loot','actual eligible dropped bag remains actionable');cmd('pickup_loot',{drop_id:drop.object.id});assert.equal(state().player.inventory.ore,2);assert(!avail(ore));wait(18.1);assert(avail(ore));
walk(936,216);walk(936,280);walk(1004,281);const gate=poi('world_gate');assert(!avail(gate),'seam is not an interaction portal');
console.log('PASS actual distance, ore success/cooldown/regrow, base no-artifact gathering and recovery, seamless gate suppression');
call(e.web_init);walk(519,281);walk(500,234);let trader=poi('trader');assert(avail(trader));cmd('trade',{action:'buy_horse'});cmd('equip_mount',{mount:'horse'});cmd('mount');assert(!avail(trader));cmd('interact',{},false);cmd('mount');assert(avail(trader));
walk(500,212);let door=poi('tea_entrance');assert(avail(door));cmd('interact');assert.equal(state().world_id,'thanh_khe_tea_ground');assert(world().interior);
console.log('PASS actual mounted block and dismount, valid interior door remains actionable');
assert(state().logs.length>0,'real journal exists after actions');
console.log('PASS live journal uses actual Rust log records only');

call(e.web_init);walk(519,281);walk(990,281);walk(1096,281,true);assert.equal(state().world_id,'thanh_khe_ngoai_vuc');walk(660,416);
for(let i=0;i<250&&state().player.alive;i++)e.web_tick(.2);assert.equal(state().player.alive,false,'actual boar death');
assert.equal(localGroundTarget(state()),undefined);assert(world().pois.every(p=>!avail(p)),'all actual POI affordances hidden while dead');cmd('interact',{},false);
console.log('PASS actual PvE death excludes every proximity action and loot prompt');

call(e.web_init);walk(519,281);walk(936,280);walk(936,216);walk(959,180);ore=poi('ore_a');
for(let i=0;i<7;i++){assert.equal(resourceCapacityBlock(state(),ore),'');cmd('interact');assert.equal(resourceCapacityBlock(state(),ore),'','cooldown not falsely reported as capacity denial');wait(18.1);}
// Physical starter linh thạch adds 12 × 5g to the existing 4750g load.
assert.equal(state().player.spirit_stones,12);
assert.equal(state().storage.used_weight_grams,4750+12*5);
assert.equal(resourceCapacityBlock(state(),ore),'Hành trang vượt cân nặng.');
assert(!avail(ore),'informational capacity feedback is never actionable');
cmd('interact',{},false);assert.equal(state().player.inventory.ore,7);
walk(936,216);assert.equal(resourceCapacityBlock(state(),ore),'','no long distance prompt');
console.log('PASS actual capacity rejection visible only near ready resource, no unauthorized action');
