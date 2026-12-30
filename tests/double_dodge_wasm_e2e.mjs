// Real WASM state/commands and actual authored paths, no injected save fields.
// The imported contact helper exercises the exact product input ownership.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {DashGesture} from '../web/dash-gesture.js';
const file=process.argv[2],prior=process.argv[3];assert(file);
const enc=new TextEncoder(),dec=new TextDecoder();
async function open(path=file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:(type,args={},ok=true)=>{const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error??type);return r.state},tick:dt=>e.web_tick(dt)};
}
const right={dx:1,dy:0}, left={dx:-1,dy:0}, near=(a,b,t=.2)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
const global=g=>g.state().exterior.player_global;
function wait(g,t){while(t>1e-5){const d=Math.min(.05,t);g.tick(d);t-=d}}
function walk(g,x,y,local=false){for(let i=0;i<2500;i++){
 const s=g.state(),p=local?[s.player.x,s.player.y]:global(g),dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
 if(d<.2){g.cmd('input',{dx:0,dy:0});return}
 g.cmd('input',{dx,dy});g.tick(Math.min(.075,d/s.traversal.speed_px_per_second))
}assert.fail('actual blocked route '+x+','+y)}
function tap(g,d=right,ok=true){g.cmd('dodge_gesture_begin',d);return g.cmd('dodge_gesture_release',d,ok)}
let g=await open();walk(g,519,281);
let x=global(g)[0];let s=tap(g);
assert(s.dodge_charge.pending_tap&&!s.dodge_charge.charging);assert.equal(s.player.stamina,100);assert.equal(global(g)[0],x);assert(!s.cooldowns.dodge);assert(!s.effects.some(e=>e.kind==='dodge'||e.kind==='blink'));
wait(g,.15);assert.equal(global(g)[0],x);g.tick(.03);s=g.state();near(global(g)[0]-x,60);near(s.player.stamina,80,.001);near(s.cooldowns.dodge,.8,.001);assert.equal(s.effects.filter(e=>e.kind==='dodge').length,1);assert(!s.dodge_charge.pending_tap);
console.log('PASS actual single classification: 0.15s no movement/cost, at 0.18s one 60px normal dash,20 stamina,.8 cooldown');

g=await open();walk(g,519,281);const contact=new DashGesture();const joy=11,a={kind:'pointer',id:22},b={kind:'pointer',id:23},sp=g.state().exterior.space_id;
assert.equal(contact.start({kind:'pointer',id:joy},sp,right,joy),null);
let c=contact.start(a,sp,right,joy);assert(c);g.cmd('dodge_gesture_begin',right);
assert.equal(contact.release({kind:'pointer',id:joy},sp),null);
assert.equal(contact.release(a,sp),c);assert(contact.detachReleased(c),'physical release detaches before ack');
s=g.cmd('dodge_gesture_release',right);assert(s.dodge_charge.pending_tap);
g.cmd('input',right);wait(g,.06);x=global(g)[0];
c=contact.start(b,sp,right,joy);assert(c);g.cmd('dodge_gesture_begin',right);assert(contact.accept(c));wait(g,.05);
assert.equal(contact.release(b,sp),c);assert(contact.detachReleased(c));
const before=global(g)[0],st=g.state().player.stamina;s=g.cmd('dodge_gesture_release',right);
near(global(g)[0]-before,100);near(s.player.stamina,st-28,.001);near(s.cooldowns.dodge,1.1,.001);
assert.equal(s.effects.filter(e=>e.kind==='blink').length,1);assert.equal(s.effects.filter(e=>e.kind==='dodge').length,0);
assert(!s.dodge_charge.pending_tap);assert.equal(s.player.cultivation,0);
g.cmd('dodge_gesture_release',right,false);assert.equal(g.state().player.stamina,s.player.stamina);
const landed=global(g)[0];g.tick(.05);assert(global(g)[0]>landed,'joystick movement still live after blink');
g.cmd('input',{dx:0,dy:0});const saved=g.save(),restored=await open(file,JSON.stringify(saved));assert(!restored.state().dodge_charge.pending_tap&&restored.state().cooldowns.dodge>0);assert(!restored.state().effects.some(e=>e.kind==='blink'));
console.log('PASS actual quick two contacts one blink100,28 stamina,1.1 cooldown, one event, no ordinary dash/duplicate, independent joystick and real save');

