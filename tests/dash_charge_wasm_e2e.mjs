// Real Rust WASM, actual authored geometry and actual contact-ownership helper.
// Pointer identities here exercise the same state machine; actual physical
// two-finger delivery is a separate real-browser acceptance.
import assert from 'node:assert/strict';import fs from 'node:fs';
import {DashGesture} from '../web/dash-gesture.js';
const file=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm',prior=process.argv[3];
async function open(p=file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(p),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),ptr=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,ptr,b.length).set(b);return read(fn(ptr,b.length))}finally{if(b.length)e.web_release(ptr,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:dt=>e.web_tick(dt)};
}
function cmd(g,type,args={},ok=true){const r=g.cmd({type,...args});assert.equal(r.ok,ok,r.error??type);return r.state}
function wait(g,t){while(t>1e-5){const d=Math.min(.1,t);g.tick(d);t-=d}}
function walk(g,x,y,global=true){
 for(let i=0;i<1500;i++){
  const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.2){cmd(g,'input',{dx:0,dy:0});return}
  cmd(g,'input',{dx,dy});g.tick(Math.min(.1,d/s.traversal.speed_px_per_second));
 }
 assert.fail('actual walk blocked '+x+','+y);
}
const near=(a,b,t=.2)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
const ex=g=>g.state().exterior.player_global;
const space=g=>g.state().exterior.space_id;
const right={dx:1,dy:0};
let g=await open();walk(g,519,281);
const contacts=new DashGesture(),joyPointer=11,dashPointer={kind:'pointer',id:22};
assert.equal(contacts.start({kind:'pointer',id:joyPointer},space(g),right,joyPointer),null,'joystick contact cannot own Lướt');
let contact=contacts.start(dashPointer,space(g),right,joyPointer);assert(contact);
let s=cmd(g,'dodge_begin',right);assert(s.dodge_charge.charging);
assert(contacts.accept(contact));
assert.equal(contacts.release({kind:'pointer',id:joyPointer},space(g)),null,'unrelated release must not discharge dash');
// Simulate joystick input packets continuing while second independent contact
// is held; real Rust position, stamina and charge clock all observed.
const start=ex(g)[0],initialStamina=g.state().player.stamina;
for(let i=0;i<8;i++){cmd(g,'input',right);g.tick(.1);}
s=g.state();assert(ex(g)[0]>start+60);assert.equal(s.dodge_charge.fraction,1);
assert.equal(s.dodge_charge.distance_px,132);
assert.equal(s.player.stamina,initialStamina);
assert(!s.effects.some(e=>e.kind==='dodge'),'no effect or stamina before release');
assert.equal(contacts.release(dashPointer,space(g)),contact);
assert(contacts.finish(contact));
const x=ex(g)[0],energy=s.player.stamina;
s=cmd(g,'dodge_release',right);
near(ex(g)[0]-x,132);near(s.player.stamina,energy-36,.001);near(s.cooldowns.dodge,1.3,.001);
assert.equal(s.dodge_charge.charging,false);
assert(s.effects.some(e=>e.kind==='dodge'));
cmd(g,'dodge_release',right,false);assert.equal(g.state().player.stamina,s.player.stamina);
const post=ex(g)[0];g.tick(.05);assert(ex(g)[0]>post,'joystick movement remains live after release');
cmd(g,'input',{dx:0,dy:0});
let saved=g.save(),restored=await open(file,JSON.stringify(saved));
assert(!restored.state().dodge_charge.charging);assert(restored.state().cooldowns.dodge>1);
console.log('PASS actual second pointer state machine + Rust joystick stream: max132, release once, 36 stamina, 1.3 cooldown, continued movement.');

