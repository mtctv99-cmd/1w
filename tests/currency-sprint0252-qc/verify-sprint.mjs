// Actual compiled engine and genuine prior death/horse saves. No positive
// state injection; all stamina depletion and movement are real commands.
import fs from 'node:fs';import assert from 'node:assert/strict';
const [wasm,priorHorse,priorDeath]=process.argv.slice(2);assert(wasm&&priorHorse&&priorDeath);
const raw=fs.readFileSync(wasm);
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(raw,{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,s='')=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert.notEqual(init.ok,false,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(type,extra={},ok=true){const r=call(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,r.error||type);return r.state}};
}
const approx=(a,b,t=.08)=>assert(Math.abs(a-b)<=t,`actual ${a} expected ${b} ±${t}`);
let g=await open();const st=()=>g.state(),pos=()=>st().exterior?.player_global??[st().player.x,st().player.y],mass=()=>st().player.stamina;
function move(dx,dy,dt=.1,sprint=false){g.cmd('input',{dx,dy,sprint});g.tick(dt);}
function walk(x,y,global=false){for(let i=0;i<2000;i++){const s=st(),p=global?pos():[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.24){g.cmd('input',{dx:0,dy:0});return}move(dx,dy,Math.min(.1,d/s.traversal.speed_px_per_second));}assert.fail('blocked actual route '+x+','+y);}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const log=(s,o)=>console.log('PASS',s,o??'');
assert.equal(st().sprint.active,false);assert.equal(st().sprint.can_sprint,true);approx(st().sprint.speed_multiplier,1.45,.0001);assert.equal(st().sprint.stamina_per_second,8);
const base=st().traversal.speed_px_per_second;let p=pos(),energy=mass();
g.cmd('input',{dx:1,dy:0});g.tick(.1);approx(dist(p,pos()),base*.1);
p=pos();move(1,0,.1,true);approx(dist(p,pos()),base*.1*1.45);approx(mass(),energy-.8,.005);assert(st().sprint.active);
p=pos();g.cmd('input',{dx:1,dy:0});assert(!st().sprint.active);g.tick(.1);approx(dist(p,pos()),base*.1);approx(mass(),energy,.005);
p=pos();move(0,0,.2,true);assert.deepEqual(pos(),p);assert.equal(mass(),energy);assert(!st().sprint.active);
log('legacy input, normal walk, true sprint 1.45x, 8/sec actual, release and stationary no drain');
g=await open();p=pos();move(99999,99999,.1,true);approx(dist(p,pos()),base*.1*1.45);approx(mass(),99.2,.005);
const saved=g.save();assert(!Object.hasOwn(saved,'sprint')&&!Object.hasOwn(saved.player,'sprint'));const restored=await open(JSON.stringify(saved));const before=restored.state().player;restored.tick(.1);const after=restored.state().player;assert.equal(after.x,before.x);assert.equal(after.y,before.y);assert.equal(restored.state().sprint.active,false);assert(restored.state().sprint.can_sprint);
g.tick(.2);g.tick(.2);p=pos();assert(!st().sprint.active);g.tick(.2);assert.deepEqual(pos(),p);
log('diagonal normalization, transient input and no sprint on save/reload, lease timeout');
// Deplete stamina naturally while running short alternating passes down open road.
g=await open();walk(519,281);const start=mass();assert.equal(start,100);
for(let i=0;i<150&&st().sprint.can_sprint;i++){const dx=(Math.floor(i/8)%2===0?1:-1);move(dx,0,.1,true);}
assert(!st().sprint.can_sprint);assert.match(st().sprint.reason,/thể lực|Shift/);approx(mass(),0,.005);
p=pos();move(1,0,.1,true);approx(dist(p,pos()),base*.1);approx(mass(),1.6,.005);assert(!st().sprint.can_sprint);
g.cmd('input',{dx:0,dy:0,sprint:false});assert(st().sprint.can_sprint);p=pos();move(-1,0,.1,true);approx(dist(p,pos()),base*.1*1.45);approx(mass(),.8,.005);
log('real sustained sprint exhausts; held Shift is ordinary walk+regen until release then sprint can restart');
g=await open();walk(519,281);
for(let i=0;i<18;i++)move(0,-1,.1,true);
let stable=false;for(let i=0;i<12;i++){p=pos();energy=mass();move(0,-1,.1,true);if(dist(p,pos())<.0001){assert(mass()>=energy);assert(!st().sprint.active);stable=true;break;}}assert(stable,'actual tea house obstruction reached');
log('swept collision stops sprint at authored house; immobile no drain');
g=await open();walk(519,281);walk(1018,281);assert.equal(st().world_id,'thanh_khe_thon');
p=pos();energy=mass();move(1,0,.1,true);assert.equal(st().world_id,'thanh_khe_ngoai_vuc');approx(dist(p,pos()),base*.1*1.45);approx(mass(),energy-.8,.005);assert(st().sprint.active);p=pos();move(1,0,.1,false);approx(dist(p,pos()),base*.1);assert(!st().sprint.active);
log('actual map seam crosses continuously with exact speed/drain and release');
g=await open();move(1,0,.1,true);g.cmd('meditate',{active:true});assert(!st().sprint.can_sprint);p=pos();g.tick(.1);assert.deepEqual(pos(),p);move(1,0,.1,true);approx(dist(p,pos()),base*.1);assert(!st().sprint.active);log('meditation prevents sprint; first actual movement exits meditation at base speed');
const normal=await open(),held=await open();
held.cmd('input',{dx:1,dy:0,sprint:true});for(const a of [normal,held])a.cmd('dodge',{dx:1,dy:0});
assert.equal(normal.state().player.x,held.state().player.x);assert.equal(normal.state().player.stamina,held.state().player.stamina);assert(!held.state().sprint.can_sprint);log('dash exact position/cost unchanged by held Shift');
g=await open(fs.readFileSync(priorHorse,'utf8'));walk(519,281);g.cmd('mount');assert(!st().sprint.can_sprint);p=pos();const mountSpeed=st().traversal.speed_px_per_second;move(1,0,.1,true);approx(dist(p,pos()),mountSpeed*.1);assert(!st().sprint.active);g.cmd('mount');assert(!st().sprint.active);log('actual horse mounted gait independent of sprint; unmount no stale hold');
g=await open(fs.readFileSync(priorDeath,'utf8'));assert(!st().player.alive);assert(!st().sprint.can_sprint);g.cmd('input',{dx:1,dy:0,sprint:true},false);g.cmd('respawn');assert(!st().sprint.active);log('genuine earlier PvE death denies sprint, respawn clears');