g=await open();walk(g,519,281);x=global(g)[0];
tap(g);wait(g,.07);g.cmd('dodge_gesture_begin',right);wait(g,.8);
assert(!g.state().dodge_charge.pending_tap);assert.equal(global(g)[0],x);assert.equal(g.state().player.stamina,100);
s=g.cmd('dodge_gesture_release',right);near(global(g)[0]-x,132);near(s.player.stamina,64,.001);near(s.cooldowns.dodge,1.3,.001);assert(!s.effects.some(e=>e.kind==='blink'));
g=await open();walk(g,519,281);x=global(g)[0];tap(g);g.cmd('dodge_cancel');wait(g,.3);assert.equal(global(g)[0],x);assert.equal(g.state().player.stamina,100);
tap(g);wait(g,.06);g.cmd('dodge_gesture_begin',right);g.cmd('dodge_cancel');wait(g,.4);assert.equal(global(g)[0],x);assert(!g.state().dodge_charge.pending_tap);assert(!g.state().cooldowns.dodge);
tap(g);let reload=await open(file,JSON.stringify(g.save()));wait(reload,.3);assert.equal(global(reload)[0],x);assert.equal(reload.state().player.stamina,100);
console.log('PASS held second contact suppresses queued single; charged132 immediate on release; cancel/scene-safe pending transient, no delayed spend after reload');

g=await open();walk(g,519,281);walk(g,1018,281);x=global(g)[0];tap(g);wait(g,.05);s=tap(g);assert.equal(s.world_id,'thanh_khe_ngoai_vuc');near(global(g)[0]-x,100);
let fx=s.effects.find(e=>e.kind==='blink');near(fx.x+s.exterior.origin_px[0],x);near(fx.tx+s.exterior.origin_px[0],global(g)[0]);
wait(g,1.4);walk(g,160,416,true);walk(g,420,416,true);walk(g,420,480,true);
x=g.state().player.x;tap(g);wait(g,.05);s=tap(g);assert(s.player.x>x+8&&s.player.x<=443.01);
wait(g,1.5);x=g.state().player.x;tap(g);wait(g,.05);let energy=g.state().player.stamina;tap(g,right,false);assert.equal(g.state().player.x,x);assert.equal(g.state().player.stamina,energy);assert(!g.state().cooldowns.dodge);
while(g.state().player.stamina>27){g.cmd('dodge',right);wait(g,.81)}
assert(g.state().player.stamina>=20&&g.state().player.stamina<28);
tap(g,left);wait(g,.02);energy=g.state().player.stamina;assert(energy<28);tap(g,left,false);assert.equal(g.state().player.x,x);assert.equal(g.state().player.stamina,energy);assert(!g.state().cooldowns.dodge);
console.log('PASS actual legal exterior seam blink global event, actual river swept obstruction/no safe landing no spend, real depleted stamina rejects blink');

if(prior){const old=await open(prior);const save=old.save();g=await open(file,JSON.stringify(save));assert.deepEqual(g.state().player.inventory,save.player.inventory);assert.equal(g.state().player.x,save.player.x);assert(!g.state().dodge_charge.pending_tap);assert.equal(g.state().dodge_charge.blink_distance_px,100);console.log('PASS actual prior save unchanged, no stored pending gesture');}

// Same real input and event semantics for each available selected identity;
// a failed cosmetic change cannot cancel a pending gesture or change its art.
g=await open();walk(g,519,281);
const current=()=>g.state().player.appearance.preset_id;
const choose=(preset_id,ok=true)=>g.cmd('set_appearance',{preset_id,expected_preset_id:current()},ok);
for(const {id:preset_id} of g.state().appearance_catalog.filter(p=>p.id!=='male_adult_van_du')){
  choose(preset_id);assert.equal(current(),preset_id);
  x=global(g)[0];tap(g);assert(g.state().appearance_reason);
  choose('male_adult_van_du',false);assert(g.state().dodge_charge.pending_tap);
  wait(g,.05);const energy=g.state().player.stamina;s=tap(g);
  near(global(g)[0]-x,100);near(s.player.stamina,energy-28,.001);
  assert.equal(s.player.appearance.preset_id,preset_id);
  assert.equal(s.effects.filter(e=>e.kind==='blink').length,1);
  choose('male_adult_van_du',false);
  assert.equal(current(),preset_id);
  const saved=g.save();const re=await open(file,JSON.stringify(saved));
  assert.equal(re.state().player.appearance.preset_id,preset_id);
  assert(!re.state().effects.some(e=>e.kind==='blink'));
  assert(re.state().cooldowns.dodge>0);
  wait(g,1.4);walk(g,519,281);
  x=global(g)[0];tap(g);wait(g,.18);near(global(g)[0]-x,60);
  wait(g,1.5);walk(g,519,281);
  x=global(g)[0];g.cmd('dodge_gesture_begin',right);wait(g,.8);s=g.cmd('dodge_gesture_release',right);near(global(g)[0]-x,132);
  assert.equal(current(),preset_id);
  wait(g,1.6);walk(g,519,281);
}
console.log('PASS all selected variant identities actual single/hold/double; cosmetic gate protects pending and live blink, save preserves selected identity and recovery');
