import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real compiled Rust engine. All inventory is earned through actual commands;
// no injected player health, resource quantities, or fake second player.
import assert from "node:assert/strict";
import fs from "node:fs";
const engine=process.argv[2]||"wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm";
const prior=process.argv[3];
async function open(file=engine,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text="")=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length);}};
 if(!save&&file===engine)save=await legacySkillSave();
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;}};
}
let g=await open();
const state=()=>g.state();
const cmd=(type,p={},ok=true)=>g.cmd({type,...p},ok);
function walk(x,y,global=false){
 for(let i=0;i<1000;i++){
  const s=state(),p=global?{x:s.exterior.player_global[0],y:s.exterior.player_global[1]}:s.player,d=Math.hypot(x-p.x,y-p.y);
  if(d<.25){cmd("input",{dx:0,dy:0});return;}
  cmd("input",{dx:x-p.x,dy:y-p.y});g.tick(Math.min(.1,d/(92+s.player.realm*7)));
 }
 throw Error("Blocked walking to "+x+","+y+" "+JSON.stringify(state().player))
}
function wait(s){for(let i=0;i<Math.ceil(s*5);i++)g.tick(.2);}
function trader(){walk(519,281);walk(504,281);walk(504,218);}
function herb(){walk(519,281);walk(952,281);walk(952,384);}
function returnTownCenter(){walk(952,281);walk(519,281);}
function enterField(){walk(519,281);walk(990,281);walk(1096,281,true);assert.equal(state().world_id,"thanh_khe_ngoai_vuc");}
function die(){walk(660,416);for(let i=0;i<250&&state().player.alive;i++)g.tick(.2);assert.equal(state().player.alive,false,"actual boar caused death");}
const containerDrop=(id)=>state().ground_loot.find(d=>d.payload.containers.some(c=>c.id===id));
const initial=state().storage.artifact;
assert.equal(initial.kind,"pouch");assert.equal(state().storage.slot_capacity,10);assert.equal(state().storage.weight_capacity_grams,5000);assert.equal(state().storage.used_slots,2);assert.equal(state().storage.used_weight_grams,1310);
cmd("drop_storage");
assert.equal(state().storage.artifact,null);
const last=state().storage.last_drop;
let d=containerDrop(initial.id);
assert(d?.can_pickup);assert.equal(last.drop_id,d.id);
assert.equal(d.payload.containers[0].contents.pill,1);assert.equal(d.payload.containers[0].contents.spirit_stone,12);assert.equal(state().player.spirit_stones,0);
assert.equal(state().player.inventory.pill,0);
cmd("pickup_loot",{drop_id:d.id});assert.equal(state().storage.artifact.id,initial.id);
assert.equal(state().player.inventory.pill,1);assert(!state().storage.last_drop);
cmd("pickup_loot",{drop_id:d.id},false);
cmd("buy_storage",{kind:"ring"},false);
trader();assert(state().storage.can_buy);
cmd("buy_storage",{kind:"ring"});
assert.equal(state().storage.slot_capacity,40);assert.equal(state().storage.weight_capacity_grams,20000);assert.equal(state().storage.artifact.bound,false);
assert.equal(state().player.spirit_stones,4);
console.log("PASS actual starter bag drop/recover once, denied remote purchase, actual ring upgrade and price");

// Gather ore and craft spare blade with its actual stable instance.
walk(504,281);walk(936,280);walk(936,216);walk(959,180);cmd("interact");wait(19);cmd("interact");
walk(936,216);walk(936,280);walk(900,267);walk(908,247);walk(908,200);cmd("learn_profession",{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});cmd("craft",{recipe:"blade"});
const blade=state().player.equipment_instances.find(e=>e.item_id==="blade");
assert(blade);assert.equal(state().player.equipped_weapon,"sword");
walk(908,247);walk(900,267);walk(900,281);walk(952,281);walk(952,384);cmd("interact");returnTownCenter();
const storageId=state().storage.artifact.id, before=state().player.inventory, wallet=state().player.spirit_stones;
enterField();die();
assert.equal(state().storage.artifact,null);assert.equal(state().player.inventory.herb,0);assert.equal(state().player.inventory.pill,0);
assert.equal(state().player.spirit_stones,0);assert.equal(state().player.weapons.sword,1);assert(!state().player.weapons.blade);
d=containerDrop(storageId);assert(d);assert.deepEqual(d.payload.containers[0].contents,{});assert.deepEqual(d.payload.containers[0].equipment,[]);
const deadSave=g.save(), savedDrop=deadSave.zone_states[state().world_id].ground_loot.find(q=>q.id===d.id);
assert(savedDrop);assert.equal(savedDrop.payload.containers[0].contents.spirit_stone,wallet);assert.equal(savedDrop.payload.containers[0].contents.herb,before.herb);
assert.equal(savedDrop.payload.containers[0].contents.pill,before.pill);
assert.deepEqual(savedDrop.payload.containers[0].equipment,[blade]);
g=await open(engine,JSON.stringify(deadSave));
assert.equal(state().player.alive,false);assert.equal(state().storage.artifact,null);assert.equal(containerDrop(storageId).id,d.id);
// Wait in actual active scene while dead until the owner grace expires.
// Real monsters may loot the exact unopened bag; public mob view reveals no contents.
wait(10);assert(!containerDrop(storageId));
let carrier=state().mobs.find(m=>m.hp>0&&m.carried_container_count>0);
assert(carrier,"actual boar must take the unprotected storage artifact");
assert(!("carried_loot" in carrier),"mob must not expose inaccessible bag contents");
const stolen=g.save();const carrierSave=stolen.zone_states[state().world_id].mobs.find(m=>m.id===carrier.id);
assert.deepEqual(carrierSave.carried_loot.containers[0],savedDrop.payload.containers[0]);
g=await open(engine,JSON.stringify(stolen));
assert(state().mobs.some(m=>m.carried_container_count>0));
cmd("respawn");assert.equal(state().world_id,"thanh_khe_thon");
herb();cmd("interact");assert(state().resource_timers.herb_b);returnTownCenter();
enterField();walk(660,416);
let carried=false;
for(let i=0;i<10;i++){
 d=containerDrop(storageId);
 if(d){walk(d.x,d.y);const current=containerDrop(storageId);if(current?.can_pickup){cmd("pickup_loot",{drop_id:current.id});d=current;break}}
 const m=state().mobs.find(m=>m.hp>0&&m.carried_container_count>0);
 if(m){carried=true;assert(!("carried_loot" in m),"hidden container contents are not public mob state");}
 const target=m||state().mobs.find(m=>m.hp>0&&m.kind==="boar"&&Math.hypot(m.x-state().player.x,m.y-state().player.y)<160);
 assert(target,"actual carrier/boar must remain near the death scene");
 cmd("skill",{slot:"q",x:target.x,y:target.y});wait(1.5);
}
assert.equal(state().storage.artifact.id,storageId);
assert.equal(state().player.inventory.herb,before.herb+1);assert.equal(state().player.inventory.pill,before.pill);
assert.equal(state().player.equipment_instances.filter(e=>e.id===blade.id).length,1);
assert.equal(state().storage.last_drop,undefined);
cmd("pickup_loot",{drop_id:d.id},false);
console.log("PASS actual PvE death, ring with contents moved once, save dead/respawn, base gather without bag, recovered same ring and blade",carried?"from actual monster carrier":"from ground");

