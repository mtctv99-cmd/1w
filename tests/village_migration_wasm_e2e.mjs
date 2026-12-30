import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
const wasm=process.argv[2],fixtureDir=process.argv[3];
assert(wasm&&fixtureDir,'usage: node tests/village_migration_wasm_e2e.mjs <new wasm> <actual previous engine-generated fixture dir>');
const binary=fs.readFileSync(wasm);
async function open(save){
 const {instance}=await WebAssembly.instantiate(binary,{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function invoke(fn,raw){const b=enc.encode(raw),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}}
 const init=invoke(e.web_init,JSON.stringify(save));assert(init.player,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),world:()=>read(e.web_world()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=invoke(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;}};
}
const index=JSON.parse(fs.readFileSync(path.join(fixtureDir,'index.json'),'utf8'));
let relocated=0,recovered=0,untouched=0;
for(const row of index){
 const old=JSON.parse(fs.readFileSync(path.join(fixtureDir,row.file),'utf8'));
 let g=await open(old), now=g.save();
 assert.equal(now.village_layout_revision,1,row.file);
 assert.equal(now.player.appearance.preset_id,old.player.appearance?.preset_id??"male_adult_van_du",row.file+" exact legacy appearance default");
 assert.equal(now.world_id,old.world_id,row.file);
 const moved=now.player.x!==old.player.x||now.player.y!==old.player.y;
 assert.equal(moved,row.candidateBlocked,row.file+' movement exactly as authored'); moved?relocated++:untouched++;
 for(const k of ['name','hp','qi','stamina','cultivation','realm','spirit_stones','inventory','storage','equipment_instances','weapons','weapon_xp','skill_mastery','potential','technique_mastery','profession_xp','alive','roots','aptitude'])assert.deepEqual(now.player[k],old.player[k],row.file+' '+k);
 assert.equal(now.player.skill_learning_version,1);assert.deepEqual(now.player.learned_skills,[...new Set([...(old.player.learned_skills??['q','e']),'kick'])].sort(),row.file+' historic kick retained');
 assert.deepEqual(now.quest_progress,old.quest_progress,row.file+' quest');
 assert(Math.abs(now.npc_save.elapsed-old.npc_save.elapsed)<1e-8,row.file+' NPC clock');
 assert.deepEqual(now.npc_save.life,old.npc_save.life,row.file+' economy');
 for(const [zone,z] of Object.entries(old.zone_states)){
  const current=now.zone_states[zone];assert(current,row.file+' '+zone);
  for(const k of ['ground_loot','corpses','mobs']){
   const scrub=v=>v?.map(({x,y,...rest})=>rest);
   assert.deepEqual(scrub(current[k]),scrub(z[k]),row.file+' '+zone+' '+k);
  }
 }
 // The actual dropped container remains the exact instance+payload, at a
 // real nearby reachable position. Recover it and then currency once.
 const storage=old.player.last_storage_drop;
 if(storage&&storage.zone_id===now.world_id){
  const drops=now.zone_states[now.world_id].ground_loot;
  const bag=drops.find(d=>d.id===storage.drop_id);
  const currency=drops.find(d=>d.payload.stacks.spirit_stone>0);
  assert(bag&&currency,row.file);
  assert.deepEqual([now.player.last_storage_drop.x,now.player.last_storage_drop.y],[bag.x,bag.y],row.file);
  const approach=target=>{
   for(let i=0;i<120;i++){
    const p=g.state().player,dist=Math.hypot(target.x-p.x,target.y-p.y);
    if(dist<=33){g.cmd({type:'input',dx:0,dy:0});return;}
    g.cmd({type:'input',dx:target.x-p.x,dy:target.y-p.y});g.tick(Math.min(.05,dist/92));
   }
   assert.fail(row.file+' migrated item out of actual reach');
  };
  approach(bag);g.cmd({type:'pickup_loot',drop_id:bag.id});
  assert.equal(g.state().player.storage.id,bag.payload.containers[0].id,row.file);
  const afterBag=g.save();for(const [key,count] of Object.entries(bag.payload.containers[0].contents)) assert.equal(afterBag.player.inventory[key],(now.player.inventory[key]??0)+count,row.file+key);
  for(const item of bag.payload.containers[0].equipment) assert.deepEqual(afterBag.player.equipment_instances.find(i=>i.id===item.id),item,row.file);
  g.cmd({type:'pickup_loot',drop_id:bag.id},false);
  approach(currency);const balance=g.state().player.spirit_stones;g.cmd({type:'pickup_loot',drop_id:currency.id});
  assert.equal(g.state().player.spirit_stones,balance+currency.payload.stacks.spirit_stone,row.file);
  g.cmd({type:'pickup_loot',drop_id:currency.id},false);recovered++;
 }
 const persisted=g.save();g=await open(persisted);assert.deepEqual([g.state().player.x,g.state().player.y],[persisted.player.x,persisted.player.y],row.file+' exact reload');
 assert.equal(g.save().village_layout_revision,1);
}
console.log('PASS actual previous-save migration',index.length,'fixtures',relocated,'relocated',untouched,'exact-position',recovered,'actual one-time container+currency recoveries');
