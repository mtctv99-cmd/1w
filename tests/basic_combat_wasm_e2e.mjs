import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Actual native-compiled-domain WASM exports, real zone data and commands.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {SwordStrikeClock} from '../web/player-strike-animation.js';
const file=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
async function open(wasm,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{});
 const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;
  try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}
  finally{if(b.length)e.web_release(p,b.length)}}
 if(!save&&wasm===file)save=await legacySkillSave();
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:d=>e.web_tick(d)};
}
function cmd(g,c){const r=g.cmd(c);assert(r.ok,r.error);return r.state}
function wait(g,s){while(s>0.0001){const dt=Math.min(.10,s);g.tick(dt);s-=dt}}
function walk(g,x,y){
 for(let i=0;i<1500;i++){
  const p=g.state().exterior.player_global,dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.2){cmd(g,{type:'input',dx:0,dy:0});return}
  cmd(g,{type:'input',dx,dy});g.tick(Math.min(.1,d/92));
 }
 assert.fail('real walk blocked '+x+','+y);
}
function action(s,kind,lifetime,range,facing){
 const fx=s.effects.find(f=>f.kind===kind);assert(fx);
 assert(Math.abs(fx.ttl-lifetime)<.001);
 assert(Math.abs(Math.hypot(fx.tx-fx.x,fx.ty-fx.y)-range)<.1);
 const clock=new SwordStrikeClock();
 for(const [t,index] of [[0,0],[.25,1],[.6,2],[.85,3]]) {
  const p=clock.sample(s.effects,1000+t*lifetime*1000);
  assert.equal(p.kind,kind);assert.equal(p.id,fx.id);assert.equal(p.frame,index);assert.equal(p.facing,facing);
 }
 assert.equal(clock.sample(s.effects,1000+lifetime*1000+1),null);
 return fx;
}
let g=await open(file),s=g.state();
assert.equal(s.player.equipped_weapon,'sword');
const armedDummy=s.mobs.find(m=>m.id==='dummy');
walk(g,armedDummy.x-22,armedDummy.y);
const armedBefore=g.state().player;
s=cmd(g,{type:'kick',x:armedDummy.x,y:armedDummy.y});
assert.equal(s.player.equipped_weapon,'sword');
assert.equal(s.player.stamina,armedBefore.stamina-9);
assert.equal(s.player.qi,armedBefore.qi);
assert.equal(s.mobs.find(m=>m.id==='dummy').hp,armedDummy.hp-12);
assert.equal(s.player.skill_mastery.kick,2);
assert.deepEqual(s.player.weapon_xp,armedBefore.weapon_xp);
assert.equal(s.player.sword_xp,armedBefore.sword_xp);
action(s,'kick',.30,36,'right');
assert(!g.cmd({type:'kick',x:armedDummy.x,y:armedDummy.y}).ok);
cmd(g,{type:'equip_weapon',weapon:'unarmed'});
assert(!g.cmd({type:'kick',x:armedDummy.x,y:armedDummy.y}).ok,'unequip does not bypass shared kick cooldown');
wait(g,.57);
s=cmd(g,{type:'kick',x:armedDummy.x,y:armedDummy.y});
assert.equal(s.player.skill_mastery.kick,4);
assert.equal(s.mobs.find(m=>m.id==='dummy').hp,armedDummy.hp-24);
assert.deepEqual(s.player.weapon_xp,armedBefore.weapon_xp);
assert.equal(s.player.cultivation,armedBefore.cultivation);
console.log('PASS universal kick armed/unarmed uses one independent technique/cooldown and no weapon XP.');
g=await open(file);s=g.state();
const before=s.player;
s=cmd(g,{type:'equip_weapon',weapon:'unarmed'});
assert.equal(s.player.equipped_weapon,'unarmed');
assert.deepEqual(s.player.weapons,before.weapons);
assert(!g.cmd({type:'skill',slot:'q',x:s.player.x+40,y:s.player.y}).ok);
s=cmd(g,{type:'strike',x:s.player.x+20,y:s.player.y});
assert.equal(s.player.stamina,96);assert.equal(s.player.qi,100);assert(!s.player.skill_mastery.punch);
action(s,'punch',.22,26,'right');
assert(!g.cmd({type:'strike',x:s.player.x+20,y:s.player.y}).ok);
assert(!g.cmd({type:'kick',x:s.player.x+20,y:s.player.y}).ok);
assert.equal(g.state().player.stamina,96);
wait(g,.31);
const dummy=g.state().mobs.find(m=>m.id==='dummy');
walk(g,dummy.x-22,dummy.y);
s=g.state();const ps=s.player.stamina;
s=cmd(g,{type:'strike',x:dummy.x,y:dummy.y});
assert.equal(s.player.stamina,ps-4);
assert.equal(s.mobs.find(m=>m.id==='dummy').hp,dummy.hp-8);
assert.equal(s.player.skill_mastery.punch,2);
action(s,'punch',.22,26,'right');
wait(g,.31);
s=g.state();const ks=s.player.stamina;
s=cmd(g,{type:'kick',x:dummy.x,y:dummy.y});
assert.equal(s.player.stamina,ks-9);
assert.equal(s.mobs.find(m=>m.id==='dummy').hp,dummy.hp-20);
assert.equal(s.player.skill_mastery.kick,2);assert.equal(s.player.sword_xp,before.sword_xp);
assert.equal(s.player.cultivation,before.cultivation);
action(s,'kick',.30,36,'right');
wait(g,.31);
assert(!g.cmd({type:'kick',x:dummy.x,y:dummy.y}).ok,'kick own cooldown still active');
let restored=await open(file,JSON.stringify(g.save()));
s=restored.state();
assert.equal(s.player.equipped_weapon,'unarmed');
assert.equal(s.player.skill_mastery.punch,2);assert.equal(s.player.skill_mastery.kick,2);
assert(s.cooldowns.kick>0);assert(!s.player.weapons.unarmed);
assert(!restored.cmd({type:'kick',x:dummy.x,y:dummy.y}).ok);
wait(restored,.3);
s=cmd(restored,{type:'equip_weapon',weapon:'sword'});
assert.equal(s.player.equipped_weapon,'sword');
s=cmd(restored,{type:'strike',x:dummy.x,y:dummy.y});
assert.equal(s.mobs.find(m=>m.id==='dummy').hp,dummy.hp-35);
assert.equal(s.player.sword_xp,2);
action(s,'strike',.22,48,'right');
console.log('PASS actual WASM unarmed equip, miss, punch/kick distinct effect/mastery/stamina/range and damage, cooldown rejection, persistence, sword unchanged; all four cels fit actual lifetime.');

