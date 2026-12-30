// Actual engine commands and actual prior published engine save, no state injection.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [current,previous,capacityPrior]=process.argv.slice(2);
assert(current&&previous&&capacityPrior,'current and real pre-capacity and capacity prior engines required');
async function open(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const bytes=enc.encode(text),p=bytes.length?e.web_alloc(bytes.length):0;
 try{if(bytes.length)new Uint8Array(e.memory.buffer,p,bytes.length).set(bytes);return read(fn(p,bytes.length))}
 finally{if(bytes.length)e.web_release(p,bytes.length)}}
 const init=call(e.web_init,save);assert.notEqual(init.ok,false,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error??JSON.stringify(c));return r.state}};
}
let g=await open(previous);
const state=()=>g.state(),cmd=(type,args={},ok=true)=>g.cmd({type,...args},ok);
function wait(sec){for(let i=0;i<Math.ceil(sec*5);i++)g.tick(.2)}
function walk(x,y){for(let i=0;i<1800;i++){
 const s=state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);
 if(d<.3){cmd('input',{dx:0,dy:0});return}
 cmd('input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));
 }assert.fail('real route blocked '+x+','+y)}
function toOre(){walk(519,281);walk(936,280);walk(936,216);walk(959,180)}
function oreToForge(){walk(936,216);walk(936,280);walk(900,267);walk(908,247);walk(908,200)}
function forgeToOre(){walk(908,247);walk(900,267);walk(936,280);walk(936,216);walk(959,180)}
function learn(id,source='forge_npc',ok=true){return cmd('learn_profession',{profession_id:id,source_kind:'poi',source_id:source},ok)}
// Real older gameplay produces 12 ore (legacy overweight). Both direct
// migration and sequential via actual 0.23 retain inventory, mass and XP.
toOre();for(let i=0;i<12;i++){cmd('interact');if(i<11)wait(19);}
const old=g.save();assert.equal(old.player.profession_xp.mining,12);assert.equal(old.player.inventory.ore,12);
for(const file of [current,capacityPrior]){
 g=await open(file,JSON.stringify(old));assert.equal(state().storage.overflow_weight_grams,file===current?2310:2250);assert.deepEqual(state().player.inventory,old.player.inventory);
 if(file===capacityPrior){const via=g.save();assert.equal(via.inventory_revision,1);g=await open(current,JSON.stringify(via));}
 assert.equal(state().professions[0].id,'mining');assert.equal(state().professions[0].total_xp,12);assert.equal(state().professions[0].rank,2);
 assert.equal(state().player.profession_learning_version,1);assert.equal(g.save().inventory_revision,2);
 assert.deepEqual(state().player.inventory,old.player.inventory);assert.equal(state().storage.overflow_weight_grams,2310);
}
g=await open(capacityPrior);toOre();cmd('interact');const capacitySave=g.save();assert.equal(capacitySave.player.profession_xp.mining,1);
g=await open(current,JSON.stringify(capacitySave));assert.equal(state().professions[0].total_xp,1);assert.equal(state().storage.used_weight_grams,1810);
g=await open(current);assert.deepEqual(state().professions,[]);assert.deepEqual(state().player.profession_xp,{});
learn('smithing','forge_npc',false);toOre();cmd('interact');assert.equal(state().player.inventory.ore,1);assert.deepEqual(state().player.profession_xp,{});
oreToForge();cmd('craft',{recipe:'blade'},false);assert.equal(state().player.inventory.ore,1);
learn('mining');learn('smithing');learn('smithing');assert.equal(state().player.profession_xp.smithing,0);
assert.deepEqual(state().professions.map(p=>p.id),['mining','smithing']);g=await open(current,JSON.stringify(g.save()));
assert.equal(state().player.profession_xp.smithing,0);assert.equal(state().player.profession_xp.mining,0);
forgeToOre();wait(19);
for(let i=0;i<10;i++){cmd('interact');cmd('interact',{},false);
 if(i===5){
   const before=state();assert.equal(before.storage.used_weight_grams,4810);wait(19);
   const xp=state().player.profession_xp.mining;
   cmd('interact',{},false);assert.equal(state().player.profession_xp.mining,xp);
   cmd('drop_item',{item_id:'ore',quantity:6});assert(state().ground_loot.some(d=>d.payload.stacks.ore===6),'explicit drop retains physical ore');
 }else if(i<9)wait(19);
}
assert.equal(state().player.profession_xp.mining,10);const rank=state().professions.find(p=>p.id==='mining');assert.equal(rank.rank,2);assert.equal(rank.rank_progress_xp,0);assert.equal(rank.rank_progress_need,20);
oreToForge();cmd('craft',{recipe:'blade'});assert.equal(state().player.profession_xp.smithing,3);assert.equal(state().player.weapons.blade,1);
walk(908,247);walk(900,267);walk(900,281);walk(519,281);walk(500,234);
cmd('trade',{action:'buy_pill'});assert.equal(state().player.profession_xp.commerce,undefined);learn('commerce','trader');cmd('trade',{action:'buy_pill'});assert.equal(state().player.profession_xp.commerce,1);
assert.equal(state().player.cultivation,0);assert.equal(state().player.realm,0);assert.equal(state().player.profession_xp.herbalism,undefined);
const p=state().player,save=g.save();g=await open(current,JSON.stringify(save));assert.deepEqual(state().player.profession_xp,p.profession_xp);
console.log('PASS dual real prior engine migration and exact overweight/XP, default zero professions, legitimate unlearned mining/trade, actual same-scene lessons, duplicate/failed gates, real rank 2 and craft XP, independent learned zero save and reload, no cultivation gain');
