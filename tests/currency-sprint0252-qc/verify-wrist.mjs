// Independent actual engine acceptance. No save injection for successful game actions.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const [current,previous,content,output,oldSaveFixtures,prior025,prior025Fixtures]=process.argv.slice(2);
assert(current&&previous&&content&&output&&oldSaveFixtures&&prior025&&prior025Fixtures,"Usage: node equipment025_wasm_e2e.mjs CURRENT_WASM PRIOR_0243_WASM CONTENT_DIR OUTPUT_DIR PRIOR_FIXTURES_DIR PRIOR_025_WASM PRIOR_025_FIXTURES_DIR");fs.mkdirSync(output,{recursive:true});
const oldBytes=fs.readFileSync(previous);
assert.equal(createHash('sha256').update(oldBytes).digest('hex'),'82f972feaccf570b4aa4ebf76017717aa26f129472f2c05e18ccdb5865fac254');
assert.equal(createHash('sha256').update(fs.readFileSync(prior025)).digest('hex'),'52115bf6ca72aad2c67918f233eeb86403606e6d22b9cd35f615021404119e8d');
const defs=Object.fromEntries(JSON.parse(fs.readFileSync(content+'/items.json')).map(x=>[x.id,x]));
const events=[];
const log=(name,data={})=>{events.push({name,...data});console.log('PASS',name,JSON.stringify(data))};
async function open(path=current,save='',expected=true){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text='')=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert.equal(init.ok!==false,expected,JSON.stringify(init));if(!expected)return init;
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),exec(c){return call(e.web_command,JSON.stringify(c))},cmd(type,extra={},ok=true){const r=call(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,JSON.stringify({type,extra,error:r.error}));return r.state;}};
}
let g;
const st=()=>g.state(), slot=id=>st().equipment.slots.find(x=>x.id===id), equip=(s,id)=>g.cmd('equip_gear',{slot:s,instance_id:id}), unequip=s=>g.cmd('unequip_gear',{slot:s});
const eqids=()=>Object.values(st().player.gear_slots).filter(Boolean);
const owned=()=>st().player.equipment_instances;
const actual=(id)=>owned().find(e=>e.id===id);
const totalMass=()=>owned().reduce((sum,i)=>sum+defs[i.item_id].weight_grams,0)+Object.entries(st().player.inventory).reduce((sum,[id,n])=>sum+(defs[id]?.weight_grams??0)*n,0);
function invariant(){
 const s=st();const ids=eqids();assert.equal(new Set(ids).size,ids.length,'duplicate equipped IDs');
 assert.equal(new Set(owned().map(i=>i.id)).size,owned().length,'duplicate owned IDs');
 for(const id of ids)assert(actual(id),'non-owned gear instance '+id);
 assert.deepEqual([...s.storage.equipped_instance_ids].sort(),[...ids].sort());
 assert.equal(s.storage.used_weight_grams,totalMass(),'exact count all carried equipped mass');
 const counted=owned().length-ids.length+(s.storage.slot_runs??[]).reduce((sum,x)=>sum+x.occupied_slots,0);
 assert.equal(s.storage.used_slots,counted,'exact carried slot count');
 assert.equal(s.storage.active_equipment_id??null,s.player.gear_slots.right_hand??null);
 for(const row of s.equipment.slots)assert.equal(row.instance_id??null,s.player.gear_slots[row.id]??null);
}
function stable(){const s=st();return {player:s.player,storage:{slots:s.storage.used_slots,weight:s.storage.used_weight_grams,capacity:s.storage.slot_capacity,weightCapacity:s.storage.weight_capacity_grams,ids:s.storage.equipped_instance_ids},saveNextId:g.save().next_id,ground:s.ground_loot}};
function reject(type,extra={}){const before=stable();g.cmd(type,extra,false);assert.deepEqual(stable(),before,'failed '+type+' mutated authoritative state');}
function wait(t){for(let i=0;i<Math.ceil(t*10);i++)g.tick(.1)}
function walk(x,y,global=false){for(let i=0;i<1800;i++){const s=st(),p=global?{x:s.exterior.player_global[0],y:s.exterior.player_global[1]}:s.player;const dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.25){g.cmd('input',{dx:0,dy:0});return;}g.cmd('input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('blocked actual path '+x+','+y+' at '+st().player.x+','+st().player.y)}
function trader(){walk(519,281);walk(504,281);walk(504,218);assert(st().equipment.near_trader);}
function earn(n){walk(519,281);walk(952,281);walk(952,384);for(let i=0;i<n;i++){if(i)wait(19);g.cmd('interact');}walk(952,281);walk(504,281);walk(504,218);for(let i=0;i<n;i++)g.cmd('trade',{action:'sell_herb'});}
function buy(item_id){const ids=new Set(owned().map(e=>e.id));const coins=st().player.spirit_stones;const price=st().equipment.offers.find(x=>x.item_id===item_id)?.price;assert(Number.isInteger(price)&&price>0,'real merchant offer '+item_id);const prevMass=st().storage.used_weight_grams,prevSlots=st().storage.used_slots;g.cmd('buy_gear',{item_id});const added=owned().filter(e=>!ids.has(e.id));assert.equal(added.length,1);assert.equal(added[0].item_id,item_id);assert.equal(st().player.spirit_stones,coins-price);assert.equal(st().storage.used_weight_grams,prevMass+defs[item_id].weight_grams);assert.equal(st().storage.used_slots,prevSlots+1);invariant();return added[0].id;}
function equipNew(s,item){const id=buy(item),mass=st().storage.used_weight_grams,cells=st().storage.used_slots;equip(s,id);assert.equal(slot(s).instance_id,id);assert.equal(st().storage.used_slots,cells-1);assert.equal(st().storage.used_weight_grams,mass);invariant();return id;}
const BODY=['right_hand','left_hand','left_foot','right_foot','outer_top','outer_bottom','inner_top','inner_bottom','belt','belt_1','belt_2','belt_3','neck','left_ring_1','left_ring_2','right_ring_1','right_ring_2','pet','left_wrist_wrap','right_wrist_wrap','left_bracelet','right_bracelet'];
g=await open();
assert.equal(st().player.equipment_layout_version,2);
assert.deepEqual(st().equipment.slots.map(x=>x.id).sort(),[...BODY].sort());
const sword=slot('right_hand').instance_id;assert.equal(actual(sword).item_id,'sword');
assert.equal(eqids().length,1);
assert.equal(st().storage.slot_capacity,10);assert.equal(st().storage.weight_capacity_grams,5000);
assert.equal(st().storage.used_slots,1);assert.equal(st().storage.used_weight_grams,1250);
assert.deepEqual(st().player.learned_skills,[]);
for(const s of ['belt_1','belt_2','belt_3']){assert.equal(slot(s).unlocked,false);assert.equal(slot(s).instance_id??null,null);}
reject('buy_gear',{item_id:'cloth_belt'});reject('equip_gear',{slot:'x',instance_id:sword});reject('equip_gear',{slot:'outer_top',instance_id:sword});reject('equip_gear',{slot:'pet',instance_id:'fake'});reject('cast',{slot:'q',aim:{mode:'direction',dx:1,dy:0}});
invariant();log('fresh 22 real slots; baseline 10/5kg, 1 slot 1.25kg; remote buy/invalid slot/locked casting exact rejection');

earn(10);assert.equal(st().player.spirit_stones,42);
g.cmd('buy_storage',{kind:'ring'});assert.equal(st().storage.slot_capacity,40);assert.equal(st().storage.weight_capacity_grams,20000);
const unlocked={};unlocked.left_hand=equipNew('left_hand','wood_shield');
assert.equal(st().player.equipped_weapon,'sword');
const shoe=buy('cloth_shoe_left');reject('equip_gear',{slot:'right_foot',instance_id:shoe});equip('left_foot',shoe);unlocked.left_foot=shoe;
for(const [s,item] of [['right_foot','cloth_shoe_right'],['outer_top','cloth_robe'],['outer_bottom','cloth_trousers'],['inner_top','linen_inner_top'],['inner_bottom','linen_inner_bottom'],['neck','copper_necklace'],['left_ring_1','copper_ring'],['left_ring_2','copper_ring'],['right_ring_1','copper_ring'],['right_ring_2','copper_ring']])unlocked[s]=equipNew(s,item);
assert.equal(new Set(Object.values(unlocked).filter(id=>actual(id).item_id==='copper_ring')).size,4);
const jade=buy('belt_jade');reject('equip_gear',{slot:'belt_1',instance_id:jade});
unlocked.belt=equipNew('belt','cloth_belt');
for(const s of ['belt_1','belt_2','belt_3'])assert.equal(slot(s).unlocked,true);
equip('belt_1',jade);unlocked.belt_1=jade;
unlocked.belt_2=equipNew('belt_2','belt_gourd');unlocked.belt_3=equipNew('belt_3','belt_talisman');unlocked.pet=equipNew('pet','pet_rabbit');
assert.equal(eqids().length,18);
const wrists={left_wrist_wrap:'cloth_wrist_wrap',right_wrist_wrap:'cloth_wrist_wrap',left_bracelet:'copper_bracelet',right_bracelet:'copper_bracelet'};
for(const [s,item] of Object.entries(wrists)){
 const id=buy(item);assert.equal(defs[item].weight_grams,item==='cloth_wrist_wrap'?40:60);assert.equal(st().equipment.offers.find(o=>o.item_id===item).price,1);
 reject('equip_gear',{slot:item==='cloth_wrist_wrap'?'left_bracelet':'left_wrist_wrap',instance_id:id});
 reject('equip_gear',{slot:'left_ring_1',instance_id:id});
 equip(s,id);unlocked[s]=id;invariant();
}
assert.equal(eqids().length,22);
assert.equal(new Set(Object.keys(wrists).map(s=>unlocked[s])).size,4);
reject('equip_gear',{slot:'left_bracelet',instance_id:unlocked.left_ring_1});
reject('equip_gear',{slot:'left_wrist_wrap',instance_id:unlocked.right_ring_2});
log('four independent wrist/bracelet items, exact 200g combined, one stone each, wrong slot rejection preserves state');
const oldLayout={...st().player.gear_slots};invariant();
const allSave=g.save();fs.writeFileSync(output+'/all-equipped.json',JSON.stringify(allSave,null,2));
g=await open(current,JSON.stringify(allSave));assert.deepEqual(st().player.gear_slots,oldLayout);invariant();
log('all 22 slots equipped from actual merchant; four unique rings; field IDs/save reload',{mass:st().storage.used_weight_grams,bagSlots:st().storage.used_slots,coins:st().player.spirit_stones});
for(const [left,right] of [['left_wrist_wrap','right_wrist_wrap'],['left_bracelet','right_bracelet']]){
 const a=unlocked[left],b=unlocked[right],weight=st().storage.used_weight_grams;
 equip(right,a);assert.equal(slot(left).instance_id??null,null);assert.equal(slot(right).instance_id,a);assert(actual(b));assert.equal(st().storage.used_slots,2);assert.equal(st().storage.used_weight_grams,weight);
 equip(left,b);equip(left,a);equip(right,b);assert.deepEqual(st().player.gear_slots,oldLayout);invariant();
 reject('drop_equipment',{instance_id:a});
}
log('wrist same-type side moves clear source; displaced instance returns, mass unchanged, worn drop denied');
g=await open(current,JSON.stringify(allSave));
const looseWrist=unlocked.left_bracelet;unequip('left_bracelet');const keepWrist=eqids().sort();
g.cmd('drop_storage');const dropWrist=st().storage.last_drop;assert(!actual(looseWrist));assert.deepEqual(eqids().sort(),keepWrist);
const wristContainer=g.save().zone_states[st().world_id].ground_loot.find(d=>d.id===dropWrist.drop_id).payload.containers[0];assert.deepEqual(wristContainer.equipment.map(e=>e.id),[looseWrist]);
g.cmd('pickup_loot',{drop_id:dropWrist.drop_id});assert(actual(looseWrist));equip('left_bracelet',looseWrist);assert.deepEqual(st().player.gear_slots,oldLayout);invariant();
g=await open(current,JSON.stringify(allSave));
log('actual unequipped bracelet payload sealed in storage drop and recovered exact ID, other wrists retained');

const ringA=unlocked.left_ring_1,ringB=unlocked.right_ring_1;
equip('right_ring_1',ringA);
assert.equal(slot('left_ring_1').instance_id??null,null);assert.equal(slot('right_ring_1').instance_id,ringA);assert(actual(ringB));assert.equal(st().storage.used_slots,2);invariant();
equip('left_ring_1',ringB);invariant();
equip('left_ring_1',ringA);equip('right_ring_1',ringB);invariant();assert.deepEqual(st().player.gear_slots,oldLayout);
equip('left_hand',sword);assert.equal(slot('right_hand').instance_id??null,null);assert.equal(st().player.equipped_weapon,'unarmed');assert.equal(slot('left_hand').instance_id,sword);assert(actual(unlocked.left_hand));invariant();
equip('right_hand',sword);equip('left_hand',unlocked.left_hand);invariant();
log('moving same ring/weapon between compatible slots never duplicates; prior slot cleared and displaced piece returned; only right hand attack');
assert.equal(st().equipment.pet.instance_id,unlocked.pet);
const petStart=st().equipment.pet;
walk(504,281);walk(519,281);walk(775,281);wait(2);
const petEnd=st().equipment.pet;
assert.equal(petEnd.instance_id,petStart.instance_id);assert.equal(petEnd.active,true);
assert(Math.hypot(petEnd.x-petStart.x,petEnd.y-petStart.y)>20,'actual follower moved');
assert(Math.hypot(petEnd.x-st().player.x,petEnd.y-st().player.y)<90,'follower follows player');
log('real owned rabbit follower identity and movement, no combat granted',{petStart,petEnd});
const beforeDrop=stable();reject('drop_equipment',{instance_id:unlocked.left_ring_1});assert.deepEqual(stable(),beforeDrop);
g.cmd('equip_weapon',{weapon:'unarmed'});assert.equal(st().player.equipped_weapon,'unarmed');assert.equal(slot('right_hand').instance_id??null,null);assert.equal(slot('left_hand').instance_id,unlocked.left_hand);assert.equal(st().storage.used_slots,2);
g.cmd('equip_weapon',{weapon:'sword'});assert.equal(slot('right_hand').instance_id,sword);invariant();
log('legacy weapon command remains right hand only; equipped drop rejected');
const retained=eqids().sort();const looseId=unlocked.right_ring_2;unequip('right_ring_2');const expectedRetained=eqids().sort();assert.equal(expectedRetained.length,21);g.cmd('drop_storage');assert.equal(st().storage.artifact,null);assert.deepEqual(eqids().sort(),expectedRetained);assert(!actual(looseId));const art=st().storage.last_drop;const lossSave=g.save();const sealed=lossSave.zone_states[st().world_id].ground_loot.find(d=>d.id===art.drop_id).payload.containers[0];
assert.deepEqual(sealed.equipment.map(e=>e.id),[looseId]);assert.equal(sealed.contents.pill,1);
g.cmd('pickup_loot',{drop_id:art.drop_id});assert(actual(looseId));assert.deepEqual(eqids().sort(),expectedRetained);invariant();reject('pickup_loot',{drop_id:art.drop_id});
log('explicit real storage drop/recovery retained equipped gear and recovered exact ordinary ring only');

// Real horse selection disables visual follower, independent of pet ownership.
g=await open(current,JSON.stringify(allSave));
g.cmd('trade',{action:'buy_horse'});g.cmd('equip_mount',{mount:'horse'});g.cmd('mount');
assert.equal(st().equipment.pet.instance_id,unlocked.pet);assert.equal(st().equipment.pet.active,false);
reject('unequip_gear',{slot:'pet'});reject('buy_gear',{item_id:'copper_ring'});
g.cmd('mount');wait(1);assert.equal(st().equipment.pet.active,true);
log('actual mount/dismount suspends follower, equipped identity retained and grounded-only commands enforced');

// Actual PvE death (no health injection): equipped gear survives, ordinary un-equipped gear moves into sealed artifact.
g=await open(current,JSON.stringify(allSave));unequip('right_ring_2');const deathRetained=eqids().sort();const storageId=st().storage.artifact.id;walk(504,281);walk(519,281);walk(990,281);walk(1096,281,true);assert.equal(st().world_id,'thanh_khe_ngoai_vuc');walk(660,416);
for(let i=0;i<300&&st().player.alive;i++)wait(.2);
assert.equal(st().player.alive,false);assert.equal(st().storage.artifact,null);
assert.deepEqual(eqids().sort(),deathRetained);assert.equal(st().equipment.pet.active,false);
assert.equal(actual(looseId),undefined);const deathSave=g.save();const deathDrop=deathSave.zone_states[st().world_id].ground_loot.find(d=>d.payload.containers.some(c=>c.id===storageId));
assert(deathDrop);assert.equal(deathDrop.payload.containers[0].equipment.find(e=>e.id===looseId).id,looseId);
g=await open(current,JSON.stringify(deathSave));assert.equal(st().player.alive,false);assert.deepEqual(eqids().sort(),deathRetained);g.cmd('respawn');assert.deepEqual(eqids().sort(),deathRetained);assert.equal(st().equipment.pet.active,true);invariant();
fs.writeFileSync(output+'/death-equipment.json',JSON.stringify(deathSave,null,2));
log('actual boar death, sealed unequipped ring, all 21 worn gear IDs and pet survive respawn', {storageId,looseId,deathRetained:deathRetained.length});

// Actual capacity mass admission independent of abundant bag slots.
g=await open();walk(519,281);walk(936,280);walk(936,216);walk(959,180);
for(let i=0;i<7;i++){if(i)wait(19);g.cmd('interact');}
assert.equal(st().storage.used_weight_grams,4750);assert(st().storage.used_slots<10);
walk(936,216);walk(936,280);walk(519,281);walk(504,281);walk(504,218);
assert.equal(st().equipment.offers.find(o=>o.item_id==='cloth_robe').can_buy,false);reject('buy_gear',{item_id:'cloth_robe'});
g.cmd('drop_item',{item_id:'ore',quantity:1});equipNew('outer_top','cloth_robe');assert.equal(st().storage.used_weight_grams,4550);
log('7 actual gathered ore -> 4750g rejects 300g robe purchase despite free slots; drop one ore allows it');

g=await open();earn(4);const ids={};ids.belt=equipNew('belt','cloth_belt');ids.belt_1=equipNew('belt_1','belt_jade');ids.belt_2=equipNew('belt_2','belt_gourd');ids.belt_3=equipNew('belt_3','belt_talisman');
const filler=[];while(st().storage.used_slots<10)filler.push(buy('copper_ring'));assert.equal(st().storage.used_slots,10);assert.equal(slot('belt').can_unequip,false);
reject('unequip_gear',{slot:'belt'});reject('unequip_gear',{slot:'belt_1'});reject('buy_gear',{item_id:'copper_ring'});
g=await open(current,JSON.stringify(g.save()));reject('unequip_gear',{slot:'belt'});assert.equal(slot('belt').instance_id,ids.belt);
g.cmd('drop_equipment',{instance_id:filler.pop()});const belt2=buy('cloth_belt');assert.equal(st().storage.used_slots,10);
equip('belt',belt2);assert.equal(slot('belt').instance_id,belt2);for(const s of ['belt_1','belt_2','belt_3'])assert.equal(slot(s).instance_id,ids[s]);assert(actual(ids.belt));
assert.equal(st().storage.used_slots,10);reject('unequip_gear',{slot:'belt'});
for(let i=0;i<4;i++)g.cmd('drop_equipment',{instance_id:filler.pop()});
const beforeUnequip=st().storage.used_weight_grams;assert.equal(st().storage.used_slots,6);assert.equal(slot('belt').can_unequip,true);unequip('belt');
for(const s of ['belt_1','belt_2','belt_3']){assert.equal(slot(s).unlocked,false);assert.equal(slot(s).instance_id??null,null);assert(actual(ids[s]));}
assert.equal(slot('belt').instance_id??null,null);assert(actual(belt2));assert(actual(ids.belt));assert.equal(st().storage.used_slots,10);assert.equal(st().storage.used_weight_grams,beforeUnequip);
const beltReturn=g.save();g=await open(current,JSON.stringify(beltReturn));assert.equal(st().storage.used_slots,10);for(const s of ['belt_1','belt_2','belt_3'])assert(actual(ids[s]));assert(actual(belt2));invariant();
fs.writeFileSync(output+'/full-belt-return.json',JSON.stringify(beltReturn,null,2));
log('full 10-slot belt removal rejected atomically; same belt replacement retained extras; four returned on successful removal; exact save/reload',{belt2,attachments:[ids.belt_1,ids.belt_2,ids.belt_3],slots:10,mass:beforeUnequip});

// Genuine exact previously released saves, including unarmed, earned storage and mount.
// Preserve every prior body/inventory/skill/appearance field except added layout fields.
for(const f of ['fresh','unarmed','all-five','ring','space','horse','flight','female']){
 const oldFile=oldSaveFixtures+'/'+f+'.json';const raw=fs.readFileSync(oldFile,'utf8'),old=JSON.parse(raw);
 const authentic=await open(previous,raw);assert.equal(authentic.state().player.equipment_layout_version,undefined);
 g=await open(current,raw);const newP=st().player;
 assert.equal(newP.equipment_layout_version,2);
 for(const k of ['name','appearance','inventory','equipment_instances','weapons','equipped_weapon','skill_mastery','learned_skills','technique_mastery','spirit_stones','profession_xp','storage','traversal'])assert.deepEqual(newP[k],old.player[k]??authentic.state().player[k],f+': '+k);
 assert.equal(eqids().length,old.player.equipped_weapon==='unarmed'?0:1);
 if(eqids().length)assert.equal(actual(slot('right_hand').instance_id).item_id,old.player.equipped_weapon);
 invariant();g=await open(current,JSON.stringify(g.save()));invariant();
 log('genuine prior migration and durable reload '+f,{weapon:st().player.equipped_weapon,slots:st().storage.used_slots,weight:st().storage.used_weight_grams});
}
// Authentic v1 saves from exact previous release. All existing gear and
// all other player/save properties survive the additive revision unchanged.
for(const f of ['all-equipped','full-belt-return','death-equipment','fresh','unarmed','all-five','ring','space','horse','flight','female']){
 const raw=fs.readFileSync(prior025Fixtures+'/'+f+'.json','utf8');
 const prior=await open(prior025,raw), before=prior.state(), beforeSave=prior.save();
 assert.equal(before.player.equipment_layout_version,1);
 g=await open(current,raw);const after=st();
 assert.equal(after.player.equipment_layout_version,2);
 const p=structuredClone(after.player);p.equipment_layout_version=1;
 assert.deepEqual(p,before.player,f+' exact player projection');
 const newSave=g.save();newSave.player.equipment_layout_version=1;
 assert.deepEqual(newSave,beforeSave,f+' exact game save projection');
 for(const k of ['used_slots','used_weight_grams','slot_capacity','weight_capacity_grams','active_equipment_id','equipped_instance_ids'])assert.deepEqual(after.storage[k],before.storage[k],f+' storage '+k);
 for(const slotId of ['left_wrist_wrap','right_wrist_wrap','left_bracelet','right_bracelet'])assert.equal(slot(slotId).instance_id??null,null);
 if(f==='all-equipped')assert.equal(eqids().length,18);
 invariant();g=await open(current,JSON.stringify(g.save()));invariant();
 log('genuine 0.25 rev1 migration preserves all prior fields and independent slots '+f,{equipped:eqids().length,mass:st().storage.used_weight_grams});
}
// Deliberately forged *negative* v1 records must not retroactively acquire v2 gear.
const v1Corrupt=JSON.parse(fs.readFileSync(prior025Fixtures+'/all-equipped.json','utf8'));
v1Corrupt.player.gear_slots.left_wrist_wrap=v1Corrupt.player.gear_slots.left_ring_1;
const forbiddenSlot=await open(current,JSON.stringify(v1Corrupt),false);assert.match(forbiddenSlot.error,/trang bị|phiên bản/i);
const v1Owned=JSON.parse(fs.readFileSync(prior025Fixtures+'/all-equipped.json','utf8'));
v1Owned.player.equipment_instances.push({id:'deliberate-negative-test-only',item_id:'cloth_wrist_wrap',rank:1});
const forbiddenItem=await open(current,JSON.stringify(v1Owned),false);assert.match(forbiddenItem.error,/trang bị|phiên bản/i);
log('v1 future wrist slot and item rejected failclosed');
const old=JSON.parse(fs.readFileSync(oldSaveFixtures+'/fresh.json','utf8'));old.player.equipment_layout_version=3;
const bad=await open(current,JSON.stringify(old),false);assert.match(bad.error,/trang bị|phiên bản/i);log('unknown future equipment layout fails closed',{error:bad.error});
const corrupt=JSON.parse(JSON.stringify(allSave));corrupt.player.gear_slots.left_ring_1=corrupt.player.gear_slots.right_ring_1;
const duplicate=await open(current,JSON.stringify(corrupt),false);assert.match(duplicate.error,/trùng|trang bị/i);log('corrupt saved duplicate ring reference rejected fail-closed',{error:duplicate.error});
const badBelt=JSON.parse(JSON.stringify(allSave));delete badBelt.player.gear_slots.belt;
const rejectBelt=await open(current,JSON.stringify(badBelt),false);assert.match(rejectBelt.error,/đai|trang bị/i);log('corrupt saved attachments without belt rejected fail-closed',{error:rejectBelt.error});

fs.writeFileSync(output+'/equipment-qc-events.json',JSON.stringify(events,null,2));
console.log('INDEPENDENT EQUIPMENT QC PASS',events.length,'milestones');
