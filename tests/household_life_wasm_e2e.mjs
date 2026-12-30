// Exercise actual WASM simulation: no fake residents, inventory or time state.
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
const enginePath=process.argv[2]||fileURLToPath(new URL("../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm",import.meta.url));
const priorPath=process.argv[3];
async function open(file,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
 const e=instance.exports,dec=new TextDecoder(),enc=new TextEncoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,s="")=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}};
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:()=>e.web_tick(.2)};
}
if(priorPath){
 const old=await open(priorPath);for(let i=0;i<20;i++)old.tick();
 const prior=old.save();
 assert(!("life" in prior.npc_save),"provide real prior household-free build");
 const migrated=await open(enginePath,JSON.stringify(prior)),s=migrated.state();
 assert.equal(s.npcs.length,8);
 assert.deepEqual(s.player.inventory,prior.player.inventory);
 assert.equal(s.player.spirit_stones,prior.player.spirit_stones);
 assert.deepEqual(migrated.save().quest_progress,prior.quest_progress);
 for(const n of old.state().npcs)assert(s.npcs.some(r=>r.id===n.id));
 console.log("PASS actual pre-household save migration, old NPC IDs/player/quest state retained");
}
let g=await open(enginePath);
const initial=g.state().village_life.economy;
const sum=(v)=>Object.values(v).reduce((a,b)=>a+b,0);
const grain0=initial.crop_ready+initial.market_grain,meals0=initial.market_meals+sum(initial.pantries);
const seen=new Set();
for(let step=0;step<2500;step++){
 g.tick();
 const s=g.state(),e=s.village_life.economy,n=s.npcs;
 assert.equal(n.length,8);
 const infant=n.find(p=>p.age_group==="infant");
 const caregiver=n.find(p=>p.id===infant.carried_by);
 assert.equal(caregiver.id,"town_moc_nhi");
 assert.deepEqual([infant.x,infant.y],[caregiver.x,caregiver.y]);
 assert.equal(infant.indoors,false);
 assert.equal(e.crop_ready+e.market_grain+n.reduce((a,p)=>a+p.carried_grain,0)+e.grain_cooked,grain0+e.crop_produced);
 assert.equal(e.market_meals+sum(e.pantries)+n.reduce((a,p)=>a+p.carried_meals,0)+e.meals_eaten,meals0+2*e.grain_cooked);
 for(const p of n){assert(p.hunger>=0&&p.hunger<=100);seen.add(p.task);}
 if(step===1250){
   const save=g.save(),before=g.state();g=await open(enginePath,JSON.stringify(save));
   assert.deepEqual(g.state().village_life,before.village_life);
   assert.deepEqual(g.state().npcs.map(n=>[n.id,n.hunger,n.carried_grain,n.carried_meals]),before.npcs.map(n=>[n.id,n.hunger,n.carried_grain,n.carried_meals]));
 }
}
const s=g.state(),e=s.village_life.economy;
for(const k of ["crop_produced","grain_harvested","grain_delivered","grain_cooked","meals_eaten"])assert(e[k]>0,k);
for(const task of ["harvesting","tending_crop","transporting_crop","cooking_meal","feeding","learning","playing"])assert(seen.has(task),task);
console.log("PASS real village-life WASM conservation, household roles, caregiver, save/reload",JSON.stringify(e),[...seen].join(","));
