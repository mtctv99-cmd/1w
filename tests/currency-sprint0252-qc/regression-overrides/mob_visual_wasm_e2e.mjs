import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real actual old/new Rust WASM parity and authoritative visual event lifecycle.
// No modified save/player positions; all movement/attacks through real commands.
import fs from "node:fs";import assert from "node:assert/strict";
const updated=process.argv[2],baseline=process.argv[3];assert(updated&&baseline,"Usage: node tests/mob_visual_wasm_e2e.mjs NEW.wasm OLD.wasm");
async function open(path,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=""){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(b.length)e.web_release(p,b.length)}}
 if(!save&&(path===updated||equipmentExpanded))save=await legacySkillSave();
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:d=>e.web_tick(d)};
}
const strip=o=>JSON.parse(JSON.stringify(o,(k,v)=>k==="visual"?undefined:v));
const layoutChanged=process.argv.includes('--layout-changed');
const appearanceMobility=process.argv.includes('--appearance-mobility');
const northwestExpanded=process.argv.includes('--nw-expanded');
const diagonalExpanded=process.argv.includes('--diagonal-expanded');
const capacityExpanded=process.argv.includes('--capacity-expanded');
const professionExpanded=process.argv.includes('--profession-expanded');
const skillExpanded=process.argv.includes('--skill-expanded');
const equipmentExpanded=process.argv.includes('--equipment-expanded');
const validFacing=new Set(["down","left","right","up","down_right","down_left","up_right","up_left"]);
function comparePlayerFacing(next,old){assert(validFacing.has(next)&&validFacing.has(old));if(next!==old)assert(next.includes("_")&&next.split("_").includes(old),"only valid nearest earlier cardinal may differ");return old;}
function diagonalState(next,old){const s=structuredClone(next);s.player.facing=comparePlayerFacing(s.player.facing,old.player.facing);for(const p of s.appearance_catalog??[]){if(p.art.diagonal){assert(p.art.diagonal.walk&&p.art.diagonal.strike&&p.art.diagonal.punch&&p.art.diagonal.kick&&p.art.diagonal.dodge);delete p.art.diagonal;}}for(const e of s.effects){if(e.facing!==undefined){assert(validFacing.has(e.facing));assert(!["damage","hurt","guard","burst","breakthrough"].includes(e.kind));delete e.facing;}}return s;}
function diagonalSave(next,old){const s=structuredClone(next);s.player.facing=comparePlayerFacing(s.player.facing,old.player.facing);return s;}
// 0.23 adds derived physical capacity and an additive persisted revision.
// This combat-only route retains the same starter weapon, one pill and pouch.
// Verify exact new fields before normalizing ONLY documented new capacity DTO
// for the old-engine parity; all world, actors, effects, items and combat stay.
function capacityPlayer(p){const q=structuredClone(p);if(q.storage?.payload_revision!==undefined){assert.equal(q.storage.payload_revision,1);assert.deepEqual(q.storage.contents,{});assert.deepEqual(q.storage.equipment,[]);delete q.storage.payload_revision;}return q;}
function capacityState(next,old){const s=structuredClone(next);if(s.storage?.capacity_revision!==1)return s;
 const t=s.storage;assert.equal(t.base_slots,10);assert.equal(t.base_weight_grams,5000);assert.equal(t.slot_capacity,10);assert.equal(t.weight_capacity_grams,5000);assert.equal(t.used_slots,1);assert.equal(t.used_weight_grams,1250);assert.equal(t.active_equipment_id,"equipment:starter-sword");
 assert.equal(t.overflow_slots,0);assert.equal(t.overflow_weight_grams,0);assert.equal(t.bonus_slots,0);assert.equal(t.bonus_weight_grams,0);
 assert.deepEqual(t.slot_runs,[{item_id:"pill",quantity:1,stack_limit:20,occupied_slots:1,unit_weight_grams:50}]);
 assert(t.action_checks&&typeof t.action_checks["gather:herb"]==="string"&&typeof t.action_checks["equip:sword"]==="string");
 s.player=capacityPlayer(s.player);
 for(const row of s.item_catalog??[]){assert(Number.isInteger(row.weight_grams)&&row.weight_grams>=0);assert(Number.isInteger(row.stack_limit)&&row.stack_limit>=0);delete row.weight_grams;delete row.stack_limit;}
 if(old.storage){const artifact=t.artifact&&{id:t.artifact.id,kind:t.artifact.kind,bound:t.artifact.bound,capacity:t.artifact.capacity};assert.deepEqual(artifact,old.storage.artifact);assert.equal(old.storage.used_units,1);
  s.storage={artifact,used_units:1,capacity:artifact?.capacity??0,can_buy:t.can_buy,can_drop:t.can_drop,offers:t.offers.map(({kind,name,capacity,bound,price,can_buy})=>({kind,name,capacity,bound,price,can_buy}))};if(t.last_drop!==undefined)s.storage.last_drop=t.last_drop;
 }else delete s.storage;
 return s;
}
function capacitySave(next,old){const s=structuredClone(next);if(s.inventory_revision!==undefined){assert.equal(s.inventory_revision,1);delete s.inventory_revision;s.player=capacityPlayer(s.player);}return s;}
const nwId='thanh_khe_tay_bac_lo',guard='tay_bac_watchman',house='tay_bac_watch_household';
function nwState(o){const s=structuredClone(o);if(s.exterior)s.exterior.visible_zones=s.exterior.visible_zones.filter(z=>z.zone_id!==nwId);s.village_life.residents=s.village_life.residents.filter(r=>r.id!==guard);s.village_life.households=s.village_life.households.filter(r=>r.id!==house);const p=s.village_life.economy.pantries;assert.equal(p[house]??0,0);delete p[house];return s;}
function nwSave(o){const s=structuredClone(o);delete s.npc_save.residents[guard];const p=s.npc_save.life.pantries;assert.equal(p[house]??0,0);delete p[house];return s;}
// Alpha0.19 deliberately changes town geometry/NPC positions. Keep the full
// original parity gate for same-layout builds, and independently scope this
// regression to authoritative combat/movement/field state when comparing
// actual prior0.18. Full spatial migration is tested separately.
// Alpha0.20 adds only documented default cosmetic and idle gesture DTO
// fields to this unchanged legacy-command comparison. Verify them before
// normalizing for old engine parity; all previous combat fields stay exact.
function legacyPlayer(p){const q=structuredClone(p);if(q.appearance!==undefined){assert.deepEqual(q.appearance,{preset_id:"male_adult_van_du"});delete q.appearance;}return q;}
function legacyDodge(d){const q=structuredClone(d);for(const [key,value] of Object.entries({blink_cooldown_seconds:1.1,blink_distance_px:100,blink_stamina_cost:28,double_window_seconds:.18,pending_seconds:0,pending_tap:false,tap_max_seconds:.18})){if(key in q){assert.equal(q[key],value);delete q[key];}}return q;}
const combat=o=>{const s=strip(o);return {player:legacyPlayer(s.player),world_id:s.world_id,mobs:s.mobs,effects:s.effects,cooldowns:s.cooldowns,ground_loot:s.ground_loot,corpses:s.corpses,resource_timers:s.resource_timers,cast_targets:s.cast_targets,traversal:s.traversal,dodge_charge:legacyDodge(s.dodge_charge)};};
function exactPublishedParity(o){const s=structuredClone(o);s.player=legacyPlayer(s.player);s.dodge_charge=legacyDodge(s.dodge_charge);if(s.appearance_catalog!==undefined){assert(s.appearance_catalog.some(p=>p.id==="male_adult_van_du"));delete s.appearance_catalog;}delete s.appearance_reason;return s;}
function professionState(next,old){
 const s=structuredClone(next);assert.equal(s.player.profession_learning_version,1);
 assert.deepEqual(s.professions,[]);assert.deepEqual(s.player.profession_xp,{});
 assert.deepEqual(s.profession_catalog.map(p=>p.id),["herbalism","mining","alchemy","smithing","commerce"]);
 assert.equal(s.profession_lessons.length,11);
 delete s.player.profession_learning_version;delete s.professions;delete s.profession_catalog;delete s.profession_lessons;
 for(const [key,oldReason] of Object.entries(old.storage?.action_checks??{})){
  if(key.startsWith("craft:")&&s.player.alive&&s.traversal.mode==="ground"){
   assert.equal(s.storage.action_checks[key],key==="craft:pill"?"Cần học nghề Luyện đan.":"Cần học nghề Luyện khí.");
   s.storage.action_checks[key]=oldReason;
  }else assert.equal(s.storage.action_checks[key],oldReason);
 }
 return s;
}
function skillState(a,b){
 const s=structuredClone(a);assert.equal(s.player.skill_learning_version,1);delete s.player.skill_learning_version;
 assert.deepEqual(s.player.learned_skills,[...new Set([...(b.player.learned_skills??['e','q']),'kick'])].sort());
 s.player.learned_skills=b.player.learned_skills;
 assert(s.skill_lessons.every(l=>['r','x'].includes(l.skill)&&l.source_id==='town_han_du'));delete s.skill_lessons;
 for(const t of s.techniques??[]){assert.equal(t.mastery_progress_need,20);assert.equal(t.mastery_maxed,t.mastery_xp>=600);assert.equal(t.mastery_progress_xp,t.mastery_maxed?20:t.mastery_xp%20);delete t.mastery_progress_xp;delete t.mastery_progress_need;delete t.mastery_maxed;}
 return s;
}
function skillSave(a,b){const s=structuredClone(a);assert.equal(s.player.skill_learning_version,1);delete s.player.skill_learning_version;assert.deepEqual(s.player.learned_skills,[...new Set([...(b.player.learned_skills??['e','q']),'kick'])].sort());s.player.learned_skills=b.player.learned_skills;return s;}
const gearPlayer=(next,old)=>{assert.equal(next.equipment_layout_version,2);assert.equal(old.equipment_layout_version,2);assert.equal(next.storage.payload_revision,2);assert.equal(old.storage.payload_revision,1);next.storage.payload_revision=1;};
const gearOnly=(a,b)=>{a=structuredClone(a);gearPlayer(a.player,b.player);
 assert.equal(a.sprint.active,false);assert(Math.abs(a.sprint.speed_multiplier-1.45)<.0001);assert.equal(a.sprint.stamina_per_second,8);assert.equal(a.sprint.can_sprint,a.sprint.reason===null);delete a.sprint;
 const balance=a.player.spirit_stones;assert.equal(balance,b.player.spirit_stones);
 const s=a.storage;assert.equal(s.capacity_revision,2);assert.equal(b.storage.capacity_revision,1);s.capacity_revision=1;
 assert.equal(s.used_slots,b.storage.used_slots+Math.ceil(balance/100));assert.equal(s.used_weight_grams,b.storage.used_weight_grams+5*balance);s.used_slots=b.storage.used_slots;s.used_weight_grams=b.storage.used_weight_grams;
 assert.deepEqual(s.slot_runs.find(x=>x.item_id==='spirit_stone'),{item_id:'spirit_stone',quantity:balance,stack_limit:100,occupied_slots:Math.ceil(balance/100),unit_weight_grams:5});s.slot_runs=s.slot_runs.filter(x=>x.item_id!=='spirit_stone');
 const stone=a.item_catalog.find(i=>i.id==='spirit_stone');assert.equal(stone.weight_grams,5);assert.equal(stone.stack_limit,100);stone.weight_grams=0;stone.stack_limit=0;
 return a;};
