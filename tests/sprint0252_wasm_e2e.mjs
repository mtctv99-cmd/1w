// Actual WebAssembly engine; all valid fixtures obtained through commands.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const wasm=process.argv[2];assert(wasm,'pass compiled WASM path');
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text='')=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length)}};
 assert(call(e.web_init,save).ok!==false);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(type,extra={},ok=true){const r=call(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,JSON.stringify({type,extra,error:r.error}));return r.state;}};
}
const pos=g=>g.state().exterior.player_global, energy=g=>g.state().player.stamina, dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]), close=(a,b,t=.07)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
const move=(g,dx,dy,sprint,dt=.1)=>{g.cmd('input',{dx,dy,...(sprint===undefined?{}:{sprint})});g.tick(dt)};
let g=await open(),p=pos(g);
move(g,1,0,undefined);close(dist(p,pos(g)),9.2);assert.equal(g.state().sprint.active,false);
p=pos(g);move(g,1,0,true);close(dist(p,pos(g)),13.34);close(energy(g),99.2,.005);assert(g.state().sprint.active);
p=pos(g);g.cmd('input',{dx:1,dy:0,sprint:false});assert(!g.state().sprint.active);g.tick(.1);close(dist(p,pos(g)),9.2);close(energy(g),100);
p=pos(g);move(g,0,0,true);close(dist(p,pos(g)),0);assert(!g.state().sprint.active);close(energy(g),100);
console.log('PASS real WASM legacy walk, Shift speed/drain and release, stationary');
g=await open();p=pos(g);move(g,99999,99999,true);close(dist(p,pos(g)),13.34);close(energy(g),99.2,.005);
const raw=g.save();assert(!('sprint'in raw)&&!('sprint'in raw.player));const restored=await open(JSON.stringify(raw));p=pos(restored);restored.tick(.2);close(dist(p,pos(restored)),0);assert(!restored.state().sprint.active);
g.tick(.2);g.tick(.2);p=pos(g);g.tick(.2);close(dist(p,pos(g)),0);assert(!g.state().sprint.active);
console.log('PASS normalized diagonal, expired lease, save/load nonsticky');
g=await open();const a=await open();g.cmd('input',{dx:1,dy:0,sprint:true});
g.cmd('dodge',{dx:1,dy:0});a.cmd('dodge',{dx:1,dy:0});close(dist(pos(g),pos(a)),0);close(energy(g),energy(a),.005);assert(!g.state().sprint.can_sprint);
g=await open();move(g,1,0,true);g.cmd('meditate',{active:true});p=pos(g);g.tick(.1);close(dist(p,pos(g)),0);assert(!g.state().sprint.can_sprint);
move(g,1,0,true);close(dist(p,pos(g)),9.2);assert(!g.state().sprint.active);
console.log('PASS dodge unchanged and no sprint while meditating');
g=await open();
function walk(x,y){for(let i=0;i<1800;i++){const [px,py]=pos(g),dx=x-px,dy=y-py,d=Math.hypot(dx,dy);if(d<.2){g.cmd('input',{dx:0,dy:0});return;}move(g,dx,dy,false,Math.min(.1,d/g.state().traversal.speed_px_per_second));}assert.fail('real path blocked '+x+','+y);}
walk(519,281);walk(1018,281);p=pos(g);move(g,1,0,true);
assert.equal(g.state().world_id,'thanh_khe_ngoai_vuc');close(dist(p,pos(g)),13.34,.15);close(energy(g),99.2,.005);assert(g.state().sprint.active);
console.log('PASS actual continuous exterior seam at sprint speed and global cost');
g=await open();walk(519,281);walk(504,281);walk(504,218);g.cmd('trade',{action:'buy_horse'});g.cmd('equip_mount',{mount:'horse'});walk(504,281);walk(519,281);g.cmd('mount');
assert(!g.state().sprint.can_sprint);p=pos(g);const st=energy(g);move(g,1,0,true);close(dist(p,pos(g)),15.18);close(energy(g),st-1.2,.005);assert(!g.state().sprint.active);g.cmd('mount');assert(!g.state().sprint.active);
console.log('PASS actual horse purchase, mount Shift no extra speed/cost');