g=await open();walk(g,519,281);
const keyboard={kind:'keyboard'};
contact=contacts.start(keyboard,space(g),right,null);assert(contact);
s=cmd(g,'dodge_begin',{...right,held_seconds:999,distance_px:999});assert(contacts.accept(contact));
assert.equal(contacts.release(keyboard,space(g)),contact);assert(contacts.finish(contact));
const tapStart=ex(g)[0];s=cmd(g,'dodge_release',{...right,duration:1000});
near(ex(g)[0]-tapStart,60);near(s.player.stamina,80,.001);near(s.cooldowns.dodge,.8,.001);
assert(!s.dodge_charge.charging);
wait(g,1.4);walk(g,519,281);
contact=contacts.start(dashPointer,space(g),right,joyPointer);assert(contact);
cmd(g,'dodge_begin',right);contacts.accept(contact);wait(g,.3);
const p=ex(g),st=g.state().player.stamina;
assert.equal(contacts.cancel(dashPointer),contact);
cmd(g,'dodge_cancel');
assert.equal(contacts.release(dashPointer,space(g)),null);
assert.deepEqual(ex(g),p);assert.equal(g.state().player.stamina,st);
cmd(g,'dodge_release',right,false);
cmd(g,'dodge_begin',right);wait(g,.4);
restored=await open(file,JSON.stringify(g.save()));
assert.equal(restored.state().dodge_charge.charging,false);
cmd(restored,'dodge_release',right,false);
cmd(g,'dodge_cancel');
cmd(g,'dodge_begin',right);wait(g,4.2);assert(!g.state().dodge_charge.charging);
cmd(g,'dodge_release',right,false);
console.log('PASS actual keyboard tap60, no forged duration/distance; cancel/no cost, expiry and old-save transient.');

g=await open();walk(g,519,281);
let limited=false;
for(let i=0;i<16;i++){
 s=g.state();
 if(s.player.stamina>=20&&s.player.stamina<24){
  cmd(g,'dodge_begin',right);wait(g,.8);s=g.state();assert(s.dodge_charge.fraction<1);
  const distance=s.dodge_charge.distance_px,cost=s.dodge_charge.stamina_cost,before=ex(g)[0],energy=s.player.stamina;
  s=cmd(g,'dodge_release',right);near(ex(g)[0]-before,distance);near(s.player.stamina,energy-cost,.002);
  assert(s.player.stamina>=0);assert(distance>60&&distance<132);limited=true;break;
 }
 cmd(g,'dodge',{dx:i%2===0?1:-1,dy:0});wait(g,.81);
}
assert(limited,'actual repeat movement depleted stamina to affordable charge cap');
console.log('PASS real stamina depletion clamps charge to affordable actual distance/cost.');

g=await open();walk(g,519,281);walk(g,1004,281);
const oldOwner=g.state().world_id,scene=space(g);
contact=contacts.start(dashPointer,scene,right,joyPointer);assert(contact);
cmd(g,'dodge_begin',right);contacts.accept(contact);
for(let i=0;i<4;i++){cmd(g,'input',right);g.tick(.1)}
assert.notEqual(g.state().world_id,oldOwner);assert.equal(space(g),scene);
assert(g.state().dodge_charge.charging,'same outdoor owner seam must retain charge');
assert.equal(contacts.release(dashPointer,space(g)),contact);assert(contacts.finish(contact));
const beforeSeam=ex(g)[0],preview=g.state().dodge_charge.distance_px;
s=cmd(g,'dodge_release',right);near(ex(g)[0]-beforeSeam,preview,.3);
cmd(g,'input',{dx:0,dy:0});wait(g,1.5);
// Actual field river collision at off-bridge y480.
walk(g,160,416,false);walk(g,420,416,false);walk(g,420,480,false);
cmd(g,'dodge_begin',right);wait(g,.8);s=cmd(g,'dodge_release',right);
assert(s.player.x>420&&s.player.x<=443.01,'full charge stops at true authored river');
walk(g,420,416,false);walk(g,160,416,false);walk(g,955,281);walk(g,1010,320);
cmd(g,'dodge_begin',right);wait(g,.8);s=cmd(g,'dodge_release',right);
assert.equal(s.world_id,'thanh_khe_thon');assert(s.player.x<=1019.01,'unapproved seam remains blocked');
console.log('PASS actual charge keeps same exterior session across owner seam; max charge cannot tunnel through river/offroad seam.');

g=await open();walk(g,519,281);walk(g,504,218);
cmd(g,'trade',{action:'buy_horse'});cmd(g,'equip_mount',{mount:'horse'});cmd(g,'mount');
const energyMounted=g.state().player.stamina;
cmd(g,'dodge_begin',right,false);cmd(g,'dodge_release',right,false);cmd(g,'dodge',right,false);
assert.equal(g.state().player.stamina,energyMounted);assert(!g.state().dodge_charge.charging);
cmd(g,'dodge_cancel');cmd(g,'mount');assert.equal(g.state().traversal.mode,'ground');
if(prior){
 const old=await open(prior),save=old.save(),newGame=await open(file,JSON.stringify(save));
 assert.deepEqual(newGame.state().player.inventory,old.state().player.inventory);
 assert(!newGame.state().dodge_charge.charging);
}
console.log('PASS actual mounted restrictions, idempotent cancel, real prior-save migration.');
