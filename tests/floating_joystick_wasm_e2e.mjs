// Geometric helper property checks + actual compiled Rust WASM input/dash
// commands. These contact IDs exercise the real client ownership state
// machines; browser/physical pointer delivery is a separate acceptance.
import assert from 'node:assert/strict';import fs from 'node:fs';
import {FloatingJoystick, floatingCenter, inMovementQuarter, stickVector} from '../web/floating-joystick.js';
import {DashGesture} from '../web/dash-gesture.js';
const file=process.argv[2];assert(file,'Actual compiled WASM path required');
const box=(x,y,w,h)=>({left:x,top:y,right:x+w,bottom:y+h});
let cases=0;
for(const [w,h] of [[320,568],[390,780],[568,320],[780,390],[844,390]]){
 const short=w>h&&h<=525,pad=w<=740?7:14,size=w<=350?77:92,play=box(0,0,w,h),safe={left:pad,bottom:pad};
 // Actual approved CSS wheel geometry (source layout), not simulated gameplay.
 const wheelX=w-pad-232,wheelY=h-pad-(short?176:196);
 const slots=short?[[50,103,44,44],[64,56,44,44],[112,10,44,44],[159,0,44,44],[147,94,64,64],[100,129,44,44],[188,46,44,44]]:[[45,114,48,48],[60,62,48,48],[110,17,48,48],[160,1,48,48],[143,102,72,72],[95,146,44,44],[187,55,44,44]];
 const obstacles=slots.map(([x,y,a,b])=>box(wheelX+x,wheelY+y,a,b));
 for(let y=0;y<h;y+=9)for(let x=0;x<w;x+=9){const p={x,y},c=floatingCenter(p,play,size,safe,obstacles);
  if(!inMovementQuarter(p,play)||obstacles.some(q=>x>=q.left&&x<q.right&&y>=q.top&&y<q.bottom)){assert.equal(c,null);continue;}
  assert(c,`legal blank contact has a safe base ${w}×${h} ${x},${y}`);const r=size/2;
  assert(c.x-r>=pad-.001&&c.x+r<=w/2+.001&&c.y-r>=h/2-.001&&c.y+r<=h-pad+.001);
  assert(!obstacles.some(o=>c.x-r<o.right&&c.x+r>o.left&&c.y-r<o.bottom&&c.y+r>o.top));cases++;
 }
 const j=new FloatingJoystick(),edge={x:1,y:h-1};assert(j.begin(1,edge,play,size,safe,obstacles));
 assert.deepEqual(j.move(1,edge),{dx:0,dy:0,knobX:0,knobY:0},'edge clamp is neutral');
 assert.equal(j.move(2,{x:50,y:h-1}),null,'unrelated contact');assert(!j.reset(2),'unrelated release');
 const v=j.move(1,{x:edge.x+90,y:edge.y-90});assert(Math.abs(Math.hypot(v.dx,v.dy)-1)<1e-9);assert(Math.hypot(v.knobX,v.knobY)<=size*.29+1e-9);
 assert.deepEqual(stickVector(edge,{x:edge.x+2,y:edge.y},size),{dx:0,dy:0,knobX:0,knobY:0});assert(j.reset(1));assert.equal(j.pointer,null);assert.equal(j.dx,0);assert.equal(j.dy,0);
}
console.log('PASS',cases,'source-derived lower-left contact geometry samples, 5 viewport sizes, safe base and combat avoidance, pointer ownership, dead zone, normalized/neutral edge vector');
const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length)}}
call(e.web_init);const state=()=>read(e.web_state());
function cmd(type,args={}){const r=call(e.web_command,JSON.stringify({type,...args}));assert(r.ok,r.error);return r.state;}
function walk(x,y){for(let i=0;i<1000;i++){const s=state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);if(d<.3){cmd('input',{dx:0,dy:0});return;}cmd('input',{dx,dy});e.web_tick(Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('actual route blocked');}
walk(519,281);const j=new FloatingJoystick(),dash=new DashGesture(),play=box(0,0,390,780),safe={left:7,bottom:7},origin={x:32,y:570};
assert(j.begin(11,origin,play,92,safe,[]));const start=state().player.x;j.move(11,origin);cmd('input',{dx:j.dx,dy:j.dy});e.web_tick(.1);assert(Math.abs(state().player.x-start)<.3,'actual neutral contact');
j.move(11,{x:origin.x+40,y:origin.y});const ds={kind:'pointer',id:22};const contact=dash.start(ds,state().exterior.space_id,{dx:j.dx,dy:j.dy},j.pointer);assert(contact);
cmd('dodge_begin',{dx:j.dx,dy:j.dy});dash.accept(contact);
for(let i=0;i<8;i++){cmd('input',{dx:j.dx,dy:j.dy});e.web_tick(.1);}
assert(state().player.x>start+60,'actual movement during independent held dash');assert.equal(state().dodge_charge.distance_px,132);
assert(!j.reset(22));assert.equal(j.pointer,11);assert.equal(dash.release({kind:'pointer',id:11},state().exterior.space_id),null);
assert.equal(dash.release(ds,state().exterior.space_id),contact);assert(dash.finish(contact));
const before=state().player.x;cmd('dodge_release',{dx:j.dx,dy:j.dy});assert(Math.abs(state().player.x-before-132)<.3);const post=state().player.x;e.web_tick(.05);assert(state().player.x>post);
assert(j.reset(11));cmd('input',{dx:j.dx,dy:j.dy});const stopped=state().player.x;e.web_tick(.2);assert(Math.abs(state().player.x-stopped)<.3,'actual stop on release');
console.log('PASS actual Rust movement from floating vector, independent second-pointer charge, 132px dash, remaining movement then real zero-stop');
// Explicit cancel/rotation semantics use the same reset helper; no stale
// contact can move after cancellation, and actual input zero is sent.
for(let i=0;i<15;i++)e.web_tick(.1);
assert(j.begin(33,{x:60,y:620},play,92,safe,[]));j.move(33,{x:80,y:620});cmd('input',{dx:j.dx,dy:j.dy});e.web_tick(.1);
assert(j.reset());assert.equal(j.move(33,{x:99,y:640}),null);cmd('input',{dx:0,dy:0});const cancel=state().player.x;e.web_tick(.2);assert(Math.abs(state().player.x-cancel)<.3);
console.log('PASS actual zero-stop after cancelling contact, stale contact ignored');
