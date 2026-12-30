import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real compiled Rust WASM, actual player movement/commands, no seeded state.
// Optional previous real build supplies old flat-equipment save migration.
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
const enginePath=process.argv[2]||fileURLToPath(new URL("../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm",import.meta.url));
const oldPath=process.argv[3];
async function open(file=enginePath,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
 const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const invoke=(fn,text="")=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 if(!save&&file===enginePath)save=await legacySkillSave();
 invoke(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),
   cmd(c,ok=true){const r=invoke(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;},
   tick:dt=>e.web_tick(dt),wait(seconds){for(let i=0;i<Math.ceil(seconds/.1);i++)e.web_tick(.1);}};
}
let g=await open();
function walk(x,y,global=false){
 for(let i=0;i<1500;i++){
  const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.3){g.cmd({type:'input',dx:0,dy:0});return}
  g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)));
 }
 assert.fail("actual route stuck "+x+","+y);
}
const cmd=(type,args={},ok=true)=>g.cmd({type,...args},ok);
if(oldPath){
 g=await open(oldPath);
 // Actual old equipment crafted from harvested ore, no fabricated save.
 walk(519,281);walk(959,281);walk(959,180);
 for(let i=0;i<2;i++){cmd("interact");g.wait(19);}
 walk(959,281);walk(855,281);walk(855,218);
 cmd("craft",{recipe:"blade"});
 const old=g.save();assert(!("equipment_instances" in old.player));
 g=await open(enginePath,JSON.stringify(old));
 assert.deepEqual(g.state().player.weapons,old.player.weapons);
 assert.deepEqual(g.state().player.inventory,old.player.inventory);
 const migrated=g.state().player.equipment_instances;
 assert.equal(migrated.length,2);assert(migrated.some(e=>e.id==="equipment:starter-sword"));
 assert(migrated.some(e=>e.id==="equipment:legacy-blade"&&e.item_id==="blade"));
 const blade=migrated.find(e=>e.item_id==="blade");
 cmd("drop_equipment",{instance_id:blade.id});
 const d=g.state().ground_loot.find(d=>d.payload.equipment.some(e=>e.id===blade.id));
 assert(d&&!g.state().player.weapons.blade);
 cmd("pickup_loot",{drop_id:d.id});
 cmd("pickup_loot",{drop_id:d.id},false);
 assert(g.state().player.equipment_instances.some(e=>e.id===blade.id));
 cmd("drop_equipment",{instance_id:"equipment:starter-sword"},false);
 console.log("PASS actual old craft/save migration to stable gear instances; drop/recover same ID once");
}
g=await open();
const initialStones=g.state().player.spirit_stones;
// Deliberate ordinary ground item: transfer exactly once and save/expiry.
cmd("drop_item",{item_id:"spirit_stone",quantity:1});
let d=g.state().ground_loot[0];
assert.equal(g.state().player.spirit_stones,initialStones-1);
assert(d.can_pickup);
cmd("pickup_loot",{drop_id:d.id});
cmd("pickup_loot",{drop_id:d.id},false);
assert.equal(g.state().player.spirit_stones,initialStones);
cmd("drop_item",{item_id:"spirit_stone",quantity:1});
const expiring=g.state().ground_loot[0].id;
g.wait(45);
const beforeExpiry=g.save();g=await open(enginePath,JSON.stringify(beforeExpiry));
assert(g.state().ground_loot.find(p=>p.id===expiring).expires_in>40);
g.wait(46);
assert(!g.state().ground_loot.some(p=>p.id===expiring));
cmd("pickup_loot",{drop_id:expiring},false);
console.log("PASS actual ground currency drop/pickup once and active-second expiry across reload");
// Training dummy: actual kill, no ground or corpse loot.
walk(519,281);walk(700,281);walk(775,360);
const cultivation0=g.state().player.cultivation;
for(let i=0;i<5;i++){
 const dummy=g.state().mobs.find(m=>m.id==="dummy");if(dummy.hp===0)break;
 cmd("skill",{slot:"q",x:dummy.x,y:dummy.y});if(g.state().mobs.find(m=>m.id==="dummy").hp>0)g.wait(1.5);
}
assert.equal(g.state().mobs.find(m=>m.id==="dummy").hp,0);
assert.equal(g.state().ground_loot.length,0);assert.equal(g.state().corpses.length,0);
assert.equal(g.state().player.cultivation,cultivation0);
// Craft a real spare weapon from two harvested ore, then a monster can
// physically pick and later drop that same unique instance.
walk(775,281);walk(936,280);walk(936,216);walk(959,180);
for(let j=0;j<2;j++){cmd("interact");g.wait(19);}
walk(936,216);walk(936,280);walk(900,267);walk(908,247);walk(908,200);
cmd("learn_profession",{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});
cmd("craft",{recipe:"blade"});
const spare=g.state().player.equipment_instances.find(e=>e.item_id==="blade");assert(spare);
walk(908,247);walk(900,267);walk(900,281);
// Move through real continuous outdoor seam and bridge.
walk(990,281);walk(1096,281,true);
walk(160,416);walk(420,416);walk(560,416);walk(630,416);
const boarId="field_boar_river", walletBefore=g.state().player.spirit_stones;
cmd("drop_equipment",{instance_id:spare.id});
cmd("drop_item",{item_id:"spirit_stone",quantity:2});
const offered=g.state().ground_loot.filter(p=>p.payload.stacks.spirit_stone===2||p.payload.equipment.some(e=>e.id===spare.id)).map(p=>p.id);
assert.equal(offered.length,2);
for(let i=0;i<60&&g.state().ground_loot.some(p=>offered.includes(p.id));i++)g.tick(.1);
assert(!g.state().ground_loot.some(p=>offered.includes(p.id)),"real wild boar picked both ground loot records");
let mob=g.state().mobs.find(p=>p.id===boarId);
assert.equal(mob.carried_units,4);assert.equal(mob.carried_equipment_count,1);assert(!("carried_loot" in mob),"hidden carried payload not exposed");
g=await open(enginePath,JSON.stringify(g.save()));
assert.equal(g.state().mobs.find(p=>p.id===boarId).carried_units,4,"mob inventory persisted while alive");
for(let i=0;i<5;i++){
 mob=g.state().mobs.find(p=>p.id===boarId);if(mob.hp===0)break;
 cmd("skill",{slot:"q",x:mob.x,y:mob.y});if(g.state().mobs.find(p=>p.id===boarId).hp>0)g.wait(1.5);
}
let s=g.state();assert.equal(s.mobs.find(p=>p.id===boarId).hp,0);
assert.equal(s.player.cultivation,cultivation0);
assert.equal(s.player.spirit_stones,walletBefore-2,"kill does not directly award currency");
d=s.ground_loot.find(p=>p.payload.stacks.spirit_stone===3);
let c=s.corpses.find(p=>p.mob_id===boarId);
assert(d&&c);assert.deepEqual(d.payload.equipment,[spare],"actual monster drops same picked equipment ID and rank");assert.deepEqual(c.materials,{boar_bone:1,boar_meat:2,boar_tusk:1});
assert(!("demon_core" in c.materials));
assert.equal(c.species_id,"boar");
// Move away beyond pickup radius using actual walking. No remote pickup or harvesting.
walk(545,416);
assert(!g.state().ground_loot.find(p=>p.id===d.id).can_pickup);
cmd("pickup_loot",{drop_id:d.id},false);
cmd("harvest_corpse",{corpse_id:c.id},false);
const save=g.save();g=await open(enginePath,JSON.stringify(save));
assert(g.state().ground_loot.some(p=>p.id===d.id));assert(g.state().corpses.some(p=>p.id===c.id));
walk(630,416);walk(d.x,d.y);
cmd("pickup_loot",{drop_id:d.id});cmd("pickup_loot",{drop_id:d.id},false);
assert.equal(g.state().player.spirit_stones,walletBefore+1);
assert(g.state().player.equipment_instances.some(e=>e.id===spare.id&&e.rank===spare.rank));
// New mass limit must deny entire anatomical payload (5100g projected),
 // then actual meditation raises capacity enough without any item deletion.
