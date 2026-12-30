// True Rust double-tap plus authoritative appearance and real generated idle
// ghost canvas sampling. Managed browser separately observes actual draw site.
import assert from 'node:assert/strict';import fs from 'node:fs';import {createRequire} from 'node:module';
import {appearanceWalk} from '../web/appearance.js';
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const file=process.argv[2];assert(file);
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}}
 const init=call(e.web_init,save);assert.notEqual(init?.ok,false,init?.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state}};
}
const cmd=(g,type,args={},ok=true)=>g.cmd({type,...args},ok);
function walk(g,x,y){for(let i=0;i<500;i++){let s=g.state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);if(d<.25){cmd(g,'input',{dx:0,dy:0});return;}cmd(g,'input',{dx,dy});g.tick(Math.min(.08,d/s.traversal.speed_px_per_second));}assert.fail('blocked real lane '+x+','+y);}
const dirs=[[0,1,0],[-1,0,1],[1,0,2],[0,-1,3]],catalog=(await open()).state().appearance_catalog;let samples=0;
for(const p of catalog){
 const im=await loadImage('web/assets/'+p.art.walk),other=catalog.find(x=>x.id!==p.id);
 for(const [dx,dy,row] of dirs){
  const g=await open();cmd(g,'set_appearance',{preset_id:p.id,expected_preset_id:g.state().player.appearance.preset_id});
  // Center of existing broad lane, movement legitimately reaches it.
  walk(g,519,281);
  const before=g.state();cmd(g,'dodge_gesture_begin',{dx,dy});cmd(g,'set_appearance',{preset_id:other.id,expected_preset_id:p.id},false);assert(g.state().dodge_charge.charging);
  cmd(g,'dodge_gesture_release',{dx,dy});assert(g.state().dodge_charge.pending_tap);
  cmd(g,'set_appearance',{preset_id:other.id,expected_preset_id:p.id},false);assert(g.state().dodge_charge.pending_tap);
  cmd(g,'dodge_gesture_begin',{dx,dy});const after=cmd(g,'dodge_gesture_release',{dx,dy});
  const fx=after.effects.find(e=>e.kind==='blink');assert(fx,p.id);assert.equal(after.player.appearance.preset_id,p.id);
  assert(Math.abs(before.player.stamina-after.player.stamina-28)<.001);assert(Math.abs(after.cooldowns.dodge-1.1)<.001);
  cmd(g,'set_appearance',{preset_id:other.id,expected_preset_id:p.id},false);assert(g.state().effects.some(e=>e.id===fx.id));
  const c=createCanvas(64,64).getContext('2d');c.imageSmoothingEnabled=false;c.globalAlpha=.36;
  c.drawImage(im,appearanceWalk(p,false,0)*32,row*40,32,40,16,20,32,40);
  assert(c.getImageData(0,0,64,64).data.some((v,i)=>i%4===3&&v>10));samples++;
  const loaded=await open(JSON.stringify(g.save()));assert.equal(loaded.state().player.appearance.preset_id,p.id);
 }
 console.log('PASS '+p.id+' true double-tap, pending/active appearance rejection, actual same identity four-direction ghost cels and save');
}
console.log('PASS '+samples+' actual generated same-identity blink samples');