const compare=(a,b)=>{if(equipmentExpanded){assert.deepEqual(gearOnly(a,b),b);return;}a=skillState(a,b);if(skillExpanded){assert.deepEqual(a,b);return;}if(professionExpanded){assert.deepEqual(professionState(a,b),b);return;}a=professionState(a,b);a=capacityState(a,b);if(diagonalExpanded||a.appearance_catalog?.some(p=>p.art.diagonal)&&!b.appearance_catalog?.some(p=>p.art.diagonal))a=diagonalState(a,b);assert.deepEqual(diagonalExpanded||capacityExpanded?a:northwestExpanded?nwState(a):appearanceMobility?exactPublishedParity(a):layoutChanged?combat(a):strip(a),diagonalExpanded||capacityExpanded?b:northwestExpanded?nwState(b):appearanceMobility?exactPublishedParity(b):layoutChanged?combat(b):b);};
const compareSave=(a,b)=>{if(equipmentExpanded){a=structuredClone(a);gearPlayer(a.player,b.player);assert.equal(a.inventory_revision,2);assert.equal(b.inventory_revision,1);a.inventory_revision=1;assert.deepEqual(a,b);return;}a=skillSave(a,b);if(skillExpanded){assert.deepEqual(a,b);return;}if(professionExpanded){const s=structuredClone(a);assert.equal(s.player.profession_learning_version,1);delete s.player.profession_learning_version;assert.deepEqual(s,b);return;}a=structuredClone(a);assert.equal(a.player.profession_learning_version,1);delete a.player.profession_learning_version;a=capacitySave(a,b);if(diagonalExpanded){assert.deepEqual(diagonalSave(a,b),b);return;}if(a.player.facing!==b.player.facing&&a.player.facing.includes("_"))a=diagonalSave(a,b);if(northwestExpanded){assert.deepEqual(nwSave(a),nwSave(b));return;}if(appearanceMobility){const x=structuredClone(a),y=structuredClone(b);x.player=legacyPlayer(x.player);y.player=legacyPlayer(y.player);assert.deepEqual(x,y);return;}if(capacityExpanded||!layoutChanged){assert.deepEqual(a,b);return}assert.deepEqual(legacyPlayer(a.player),legacyPlayer(b.player));assert.deepEqual(a.cooldowns,b.cooldowns);assert.deepEqual(a.zone_states.thanh_khe_ngoai_vuc,b.zone_states.thanh_khe_ngoai_vuc);};
let a=await open(updated),b=await open(baseline),checks=0;
// Compare two actual restored initial saves, not restored versus fresh message state.
b=await open(baseline,JSON.stringify(b.save()));
function parity(){compare(a.state(),b.state());checks++;}
function cmd(c,ok=true){const r=a.cmd(c),q=b.cmd(c);assert.equal(r.ok,ok,r.error);assert.equal(r.ok,q.ok);if(layoutChanged||appearanceMobility||northwestExpanded||diagonalExpanded||capacityExpanded||professionExpanded||skillExpanded||equipmentExpanded){assert.equal(r.error,q.error);compare(r.state,q.state);}else assert.deepEqual(strip(r),q);checks++;return r.state;}
function tick(dt){a.tick(dt);b.tick(dt);parity();}
function wait(s){while(s>.0001){const dt=Math.min(.05,s);tick(dt);s-=dt;}}
function walk(x,y,global=false){
 for(let i=0;i<1500;i++){const s=a.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.2){cmd({type:"input",dx:0,dy:0});return;}
  cmd({type:"input",dx,dy});tick(Math.min(.1,d/(92+s.player.realm*7)));
 }assert.fail("Actual walk blocked "+x+","+y);
}
const id="field_boar_river",mob=()=>a.state().mobs.find(m=>m.id===id);
const neutral={generation:0,facing:"down",moving:false,attack_seq:0,attack_facing:"down",attack_remaining:0,attack_hit:false,hurt_seq:0,hurt_facing:"down",hurt_remaining:0};
parity();assert(a.state().mobs.every(m=>assert.deepEqual(m.visual,neutral)===undefined));
walk(519,281);walk(990,281);walk(1096,281,true);walk(660,416);
let m=mob();assert(m&&m.hp>0);const old=m.visual.attack_seq,hp=a.state().player.hp;
cmd({type:"dodge",dx:m.x-a.state().player.x,dy:m.y-a.state().player.y});tick(.05);
m=mob();assert.equal(m.visual.attack_seq,old+1);assert(!m.visual.attack_hit);assert.equal(m.visual.attack_facing,m.visual.facing);assert(Math.abs(m.visual.attack_remaining-.35)<.001);assert.equal(a.state().player.hp,hp);
wait(.4);assert.equal(mob().visual.attack_remaining,0);assert.equal(mob().visual.attack_seq,old+1);
wait(.85);m=mob();assert.equal(m.visual.attack_seq,old+2);assert(m.visual.attack_hit&&m.visual.attack_remaining>0);assert(a.state().player.hp<hp);
const first=m.visual.hurt_seq,priorHp=m.hp;
cmd({type:"skill",slot:"q",x:m.x,y:m.y});
m=mob();assert(m.hp>0&&m.hp<priorHp);assert.equal(m.visual.hurt_seq,first+1);assert.equal(m.visual.hurt_facing,m.visual.facing);assert(Math.abs(m.visual.hurt_remaining-.22)<.001);
cmd({type:"skill",slot:"q",x:m.x,y:m.y},false);assert.equal(mob().visual.hurt_seq,first+1);
const save=a.save();compareSave(save,b.save());assert(!JSON.stringify(save).includes('"visual"'));
a=await open(updated,JSON.stringify(save));b=await open(baseline,JSON.stringify(layoutChanged||appearanceMobility||northwestExpanded||diagonalExpanded||capacityExpanded||professionExpanded||skillExpanded||equipmentExpanded?b.save():save));parity();assert.deepEqual(mob().visual,neutral);
const beforeCult=a.state().player.cultivation;
for(let i=0;i<6&&mob().hp>0;i++){
 wait(1.45);m=mob();cmd({type:"skill",slot:"q",x:m.x,y:m.y});
}
m=mob();assert.equal(m.hp,0);assert.equal(m.visual.hurt_remaining,0);assert.equal(m.visual.attack_remaining,0);assert(a.state().corpses.some(c=>c.mob_id===id));assert.equal(a.state().player.cultivation,beforeCult);
walk(160,416);walk(955,281,true);
const readInactive=()=>a.state().exterior.visible_zones.find(z=>z.mobs.some(m=>m.id===id)).mobs.find(m=>m.id===id);
const inactive=readInactive();assert(inactive.visual.generation>=1);assert.deepEqual(inactive.visual,{...neutral,generation:inactive.visual.generation});
wait(10);const inactiveLater=readInactive();assert.equal(inactiveLater.hp,inactiveLater.max_hp);assert(inactiveLater.visual.generation>=inactive.visual.generation);assert.deepEqual(inactiveLater.visual,{...neutral,generation:inactiveLater.visual.generation});
const stableGeneration=inactiveLater.visual.generation;wait(.2);assert.equal(readInactive().visual.generation,stableGeneration,"inactive ticks do not increment generation");
console.log("PASS actual movement, evaded and hit attempt sequences, nonlethal hurt, denied cast, save/reload reset, corpse authority and inactive reset; baseline gameplay parity checks:",checks);
