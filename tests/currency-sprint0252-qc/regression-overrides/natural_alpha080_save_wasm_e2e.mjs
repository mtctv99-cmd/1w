// Actual released 0.8 -> merged 0.9 migration of active field loot/corpse,
// crafted unique equipment, storage, potential and technique mastery.
// Both saves are made by the actual WASM engine through real gameplay.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const current=process.argv[2],previous=process.argv[3];
assert(current&&previous,'provide actual 0.9 & released 0.8 WASM files');
async function open(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports;
 const read=n=>JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=new TextEncoder().encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error??JSON.stringify(c));return r.state}};
}
let g=await open(previous);
const state=()=>g.state(),cmd=(type,args={},ok=true)=>g.cmd({type,...args},ok);
function wait(s){for(let i=0;i<Math.ceil(s*10);i++)g.tick(.1);}
function walk(x,y,global=false){
 for(let i=0;i<1800;i++){
  const s=state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.3){cmd('input',{dx:0,dy:0});return;}
  assert(s.player.alive);cmd('input',{dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)));
 }
 assert.fail('actual route blocked '+x+','+y);
}
cmd('meditate',{active:true});
for(let i=0;i<1000&&state().player.cultivation+.001<state().breakthrough_need;i++)g.tick(.2);
cmd('breakthrough');
cmd('allocate_potential',{attribute:'strength',amount:1,expected_unspent:5,expected_allocated:0});
cmd('allocate_potential',{attribute:'insight',amount:2,expected_unspent:4,expected_allocated:0});
walk(519,281);walk(775,281);walk(775,360);
cmd('strike',{x:796,y:360});wait(.4);
assert(state().player.technique_mastery['weapon:sword:strike']>0);
walk(775,281);walk(959,281);walk(959,180);cmd('interact');wait(19);cmd('interact');
walk(959,281);walk(855,281);walk(855,218);cmd('craft',{recipe:'blade'});
const spare=state().player.equipment_instances.find(e=>e.item_id==='blade');assert(spare);
walk(855,281);walk(504,281);walk(504,218);cmd('buy_storage',{kind:'ring'});
assert.equal(state().storage.artifact.kind,'ring');
walk(504,281);walk(990,281);walk(1096,281,true);
assert.equal(state().world_id,'thanh_khe_ngoai_vuc');
for(const x of [160,420,560,630])walk(x,416);
cmd('drop_equipment',{instance_id:spare.id});cmd('drop_item',{item_id:'spirit_stone',quantity:2});
const offered=state().ground_loot.filter(p=>p.payload.stacks.spirit_stone===2||p.payload.equipment.some(e=>e.id===spare.id)).map(p=>p.id);
assert.equal(offered.length,2);
for(let i=0;i<60&&state().ground_loot.some(p=>offered.includes(p.id));i++)g.tick(.1);
assert(!state().ground_loot.some(p=>offered.includes(p.id)),'old actual boar acquired both dropped items');
const mobId='field_boar_river';
for(let i=0;i<6;i++){
 const mob=state().mobs.find(p=>p.id===mobId);if(mob.hp===0)break;
 cmd('skill',{slot:'q',x:mob.x,y:mob.y});if(state().mobs.find(p=>p.id===mobId).hp>0)wait(1.5);
}
const d=state().ground_loot.find(p=>p.payload.stacks.spirit_stone===3),c=state().corpses.find(p=>p.mob_id===mobId);
assert(d&&c);assert.deepEqual(d.payload.equipment,[spare]);
walk(545,416);
const oldState=state(),oldSave=g.save(),zone=oldSave.zone_states[oldState.world_id];
assert(zone.ground_loot.some(v=>v.id===d.id)&&zone.corpses.some(v=>v.id===c.id));
g=await open(current,JSON.stringify(oldSave));
const migrated=state(),newSave=g.save();
assert.equal(migrated.world_id,oldState.world_id);
assert.deepEqual(migrated.exterior.player_global,oldState.exterior.player_global);
for(const k of ['inventory','spirit_stones','equipment_instances','equipped_weapon','potential','technique_mastery','skill_mastery','weapon_xp','cultivation','realm'])assert.deepEqual(migrated.player[k],oldState.player[k],k);
const migratedStorage=structuredClone(migrated.player.storage);assert.equal(migratedStorage.payload_revision,2);delete migratedStorage.payload_revision;
assert.deepEqual(migratedStorage,oldState.player.storage,'exact old held treasure identity/content + explicit payload revision');
assert.equal(newSave.inventory_revision,2);
assert.deepEqual(migrated.progression,oldState.progression);
assert.deepEqual(newSave.zone_states[oldState.world_id].ground_loot,zone.ground_loot);
assert.deepEqual(newSave.zone_states[oldState.world_id].corpses,zone.corpses);
assert.deepEqual(newSave.quest_progress,oldSave.quest_progress);
cmd('pickup_loot',{drop_id:d.id},false);cmd('harvest_corpse',{corpse_id:c.id},false);
walk(630,416);walk(d.x,d.y);
cmd('pickup_loot',{drop_id:d.id});cmd('pickup_loot',{drop_id:d.id},false);
cmd('harvest_corpse',{corpse_id:c.id});cmd('harvest_corpse',{corpse_id:c.id},false);
assert(state().player.equipment_instances.some(e=>e.id===spare.id&&e.rank===spare.rank));
assert.equal(state().player.inventory.boar_meat,2);
assert.equal(state().player.inventory.boar_bone,1);
assert.equal(state().player.inventory.boar_tusk,1);
assert.equal(state().player.cultivation,oldState.player.cultivation);
g=await open(current,JSON.stringify(g.save()));
assert(!state().ground_loot.some(v=>v.id===d.id));
assert(state().corpses.find(v=>v.id===c.id).harvested);
assert.equal(state().player.equipment_instances.filter(e=>e.id===spare.id).length,1);
console.log('PASS actual released Alpha0.8 -> merged Alpha0.9 field save: valid exact global position, storage ring, potential, technique/weapon XP, quest/cultivation, actual boar corpse and drop identity/contents preserved, remote denied, unique gear and corpse materials reclaimed exactly once then persisted.');
