// Actual compiled WASM at 20Hz: authored indoor doors, stock conservation,
// dependent identity, pre-interior save and real resident local scene migration.
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const enginePath=process.argv[2]||path.join(root,"wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm");
const priorPath=process.argv[3];
const durable=n=>[n.id,n.world_id,n.household_id,n.appearance_id,n.x,n.y,n.facing,n.energy,n.hunger,n.carried_grain,n.carried_meals,n.carried_herbs,n.carried_by,n.indoors];
const durableLife=life=>({...life,residents:life.residents.map(durable)});
const worlds=new Map(fs.readdirSync(path.join(root,"content")).filter(n=>["town.json","field.json","tay_lo.json","tay_bac_lo.json"].includes(n)||/^thanh_khe_.*\.json$/.test(n)).map(n=>{const w=JSON.parse(fs.readFileSync(path.join(root,"content",n)));return [w.id,w]}));
async function open(file,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
 const e=instance.exports,dec=new TextDecoder(),enc=new TextEncoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,s="")=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}};
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:()=>e.web_tick(.05)};
}
if(priorPath){
 const old=await open(priorPath);for(let i=0;i<80;i++)old.tick();
 const prior=old.save(),before=old.state();
 const migrated=await open(enginePath,JSON.stringify(prior)),s=migrated.state();
 assert.equal(s.village_life.residents.length,11);
 assert.deepEqual(s.player.inventory,prior.player.inventory);
 assert.equal(s.player.spirit_stones,prior.player.spirit_stones);
 assert.deepEqual(migrated.save().quest_progress,prior.quest_progress??{});
 assert.equal(s.world_id,before.world_id);
 for(const n of before.npcs) {
   const now=s.village_life.residents.find(r=>r.id===n.id);assert(now);
   for(const k of ["hunger","energy","carried_grain","carried_meals"])if(k in n)assert.equal(now[k],n[k],k);
 }
 if(before.village_life){
   for(const [k,v] of Object.entries(before.village_life.economy)){if(k==="pantries"){const actual={...s.village_life.economy[k]};assert.equal(actual.tay_bac_watch_household??0,0);delete actual.tay_bac_watch_household;assert.deepEqual(actual,v,k)}else assert.deepEqual(s.village_life.economy[k],v,k)}
 }
 assert.equal(s.village_life.economy.herb_ready,2);
 console.log("PASS actual prior save: legacy resident IDs/energy/hunger/carry, player/quest/household ledger and new finite herb stock");
}
let g=await open(enginePath);
const initial=g.state().village_life.economy;
const sum=(v)=>Object.values(v).reduce((a,b)=>a+b,0);
const grain0=initial.crop_ready+initial.market_grain,meals0=initial.market_meals+sum(initial.pantries);
const herbs0=initial.herb_ready,remedies0=initial.remedies;
const seen=new Set(),entered=new Set(),exited=new Set(),blockedRuns=new Map();
let maxBlocked=0,last=g.state().village_life.residents;
for(let step=0;step<10000;step++){
 g.tick();
 const s=g.state(),e=s.village_life.economy,n=s.village_life.residents;
 assert.equal(n.length,11);
 assert.equal(new Set(n.map(p=>p.id)).size,11);
 assert.deepEqual(s.npcs.map(p=>p.id),n.filter(p=>p.world_id===s.world_id).map(p=>p.id),"render snapshot only actual scene");
 for(const zone of s.exterior.visible_zones)assert.deepEqual(zone.npcs.map(p=>p.id),n.filter(p=>p.world_id===zone.zone_id).map(p=>p.id));
 const infant=n.find(p=>p.age_group==="infant"), caregiver=n.find(p=>p.id===infant.carried_by);
 assert.equal(caregiver.id,"town_moc_nhi");
 assert.deepEqual([infant.world_id,infant.x,infant.y,infant.indoors],[caregiver.world_id,caregiver.x,caregiver.y,caregiver.indoors]);
 assert.equal(e.crop_ready+e.market_grain+n.reduce((a,p)=>a+p.carried_grain,0)+e.grain_cooked,grain0+e.crop_produced);
 assert.equal(e.market_meals+sum(e.pantries)+n.reduce((a,p)=>a+p.carried_meals,0)+e.meals_eaten,meals0+2*e.grain_cooked);
 assert.equal(e.herb_ready+n.reduce((a,p)=>a+p.carried_herbs,0)+e.herbs_processed,herbs0+e.herbs_grown);
 assert.equal(e.remedies+e.remedies_taken,remedies0+e.herbs_processed);
 for(let i=0;i<n.length;i++){
   const p=n[i],prev=last[i];assert.equal(p.id,prev.id);
   assert(p.hunger>=0&&p.hunger<=100);seen.add(p.task);
   assert.equal(p.indoors,!!worlds.get(p.world_id).interior);
   const k=p.activity==="blocked"?(blockedRuns.get(p.id)||0)+1:0;blockedRuns.set(p.id,k);maxBlocked=Math.max(maxBlocked,k);
   if(p.world_id===prev.world_id)assert(Math.hypot(p.x-prev.x,p.y-prev.y)<3.05,"actual no same-scene teleport");
   else{
     const door=worlds.get(prev.world_id).pois.find(q=>q.kind==="door"&&q.target_world===p.world_id);assert(door,"authored door");
     assert(Math.hypot(prev.x-door.x,prev.y-door.y)<=37.05,"must approach door");
     assert.deepEqual([p.x,p.y],door.target_spawn,"actual paired arrival");
     if(p.indoors)entered.add(p.id);else exited.add(p.id);
   }
 }
 last=n;
 if(step===5000){
   const save=g.save(),before=g.state();g=await open(enginePath,JSON.stringify(save));
   assert.deepEqual(durableLife(g.state().village_life),durableLife(before.village_life));
   assert.equal(g.state().world_hour,before.world_hour);
   last=g.state().village_life.residents;
 }
}
const s=g.state(),e=s.village_life.economy;
for(const k of ["crop_produced","grain_harvested","grain_delivered","grain_cooked","meals_eaten","herbs_grown","herbs_harvested","herbs_processed","remedies_taken"])assert(e[k]>0,k);
for(const task of ["harvesting","tending_crop","transporting_crop","cooking_meal","feeding","learning","playing","preparing_remedy","taking_remedy"])assert(seen.has(task),task);
assert.equal(entered.size,9);assert.equal(exited.size,9);assert(maxBlocked<40,"no persistent blockage over two actual days");
console.log("PASS actual 20Hz two-day household indoor routing, paired doors, ledger conservation, caregiver and durable save/reload",JSON.stringify(e),{entered:entered.size,exited:exited.size,maxBlockedTicks:maxBlocked},[...seen].join(","));
