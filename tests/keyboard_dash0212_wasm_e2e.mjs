// Actual unchanged authoritative Rust/WASM at real authored road/river/zone.
// Compare the old gesture schedule against immediate input at the actual
// command boundary; not a browser/network wall-clock performance claim.
import fs from 'node:fs';import assert from 'node:assert/strict';
const file=process.argv[2];assert(file,'Actual release WASM required');
const bytes=fs.readFileSync(file),enc=new TextEncoder(),dec=new TextDecoder();
async function game(save=''){
 const {instance}=await WebAssembly.instantiate(bytes,{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(type,args={},ok=true){const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state}};
}
const right={dx:1,dy:0},left={dx:-1,dy:0},stop={dx:0,dy:0};
const at=g=>g.state().exterior.player_global,near=(a,b,t=.25)=>assert(Math.abs(a-b)<t, JSON.stringify({a,b,t}));
function walk(g,x,y,glob=true){for(let i=0;i<2500;i++){const s=g.state(),p=glob?at(g):[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){g.cmd('input',stop);return;}g.cmd('input',{dx,dy});g.tick(Math.min(.05,d/s.traversal.speed_px_per_second));}assert.fail('actual road blocked');}
function tick(g,t){while(t>1e-6){let d=Math.min(t,.05);g.tick(d);t-=d;}}
let prev=await game(),fixed=await game();walk(prev,519,281);walk(fixed,519,281);
const x=at(prev)[0],y=at(prev)[1],st=prev.state().player.stamina;
prev.cmd('dodge_gesture_begin',right);prev.tick(.06);near(at(prev)[0],x);assert.equal(prev.state().player.stamina,st);
prev.cmd('dodge_gesture_release',right);assert(prev.state().dodge_charge.pending_tap);tick(prev,.17);near(at(prev)[0],x);
prev.tick(.01);near(at(prev)[0]-x,60);near(prev.state().player.stamina,st-20,.001);
const start=at(fixed)[0];fixed.cmd('input',right);
const now=fixed.cmd('dodge',right);near(at(fixed)[0]-start,60);near(now.player.stamina,80,.001);near(now.cooldowns.dodge,.8,.001);
assert(!now.dodge_charge.charging&&!now.dodge_charge.pending_tap);assert.equal(now.effects.filter(e=>e.kind==='dodge').length,1);assert(!now.effects.some(e=>e.kind==='blink'));
const energy=now.player.stamina;fixed.cmd('dodge',right,false);assert.equal(fixed.state().player.stamina,energy);near(at(fixed)[0]-start,60);
const restore=await game(JSON.stringify(fixed.save()));near(at(restore)[0],at(fixed)[0]);near(restore.state().cooldowns.dodge,.8,.001);near(restore.state().player.stamina,80,.001);
fixed.tick(.05);assert(at(fixed)[0]>start+60,'actual continuous movement after direct command');fixed.cmd('input',stop);
console.log('PASS old actual keyboard gesture: 60ms hold + 180ms release classifier = 240ms engine simulation delay; direct command actual position/stamina/effect committed synchronously, zero extra tick; duplicate rejected, hold state absent, input and save preserved');
fixed=await game();walk(fixed,519,281);walk(fixed,1004,281);
const before=at(fixed)[0];const seam=fixed.cmd('dodge',right);assert.equal(seam.world_id,'thanh_khe_ngoai_vuc');near(at(fixed)[0]-before,60);const fx=seam.effects.find(e=>e.kind==='dodge');near(fx.x+seam.exterior.origin_px[0],before);near(fx.tx+seam.exterior.origin_px[0],at(fixed)[0]);
tick(fixed,.9);walk(fixed,160,416,false);walk(fixed,420,416,false);walk(fixed,420,480,false);
const riverStart=fixed.state().player.x;const blocked=fixed.cmd('dodge',right);
assert(blocked.player.x>riverStart&&blocked.player.x<=443.01,'actual river blocks swept ordinary dash');
tick(fixed,.9);const g2=await game();walk(g2,519,281);walk(g2,20,281);walk(g2,20,315);
const off=g2.cmd('dodge',left);assert.equal(off.world_id,'thanh_khe_thon');assert(off.player.x>=4.9);
console.log('PASS direct ordinary dash actual seam coordinate/effect, river collision and closed off-seam boundary');
