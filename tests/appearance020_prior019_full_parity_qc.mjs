// Real actual old/new Rust WASM parity and authoritative visual event lifecycle.
// No modified save/player positions; all movement/attacks through real commands.
import fs from "node:fs";import assert from "node:assert/strict";
const updated=process.argv[2],baseline=process.argv[3];assert(updated&&baseline,"Usage: node tests/mob_visual_wasm_e2e.mjs NEW.wasm OLD.wasm");
async function open(path,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=""){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:d=>e.web_tick(d)};
}
// Exact official0.19 -> same-layout0.20. Remove only the new intentional
// appearance and multi-gesture view keys, preserve every other actual field
// including the previous boar visual state itself.
function stripState(s){
 if(!s)return s;const o=structuredClone(s);
 delete o.appearance_catalog;delete o.appearance_reason;delete o.player?.appearance;
 for(const k of ["pending_tap","pending_seconds","double_window_seconds","tap_max_seconds","blink_distance_px","blink_stamina_cost","blink_cooldown_seconds"])delete o.dodge_charge?.[k];
 return o;
}
function stripSave(s){const o=structuredClone(s);delete o.player.appearance;return o;}
const compare=(a,b)=>assert.deepEqual(stripState(a),b);
const compareSave=(a,b)=>assert.deepEqual(stripSave(a),b);
let a=await open(updated),b=await open(baseline),checks=0;
function parity(){const s=a.state();assert.equal(s.player.appearance.preset_id,"male_adult_van_du");assert(!s.dodge_charge.pending_tap);compare(s,b.state());checks++;}
function cmd(c,ok=true){const r=a.cmd(c),q=b.cmd(c);assert.equal(r.ok,ok,r.error);assert.equal(r.ok,q.ok);assert.equal(r.error,q.error);compare(r.state,q.state);checks++;return r.state;}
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
a=await open(updated,JSON.stringify(save));b=await open(baseline,JSON.stringify(b.save()));parity();assert.deepEqual(mob().visual,neutral);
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