// Bound space obtained with earned currency; no dropping/abandoning it.
g=await open();herb();for(let i=0;i<3;i++){if(i)wait(19);cmd("interact");}returnTownCenter();trader();
for(let i=0;i<3;i++)cmd("trade",{action:"sell_herb"});
cmd("buy_storage",{kind:"space"});const bound=state().storage.artifact;
assert.equal(bound.bound,true);assert.equal(state().storage.slot_capacity,80);assert.equal(state().storage.weight_capacity_grams,40000);
cmd("drop_storage",{},false);walk(504,281);herb();wait(19);cmd("interact");returnTownCenter();
const boundInventory=state().player.inventory,boundCoins=state().player.spirit_stones;enterField();die();
assert.equal(state().storage.artifact.id,bound.id);assert.deepEqual(state().player.inventory,boundInventory);assert.equal(state().player.spirit_stones,boundCoins);
assert(!containerDrop(bound.id));cmd("respawn");assert.deepEqual(state().player.inventory,boundInventory);
console.log("PASS real bound space purchase; cannot drop and no contents lost on PvE death");

// Actual 36 herbs use 4 cells including currency, fail weight on the 37th.
g=await open();herb();
for(let i=0;i<36;i++){if(i)wait(19);cmd("interact");}
assert.equal(state().storage.used_slots,4);assert.equal(state().storage.used_weight_grams,4910);
wait(19);const xp=state().player.profession_xp;cmd("interact",{},false);
assert.equal(state().storage.used_weight_grams,4910);assert(!state().resource_timers.herb_b);assert.deepEqual(state().player.profession_xp,xp);
assert(state().storage.action_checks["gather:herb"]);
console.log("PASS actual 5kg cap rejects gather atomically; stack runs count actual cells");

// Real prior engine: 12 ore and one pill fit original 24-unit pouch,
// but exceed new 5kg cap. Preserve both held and sealed old contents.
if(prior){
 g=await open(prior);walk(519,281);walk(936,280);walk(936,216);walk(959,180);
 for(let i=0;i<12;i++){if(i)wait(19);cmd("interact");}
 const old=g.save();assert.equal(old.player.inventory.ore,12);
 if(process.argv[4])fs.writeFileSync(process.argv[4],JSON.stringify(old,null,2)+"\n");
 g=await open(engine,JSON.stringify(old));
 assert.deepEqual(state().player.inventory,old.player.inventory);
 assert.equal(state().storage.artifact.id,"storage:starter");assert.equal(state().storage.used_weight_grams,7310);
 assert.equal(state().storage.overflow_weight_grams,2310);
 wait(19);cmd("interact",{},false);assert(!state().resource_timers.ore_a);
 cmd("drop_storage");wait(19);cmd("interact");d=containerDrop("storage:starter");
 cmd("pickup_loot",{drop_id:d.id},false);assert.equal(state().player.inventory.ore,1);
 cmd("drop_item",{item_id:"ore",quantity:1});cmd("pickup_loot",{drop_id:d.id});
 assert.equal(state().player.inventory.ore,12);assert.equal(state().storage.overflow_weight_grams,2310);cmd("pickup_loot",{drop_id:d.id},false);
 // Also migrate the old engine's actual already dropped artifact.
 g=await open(prior,JSON.stringify(old));cmd("drop_storage");const oldDropped=g.save();
 g=await open(engine,JSON.stringify(oldDropped));wait(19);cmd("interact");d=containerDrop("storage:starter");
 cmd("pickup_loot",{drop_id:d.id},false);cmd("drop_item",{item_id:"ore",quantity:1});cmd("pickup_loot",{drop_id:d.id});
 assert.equal(state().player.inventory.ore,12);assert.equal(state().storage.overflow_weight_grams,2310);
 console.log("PASS genuine prior engine held and sealed overfull migration, bounded exact recovery, no duplicate");
}
