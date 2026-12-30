// Real commands: horse and flight acquisitions, fights, drops, pickups,
// corpse harvests. No seeded positions, synthetic DTOs or fixture editing.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const wasm=process.argv[2];assert(wasm,'Pass the actual compiled WASM path');
const bytes=fs.readFileSync(wasm);
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(bytes,{}), e=instance.exports, enc=new TextEncoder(), dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text='')=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length)}};
 assert.notEqual(call(e.web_init,save).ok,false);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),command:(type,extra={})=>call(e.web_command,JSON.stringify({type,...extra}))};
}
let g=await open();
const st=()=>g.state(), cmd=(type,extra={},ok=true)=>{let r=g.command(type,extra);assert.equal(r.ok,ok,r.error??type);return r;};
function walk(x,y,global=false){for(let i=0;i<1800;i++){const s=st(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.25){cmd('input',{dx:0,dy:0});return;}cmd('input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('actual walking blocked: '+x+','+y+' at '+JSON.stringify(st().player));}
function wait(t){for(let i=0;i<Math.ceil(t*10);i++)g.tick(.1);}
function trainer(){walk(936,281);for(let i=0;i<200&&!st().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn);i++)wait(.25);assert(st().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn));cmd('learn_skill',{skill:'q',source_id:'town_chau_son'});}
async function validateMountedLoot(drop,corpse,mode){
  const d=id=>st().ground_loot.find(x=>x.id===id), c=id=>st().corpses.find(x=>x.id===id);
  assert.equal(d(drop).can_pickup,true,'ground preview should permit exact pickup');
  if(corpse)assert.equal(c(corpse).can_harvest,true,'ground preview should permit harvest');
  cmd('mount');assert.equal(st().traversal.mode,mode);
  assert.equal(d(drop).can_pickup,false,'mounted pickup flag must deny');
  if(corpse)assert.equal(c(corpse).can_harvest,false,'mounted harvest flag must deny');
  const stable=()=>JSON.stringify([st().player.inventory,st().player.equipment_instances,st().player.spirit_stones,st().storage.used_slots,st().storage.used_weight_grams,g.save().zone_states[st().world_id].ground_loot,g.save().zone_states[st().world_id].corpses]);
  const before=stable();
  assert.match(cmd('pickup_loot',{drop_id:drop},false).error,/Hạ ngự/);
  if(corpse)assert.match(cmd('harvest_corpse',{corpse_id:corpse},false).error,/Hạ ngự/);
  assert.equal(stable(),before,'denied commands must preserve ownership, currency, mass, ground and corpse state');
  g=await open(JSON.stringify(g.save()));assert.equal(st().traversal.mode,mode);
  assert.equal(d(drop).can_pickup,false,'mounted save/reload retains action gating');
  if(corpse)assert.equal(c(corpse).can_harvest,false);
  cmd('mount');assert.equal(st().traversal.mode,'ground');
  assert.equal(d(drop).can_pickup,true);if(corpse)assert.equal(c(corpse).can_harvest,true);
  cmd('pickup_loot',{drop_id:drop});cmd('pickup_loot',{drop_id:drop},false);
  if(corpse){cmd('harvest_corpse',{corpse_id:corpse});cmd('harvest_corpse',{corpse_id:corpse},false);assert.equal(c(corpse).harvested,true);}
  console.log('PASS',mode,corpse?'actual drop/corpse DTO':'actual drop DTO','and commands agree on ground, mounted, reload and dismount; once-only transfer');
}
function killBoar(){
 walk(990,281);walk(1096,281,true);
 walk(160,416);walk(420,416);walk(560,416);walk(630,416);
 const id='field_boar_river';
 for(let i=0;i<7;i++){const m=st().mobs.find(x=>x.id===id);assert(m);if(m.hp<=0)break;cmd('skill',{slot:'q',x:m.x,y:m.y});if(st().mobs.find(x=>x.id===id).hp>0)wait(1.5);}
 const corpse=st().corpses.find(x=>x.mob_id===id);assert(corpse,'actual boar kill created corpse');
 walk(corpse.x,corpse.y);return corpse.id;
}
walk(519,281);walk(504,281);walk(504,218);cmd('trade',{action:'buy_horse'});cmd('equip_mount',{mount:'horse'});
walk(504,281);walk(519,281);trainer();
let corpse=killBoar();cmd('drop_item',{item_id:'pill',quantity:1});
let drop=st().ground_loot.find(x=>x.payload.stacks.pill===1);await validateMountedLoot(drop.id,corpse,'horse');
// New actual player; craft flight through four ore, profession, breakthroughs.
g=await open();walk(519,281);trainer();walk(936,280);walk(936,216);walk(959,180);
for(let i=0;i<4;i++){cmd('interact');if(i<3)wait(19);}
walk(936,216);walk(936,280);walk(900,267);walk(908,247);walk(908,200);
cmd('learn_profession',{profession_id:'smithing',source_kind:'poi',source_id:'forge_npc'});
for(let realm=1;realm<=2;realm++){cmd('meditate',{active:true});for(let i=0;i<1800&&st().player.cultivation+.001<st().breakthrough_need;i++)g.tick(.2);cmd('breakthrough');assert.equal(st().player.realm,realm);}
cmd('craft',{recipe:'flying_sword'});cmd('equip_mount',{mount:'flying_sword'});
walk(908,247);walk(900,267);walk(855,281);cmd('drop_item',{item_id:'pill',quantity:1});
drop=st().ground_loot.find(x=>x.payload.stacks.pill===1);await validateMountedLoot(drop.id,null,'flying_sword');

// Flight must obey the same corpse gating as horseback. In realm2 the
// learned Q technique still creates a genuine corpse, not a fixture.
corpse=killBoar();cmd('drop_item',{item_id:'spirit_stone',quantity:1});
drop=st().ground_loot.find(x=>x.payload.stacks.spirit_stone===1 && x.owner_id===null);assert(drop);
await validateMountedLoot(drop.id,corpse,'flying_sword');
// A genuine PvE death also exposes no executable pickup preview.
g=await open();walk(519,281);walk(990,281);walk(1096,281,true);walk(160,416);walk(420,416);walk(560,416);walk(660,416);
for(let i=0;i<250&&st().player.alive;i++)g.tick(.2);assert.equal(st().player.alive,false);
const own=st().ground_loot.find(x=>x.payload.containers.length);assert(own);assert.equal(own.can_pickup,false);assert.match(cmd('pickup_loot',{drop_id:own.id},false).error,/trọng thương/);
console.log('PASS actual PvE death makes owned drop pickup preview false and command rejects');