g=await open(file);
walk(g,519,281);walk(g,1018,281);
const start=g.state().exterior.player_global;
s=cmd(g,{type:'dodge',dx:1,dy:0});
assert.equal(s.world_id,'thanh_khe_ngoai_vuc');
assert(Math.abs(s.exterior.player_global[0]-start[0]-60)<.2);
assert.equal(s.player.stamina,80);
const fx=action(s,'dodge',.35,60,'right');
assert(Math.abs(fx.x+s.exterior.origin_px[0]-start[0])<.1);
assert(!g.cmd({type:'dodge',dx:1,dy:0}).ok);
assert.equal(g.state().player.stamina,80);
wait(g,1);
walk(g,955,281);walk(g,1010,320);
const blocked=g.state().exterior.player_global;
s=cmd(g,{type:'dodge',dx:1,dy:0});
assert.equal(s.world_id,'thanh_khe_thon');
assert(s.exterior.player_global[0]-blocked[0]<60);
assert(s.exterior.player_global[0]<=1019.1);
console.log('PASS actual WASM Space dash distance/consumption, correct continuous seam event coordinates, real off-road collision, cooldown.');
// Deplete stamina by actual successful dashes, no forged save/character state.
g=await open(file);
let tired=false, exhaustedUnarmed=false;
for(let i=0;i<20;i++){
 const previous=g.state();
 if(previous.player.stamina<20){
  const denied=g.cmd({type:'dodge',dx:1,dy:0});
  assert(!denied.ok);assert.equal(denied.state.player.stamina,previous.player.stamina);
  assert.deepEqual(denied.state.exterior.player_global,previous.exterior.player_global);
  tired=true;break;
 }
 s=cmd(g,{type:'dodge',dx:i%2===0?1:-1,dy:0});
 if(s.player.stamina<4){
  cmd(g,{type:'equip_weapon',weapon:'unarmed'});
  const p=g.state().player;
  assert(!g.cmd({type:'strike',x:p.x+26,y:p.y}).ok);
  assert(!g.cmd({type:'kick',x:p.x+36,y:p.y}).ok);
  assert.equal(g.state().player.stamina,p.stamina);
  assert(!g.state().effects.some(f=>f.kind==='punch'||f.kind==='kick'));
  exhaustedUnarmed=true;
 }
 wait(g,.81);
}
assert(tired,'actual repeated dash exhausts stamina and denies further dash');
assert(exhaustedUnarmed,'actual exhaustion must also exercise blocked punch and kick');
console.log('PASS real repeated dash stamina depletion, no movement/cost for exhausted dodge and no fake action for insufficient punch/kick.');


if(process.argv[3]){
 const old=await open(process.argv[3]);
 const oldData=old.save();
 const oldPlayer=old.state().player;
 const fresh=await open(file,JSON.stringify(oldData));
 assert.equal(fresh.state().player.equipped_weapon,oldPlayer.equipped_weapon);
 assert.deepEqual(fresh.state().player.weapons,oldPlayer.weapons);
 assert.equal(fresh.state().player.cultivation,oldPlayer.cultivation);
 console.log('PASS old actual engine save migrates without changing equipment/tuvi.');
}
