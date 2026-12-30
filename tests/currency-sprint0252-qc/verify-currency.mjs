// Actual compiled engine with genuine historical 0.25.1 saves. No positive
// case modifies save fields. Invalid mirror/future schemas are negative tests.
import fs from 'node:fs';import assert from 'node:assert/strict';
const [wasm,content,priorDir,old0,output]=process.argv.slice(2);assert(wasm&&content&&priorDir&&old0&&output);
fs.mkdirSync(output,{recursive:true});const defs=Object.fromEntries(JSON.parse(fs.readFileSync(content+'/items.json')).map(d=>[d.id,d]));
const raw=fs.readFileSync(wasm);
async function open(save='',ok=true){
 const {instance}=await WebAssembly.instantiate(raw,{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,s='')=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert.equal(init.ok!==false,ok,init.error);if(!ok)return init;
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),world:()=>read(e.web_world()),tick:t=>e.web_tick(t),cmd(type,extra={},ok=true){const r=call(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,r.error||type);return r.state}};
}
let g=await open();const st=()=>g.state(),coins=()=>st().player.spirit_stones,slot=()=>st().storage.used_slots,mass=()=>st().storage.used_weight_grams;
const run=()=>st().storage.slot_runs.find(x=>x.item_id==='spirit_stone'),eq=()=>st().player.equipment_instances;
function check(){
 const s=st(),p=s.player,n=p.spirit_stones,r=run();assert.equal(s.storage.capacity_revision,2);assert.equal(g.save().inventory_revision,2);
 assert(!Object.hasOwn(p.inventory,'spirit_stone'));assert(!Object.hasOwn(g.save().player.inventory,'spirit_stone'));
 if(n){assert.deepEqual(r,{item_id:'spirit_stone',quantity:n,stack_limit:100,occupied_slots:Math.ceil(n/100),unit_weight_grams:5});}else assert.equal(r,undefined);
 const ownedMass=p.equipment_instances.reduce((a,e)=>a+defs[e.item_id].weight_grams,0);
 const totalMass=Object.entries(p.inventory).reduce((a,[id,q])=>a+(defs[id]?.weight_grams??0)*q,0)+ownedMass+5*n;
 assert.equal(mass(),totalMass);
 const totalSlots=s.storage.slot_runs.reduce((a,r)=>a+r.occupied_slots,0)+p.equipment_instances.length-s.storage.equipped_instance_ids.length;
 assert.equal(slot(),totalSlots);assert.equal(s.storage.overflow_slots,Math.max(0,slot()-s.storage.slot_capacity));assert.equal(s.storage.overflow_weight_grams,Math.max(0,mass()-s.storage.weight_capacity_grams));
}
function stable(){const s=st();return {player:s.player,ground:s.ground_loot,storage:s.storage,next_id:g.save().next_id,quest_progress:g.save().quest_progress};}
function reject(type,args={}){const before=stable();g.cmd(type,args,false);assert.deepEqual(stable(),before,'denied '+type+' mutated exact state');}
function walk(x,y,global=false){for(let i=0;i<2000;i++){const s=st(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.24){g.cmd('input',{dx:0,dy:0});return;}g.cmd('input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('actual path blocked '+x+','+y);}
function wait(sec){for(let i=0;i<Math.ceil(sec*10);i++)g.tick(.1);}
function trader(){walk(519,281);walk(504,281);walk(504,218);assert(st().equipment.near_trader);}
function earn(n){walk(519,281);walk(952,281);walk(952,384);for(let i=0;i<n;i++){if(i)wait(19);g.cmd('interact');}walk(952,281);walk(504,281);walk(504,218);for(let i=0;i<n;i++){const a=coins(),w=mass();g.cmd('trade',{action:'sell_herb'});assert.equal(coins(),a+3);assert.equal(mass(),w-85);check();}}
function drop(n){const before=coins(),w=mass();g.cmd('drop_item',{item_id:'spirit_stone',quantity:n});assert.equal(coins(),before-n);assert.equal(mass(),w-5*n);const d=st().ground_loot.findLast(x=>x.payload.stacks.spirit_stone===n);assert(d);check();return d.id;}
function take(id,n){const before=coins(),w=mass();g.cmd('pickup_loot',{drop_id:id});assert.equal(coins(),before+n);assert.equal(mass(),w+5*n);check();reject('pickup_loot',{drop_id:id});}
function buy(id){const before=coins(),w=mass(),old=new Set(eq().map(e=>e.id)),offer=st().equipment.offers.find(x=>x.item_id===id);assert(offer.can_buy,offer.reason);g.cmd('buy_gear',{item_id:id});assert.equal(coins(),before-offer.price);assert.equal(mass(),w+defs[id].weight_grams-5*offer.price);const added=eq().find(e=>!old.has(e.id));assert(added);check();return added.id;}
const log=(s,d)=>console.log('PASS',s,d??'');
check();assert.equal(coins(),12);assert.equal(slot(),2);assert.equal(mass(),1310);assert.equal(st().storage.slot_capacity,10);assert.equal(st().storage.weight_capacity_grams,5000);const n=drop(12);assert.equal(slot(),1);assert.equal(mass(),1250);take(n,12);log('starter actual 2/10, 1310g/5000g; drop entire currency frees slot, pickup restores exactly once');
g=await open();earn(30);assert.equal(coins(),102);assert.equal(run().occupied_slots,2);assert.equal(slot(),3);const a=drop(1),b=drop(1);assert.equal(coins(),100);assert.equal(run().occupied_slots,1);assert.equal(slot(),2);take(a,1);assert.equal(run().occupied_slots,2);take(b,1);log('real 30 herb gather/sales crosses stack100/101 with exact mass and no duplicated wallet');
g=await open();trader();const loose=drop(3);assert.equal(coins(),9);let rings=[];for(let i=0;i<8;i++)rings.push(buy('copper_ring'));
assert.equal(slot(),10);assert.equal(coins(),1);assert(st().equipment.offers.find(x=>x.item_id==='copper_ring').can_buy);rings.push(buy('copper_ring'));assert.equal(slot(),10);assert.equal(coins(),0);reject('buy_gear',{item_id:'copper_ring'});reject('pickup_loot',{drop_id:loose});
g.cmd('equip_gear',{slot:'left_ring_1',instance_id:rings[0]});assert.equal(slot(),9);take(loose,3);assert.equal(slot(),10);check();fs.writeFileSync(output+'/full10.json',JSON.stringify(g.save()));log('actual last-stone purchase succeeds at full10 by freeing currency slot; zero-money and full pickup denied atomically; equip ring then pickup');
g=await open();walk(519,281);walk(936,280);walk(936,216);walk(959,180);
for(let i=0;i<7;i++){if(i)wait(19);g.cmd('interact');}
assert.equal(mass(),4810);walk(936,216);walk(936,280);walk(519,281);walk(504,281);walk(504,218);assert(!st().equipment.offers.find(x=>x.item_id==='cloth_robe').can_buy);reject('buy_gear',{item_id:'cloth_robe'});g.cmd('drop_item',{item_id:'ore',quantity:1});buy('cloth_robe');assert.equal(mass(),4605);log('real weight limit validates final paid candidate including currency mass');
for(const name of ['all22','full10','full80']){
 const old=JSON.parse(fs.readFileSync(priorDir+'/'+name+'.json','utf8'));assert.equal(old.inventory_revision,1);g=await open(JSON.stringify(old));check();
 assert.equal(st().player.equipment_layout_version,2);assert.deepEqual(st().player.gear_slots,old.player.gear_slots);assert.deepEqual(eq(),old.player.equipment_instances);assert.equal(coins(),old.player.spirit_stones);assert.deepEqual(st().player.inventory,old.player.inventory);assert.equal(st().player.storage.payload_revision,2);
 const p=structuredClone(st().player);p.storage.payload_revision=1;assert.deepEqual(p,old.player);
 if(name!=='all22'){assert.equal(st().storage.overflow_slots,1);reject('buy_gear',{item_id:'copper_ring'});}
 fs.writeFileSync(output+'/migrated-'+name+'.json',JSON.stringify(g.save()));
 if(name==='full80'){const balance=coins();const dropped=drop(balance);assert.equal(slot(),80);reject('pickup_loot',{drop_id:dropped});const gear=eq().find(e=>e.item_id==='copper_ring');g.cmd('equip_gear',{slot:'left_ring_1',instance_id:gear.id});take(dropped,balance);assert.equal(slot(),80);}
 log('actual prior revision1 '+name+' migrates losslessly, currency adds one physical cell; debt relief enforced');
}
const old=JSON.parse(fs.readFileSync(old0,'utf8'));g=await open(JSON.stringify(old));check();assert.equal(coins(),old.player.spirit_stones);assert.deepEqual(st().player.inventory,old.player.inventory);assert(st().storage.overflow_weight_grams>0);log('genuine pre-capacity old overload preserved, no material or coin deletion');
const legacy=JSON.parse(fs.readFileSync(priorDir+'/legacy-sealed-overfull.json','utf8'));g=await open(JSON.stringify(legacy));check();assert.equal(coins(),legacy.player.spirit_stones);const loss=st().storage.last_drop;assert(loss.recovery_max_usage);assert.equal(loss.recovery_max_usage.slots,11);
const next=g.save();g=await open(JSON.stringify(next));g.cmd('pickup_loot',{drop_id:loss.drop_id});check();assert.equal(slot(),11);assert.equal(st().storage.overflow_slots,1);assert.equal(coins(),legacy.player.spirit_stones);reject('pickup_loot',{drop_id:loss.drop_id});assert(!Object.hasOwn(st().storage,'last_drop'));log('genuine prior rev1 sealed owner recovery ceiling permits exact old full10+new currency debt after reload once');
g=await open(fs.readFileSync(priorDir+'/all22.json','utf8'));const balance=coins(),gear=st().player.gear_slots,id=st().storage.artifact.id;g.cmd('drop_storage');assert.equal(coins(),0);assert.equal(run(),undefined);assert.deepEqual(st().player.gear_slots,gear);const dropId=st().storage.last_drop.drop_id;
const c=g.save().zone_states[st().world_id].ground_loot.find(x=>x.id===dropId).payload.containers[0];assert.equal(c.id,id);assert.equal(c.payload_revision,2);assert.equal(c.contents.spirit_stone,balance);assert.equal(c.sealed_slots,2);assert.equal(c.sealed_weight_grams,50+5*balance);
const dropSave=g.save();g=await open(JSON.stringify(dropSave));g.cmd('pickup_loot',{drop_id:dropId});check();assert.equal(coins(),balance);assert.deepEqual(st().player.gear_slots,gear);reject('pickup_loot',{drop_id:dropId});log('actual pouch/ring drop seals full physical scalar, metadata, save reload and exact one-time recovery; all22 gear retained');
function field(){walk(504,281);walk(519,281);walk(990,281);walk(1096,281,true);walk(660,416);}
g=await open(fs.readFileSync(priorDir+'/all22.json','utf8'));const b0=coins(),id0=st().storage.artifact.id;field();for(let i=0;i<300&&st().player.alive;i++)wait(.2);assert(!st().player.alive);assert.equal(coins(),0);assert(!st().storage.artifact);
const death=g.save();const lost=death.zone_states[st().world_id].ground_loot.find(d=>d.payload.containers.some(c=>c.id===id0)).payload.containers[0];assert.equal(lost.contents.spirit_stone,b0);assert.equal(lost.sealed_weight_grams,50+5*b0);assert.equal(lost.payload_revision,2);assert.deepEqual(st().player.gear_slots,gear);g=await open(JSON.stringify(death));g.cmd('respawn');check();assert.equal(coins(),0);log('actual ordinary storage PvE death seals full currency, equipped gear retained, reload/respawn cannot duplicate');
g=await open();earn(4);g.cmd('buy_storage',{kind:'space'});assert.equal(st().storage.artifact.bound,true);const keep=coins(),bound=st().storage.artifact.id;reject('drop_storage');field();for(let i=0;i<300&&st().player.alive;i++)wait(.2);assert(!st().player.alive);assert.equal(coins(),keep);assert.equal(st().storage.artifact.id,bound);check();log('actual bought bound space retains physical currency on PvE death and cannot be dropped');
const bad=JSON.parse(JSON.stringify(g.save()));bad.inventory_revision=3;assert.match((await open(JSON.stringify(bad),false)).error,/phiên bản|hành trang/);
const mirror=JSON.parse(JSON.stringify(g.save()));mirror.player.inventory.spirit_stone=1;assert.match((await open(JSON.stringify(mirror),false)).error,/linh thạch|sở hữu/);
log('future inventory revision and duplicate scalar+inventory mirror failclosed');
