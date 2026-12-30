import {legacySkillSave,awaitElder} from './legacy_skill_fixture.mjs';
// Actual compiled Rust engines, real movement, cultivation, actions and save.
// No mock APIs, no injected player position or inventory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const current=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const previous=process.argv[3];
async function engine(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports;
 const read=n=>JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=new TextEncoder().encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 if(!save&&file===current)save=await legacySkillSave();
 call(e.web_init,save);
 return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error??JSON.stringify(c));return r.state}};
}
const wait=(g,s)=>{for(let i=0;i<Math.ceil(s*10);i++)g.tick(.1)};
function walk(g,tx,ty){
 for(let i=0;i<1600;i++){const s=g.state(),p=s.player,dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);
  if(d<.3){g.cmd({type:'input',dx:0,dy:0});return}
  g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/(92+p.realm*7)));
 }
 assert.fail('actual walking blocked '+tx+','+ty);
}
function walkGlobal(g,tx,ty){for(let i=0;i<1800;i++){const s=g.state();assert(s.exterior);const [x,y]=s.exterior.player_global,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);if(d<.3){g.cmd({type:'input',dx:0,dy:0});return}assert(s.player.alive);g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)))}assert.fail('blocked global route')}
function breakthrough(g){
 g.cmd({type:'meditate',active:true});
 for(let i=0;i<1000&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);
 g.cmd({type:'breakthrough'});
}
function allocate(g,attribute,amount,ok=true){
 const p=g.state().progression;
 const cmd={type:'allocate_potential',attribute,amount,expected_unspent:p.unspent_points,expected_allocated:p.attributes[attribute]??0};
 g.cmd(cmd,ok);return cmd;
}
const row=(g,id)=>g.state().techniques.find(r=>r.id===id);
if(previous){
 const old=await engine(previous);assert(!old.state().progression,'prior engine must predate potential');
 breakthrough(old);walk(old,519,281);walk(old,775,281);walk(old,775,360);
 old.cmd({type:'skill',slot:'q',x:796,y:360});old.cmd({type:'learn_skill',skill:'r'});old.cmd({type:'skill',slot:'r',x:796,y:360});
 const pre=old.save();let migrated=await engine(current,JSON.stringify(pre));
 for(const f of ['realm','cultivation','weapon_xp','skill_mastery','inventory','spirit_stones'])assert.deepEqual(migrated.state().player[f],pre.player[f],f);
 assert.deepEqual([...migrated.state().player.learned_skills].sort(),[...new Set([...pre.player.learned_skills,"kick"])].sort());
 assert.equal(migrated.state().progression.unspent_points,5);
 assert.equal(row(migrated,'skill:r').mastery_xp,pre.player.skill_mastery.r);
 assert.equal(row(migrated,'weapon:sword:q').mastery_xp,0,'ambiguous q history not invented');
 allocate(migrated,'constitution',2);
 const saved=migrated.save();migrated=await engine(current,JSON.stringify(saved));assert.equal(migrated.state().progression.unspent_points,3);assert.equal(row(migrated,'skill:r').mastery_xp,pre.player.skill_mastery.r);
 console.log('PASS actual previous-engine save migration: realm/inventory/old XP/learned skills preserved, universal migration once, no duplicate potential');
}
let g=await engine(current);assert.equal(g.state().progression.unspent_points,0);
allocate(g,'strength',1,false);
breakthrough(g);assert.equal(g.state().progression.total_earned,5);
const intent=allocate(g,'constitution',2);assert.equal(g.state().progression.derived.max_hp,110);assert.equal(g.state().player.hp,100);g.cmd(intent,false);
allocate(g,'strength',2);allocate(g,'spirit',1);assert.equal(g.state().progression.unspent_points,0);
allocate(g,'strength',1,false);allocate(g,'insight',0,false);allocate(g,'insight',-1,false);allocate(g,'unknown',1,false);
const q0=g.state().player.qi;wait(g,3);assert(g.state().player.qi>q0);assert.equal(g.state().player.qi,105);
breakthrough(g);assert.equal(g.state().progression.total_earned,10);assert.equal(g.state().player.hp,110);assert.equal(g.state().player.qi,105);
allocate(g,'agility',3);allocate(g,'insight',2);wait(g,3);
assert.equal(g.state().progression.derived.max_stamina,115);assert.equal(g.state().player.stamina,115);assert.equal(g.state().progression.derived.mastery_bonus,1);
assert.equal(g.state().progression.unspent_points,0);
const p=g.state().progression;g=await engine(current,JSON.stringify(g.save()));assert.deepEqual(g.state().progression,p);
walk(g,519,281);walk(g,775,281);walk(g,775,360);
const hp=g.state().mobs.find(m=>m.id==='dummy').hp,qi=g.state().player.qi,tu=g.state().player.cultivation;
g.cmd({type:'strike',x:796,y:360});
assert.equal(g.state().mobs.find(m=>m.id==='dummy').hp,hp-25);
assert.equal(g.state().player.qi,qi-4);
assert.equal(g.state().player.cultivation,tu);
assert.equal(row(g,'weapon:sword:strike').mastery_xp,3);
assert.equal(row(g,'weapon:sword:q').mastery_xp,0);
assert.equal(g.state().player.weapon_xp.sword,2);
g.cmd({type:'skill',slot:'q',x:796,y:360});assert.equal(row(g,'weapon:sword:q').mastery_xp,4);assert.equal(row(g,'weapon:sword:strike').mastery_xp,3);
assert.equal(row(g,'weapon:blade:q').mastery_xp,0);
assert.equal(g.state().player.cultivation,tu);assert.equal(g.state().progression.unspent_points,0);
wait(g,1);g.cmd({type:'strike',x:700,y:360});assert.equal(row(g,'weapon:sword:strike').mastery_xp,3,'miss never awards mastery');
// Craft and equip a different weapon through actual profession/resource actions.
// The same Q slot must not carry sword technique mastery into blade technique.
const swordQ=row(g,'weapon:sword:q').mastery_xp;
walk(g,775,281);walk(g,936,280);walk(g,936,216);walk(g,959,180);g.cmd({type:'interact'});wait(g,19);g.cmd({type:'interact'});
walk(g,936,216);walk(g,936,280);walk(g,900,267);walk(g,908,247);walk(g,908,200);g.cmd({type:"learn_profession",...{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"}});g.cmd({type:'craft',recipe:'blade'});g.cmd({type:'equip_weapon',weapon:'blade'});
walk(g,908,247);walk(g,900,267);walk(g,900,281);walk(g,775,281);walk(g,775,360);g.cmd({type:'skill',slot:'q',x:796,y:360});
assert.equal(row(g,'weapon:sword:q').mastery_xp,swordQ);
assert.equal(row(g,'weapon:blade:q').mastery_xp,4);
// Learn a universal skill via actual spirit stones, not points or class.
walk(g,775,281);walk(g,519,281);walk(g,519,440);walk(g,537,450);awaitElder(g);const stones=g.state().player.spirit_stones;g.cmd({type:'learn_skill',skill:'r',source_id:'town_han_du'});assert.equal(g.state().player.spirit_stones,stones-2);g.cmd({type:'learn_skill',skill:'r',source_id:'town_han_du'},false);assert.equal(row(g,'skill:r').learned,true);
const all=g.state().techniques;g=await engine(current,JSON.stringify(g.save()));assert.deepEqual(g.state().techniques,all);
// Real boar kill: combat loot/XP must never grant potential or tu vi.
walk(g,519,440);walk(g,519,281);walk(g,775,281);walk(g,990,281);walkGlobal(g,1024+650,281);assert.equal(g.state().world_id,'thanh_khe_ngoai_vuc');
const beforeKill=g.state().player.cultivation,beforePoints=g.state().progression.unspent_points,beforeBlade=row(g,'weapon:blade:q').mastery_xp;
for(let i=0;i<5;i++){
 let mob=g.state().mobs.find(m=>m.id==='field_boar_river');
 if(mob.hp<=0)break;
 if(Math.hypot(g.state().player.x-mob.x,g.state().player.y-mob.y)>95){walk(g,mob.x-65,mob.y)}
 g.cmd({type:'skill',slot:'q',x:mob.x,y:mob.y});if(g.state().mobs.find(m=>m.id==='field_boar_river').hp<=0)break;wait(g,1.5);
}
assert.equal(g.state().mobs.find(m=>m.id==='field_boar_river').hp,0);
assert.equal(g.state().player.cultivation,beforeKill);assert.equal(g.state().progression.unspent_points,beforePoints);
assert(row(g,'weapon:blade:q').mastery_xp>beforeBlade);
// A real death/respawn is not another breakthrough or grant event.
const earnedBeforeDeath=g.state().progression,realmBeforeDeath=g.state().player.realm,xpBeforeDeath=row(g,'weapon:blade:q').mastery_xp;
wait(g,10);const respawnedMob=g.state().mobs.find(m=>m.id==='field_boar_river');
walk(g,respawnedMob.x-15,respawnedMob.y);
for(let i=0;i<500&&g.state().player.alive;i++)g.tick(.1);
assert(!g.state().player.alive,'real boar attack must cause death');
assert.deepEqual(g.state().progression,earnedBeforeDeath);
g.cmd({type:'allocate_potential',attribute:'insight',amount:1,expected_unspent:0,expected_allocated:2},false);
g.cmd({type:'breakthrough'},false);g.cmd({type:'respawn'});g.cmd({type:'respawn'},false);
assert.equal(g.state().player.realm,realmBeforeDeath);assert.deepEqual(g.state().progression,earnedBeforeDeath);
assert.equal(row(g,'weapon:blade:q').mastery_xp,xpBeforeDeath);
console.log('PASS actual WASM potential CAS/invalid inputs/caps/save, dynamic HP/Qi/stamina, real damage/Qi cost, independent sword and crafted blade Q mastery, missed hit no XP, learn cost, real boar kill awards no tu vi/points, death/respawn no duplicate grants');