const beforeHarvest=structuredClone(g.state().player.inventory);
assert(g.state().corpses.find(v=>v.id===c.id)&&!g.state().corpses.find(v=>v.id===c.id).can_harvest);
cmd("harvest_corpse",{corpse_id:c.id},false);
assert.deepEqual(g.state().player.inventory,beforeHarvest);assert(!g.state().corpses.find(v=>v.id===c.id).harvested);
const needed=5100+5*g.state().player.spirit_stones;cmd("meditate",{active:true});for(let i=0;i<100&&g.state().storage.weight_capacity_grams<needed;i++)g.tick(.1);cmd("meditate",{active:false});
assert(g.state().storage.weight_capacity_grams>=needed);
cmd("harvest_corpse",{corpse_id:c.id});cmd("harvest_corpse",{corpse_id:c.id},false);
assert.equal(g.state().player.inventory.boar_meat,2);assert.equal(g.state().player.inventory.boar_bone,1);assert.equal(g.state().player.inventory.boar_tusk,1);
g=await open(enginePath,JSON.stringify(g.save()));
assert(g.state().corpses.find(p=>p.id===c.id).harvested);assert(!g.state().ground_loot.some(p=>p.id===d.id));
console.log("PASS actual boar ground pickup, carried inventory save/death drop exactly once, remote rejection, corpse harvest once, no demon core/tu vi");
