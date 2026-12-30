// Independent actual WASM reverse-order multi-contact test (dash first then joystick).
// Pointer IDs exercise real shared helpers; not physical hardware nor browser emulation.
import path from 'node:path';import fs from 'node:fs';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const [root,wasm]=process.argv.slice(2);assert(root&&wasm,'Usage: node tests/floating_joystick_independent_qc.mjs <candidate repo> <actual wasm>');
const {FloatingJoystick,floatingCenter,inMovementQuarter}=await import(pathToFileURL(path.resolve(root,'web/floating-joystick.js')).href);
const {DashGesture}=await import(pathToFileURL(path.resolve(root,'web/dash-gesture.js')).href);
// Geometry on nonzero-origin actual CSS coordinate model, safe inset, obstacle:
// exact quarter and whole base pinned; edge clamp must not invent direction.
const play={left:12,top:19,right:402,bottom:799},safe={left:25,bottom:21},size=92;
const obstacle={left:130,top:610,right:200,bottom:688};
let tested=0;
for(let y=play.top;y<play.bottom;y+=7)for(let x=play.left;x<play.right;x+=7){
 const p={x,y},c=floatingCenter(p,play,size,safe,[obstacle]),inside=x>=obstacle.left&&x<obstacle.right&&y>=obstacle.top&&y<obstacle.bottom;
 if(!inMovementQuarter(p,play)||inside){assert.equal(c,null);continue;}
 if(!c)continue; // no legal rectangle is a valid reject, never invent a centre
 const r=size/2;assert(c.x-r>=play.left+safe.left&&c.x+r<=(play.left+play.right)/2&&c.y-r>=(play.top+play.bottom)/2&&c.y+r<=play.bottom-safe.bottom);
 assert(!(c.x-r<obstacle.right&&c.x+r>obstacle.left&&c.y-r<obstacle.bottom&&c.y+r>obstacle.top));tested++;
}
assert(tested>1000);
const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
call(e.web_init);const state=()=>read(e.web_state());function cmd(type,extra={},ok=true){const r=call(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,r.error);return r.state;}
function walk(x,y){for(let i=0;i<1500;i++){let s=state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);if(d<.2){cmd('input',{dx:0,dy:0});return}cmd('input',{dx,dy});e.web_tick(Math.min(.075,d/s.traversal.speed_px_per_second))}assert.fail('real path blocked')}
walk(519,281);
const j=new FloatingJoystick(),dash=new DashGesture(),space=state().exterior.space_id,dp={kind:'pointer',id:22};
const contact=dash.start(dp,space,{dx:-1,dy:0},j.pointer);assert(contact);cmd('dodge_begin',{dx:-1,dy:0});dash.accept(contact);
// Second contact starts floating joystick at safe origin, first dash owner
// remains unchanged; latest real joystick direction controls release.
const origin={x:55,y:620};assert(j.begin(11,origin,play,size,safe,[obstacle]));assert.deepEqual(j.move(11,origin),{dx:0,dy:0,knobX:0,knobY:0});
const start=state().player.x;j.move(11,{x:95,y:620});
for(let i=0;i<8;i++){cmd('input',{dx:j.dx,dy:j.dy});e.web_tick(.1);}
assert(state().player.x>start+60);assert.equal(state().dodge_charge.distance_px,132);
assert.equal(dash.release({kind:'pointer',id:11},space),null);assert(!j.reset(22));assert.equal(j.pointer,11);
assert.equal(dash.release(dp,space),contact);assert(dash.finish(contact));
const before=state().player.x;cmd('dodge_release',{dx:j.dx,dy:j.dy});
assert(Math.abs(state().player.x-before-132)<.3,'release obeys latest real joystick direction, not initial dash direction');
const after=state().player.x;e.web_tick(.05);assert(state().player.x>after);
assert(j.reset(11));cmd('input',{dx:j.dx,dy:j.dy});const stop=state().player.x;e.web_tick(.2);assert(Math.abs(state().player.x-stop)<.3);
console.log(`PASS ${tested} inset/offset geometry cases, actual dash-first then joystick second, latest direction, independent release, real stop`);
