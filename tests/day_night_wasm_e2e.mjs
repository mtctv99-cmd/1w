// Actual Rust time and scene transitions, never set clock fields or mock NPCs.
// Lighting/clock selector test; real canvas visual acceptance remains browser QA.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const lighting=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/day-night.js',import.meta.url)).toString('base64'));
const {lightAt,formatWorldClock}=lighting;
const engine=process.argv[2];assert(engine,'Provide actual current engine.wasm');
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(engine),{});
 const e=instance.exports,decoder=new TextDecoder(),encoder=new TextEncoder();
 const read=n=>JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,txt='')=>{const b=encoder.encode(txt),p=b.length?e.web_alloc(b.length):0;
  try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}
  finally{if(b.length)e.web_release(p,b.length)}};
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),
  cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state;},
  tick(s){for(let n=0;n<Math.round(s*20);n++)e.web_tick(.05);},
  walk(x,y){for(let i=0;i<400;i++){
    const p=this.state().player,d=Math.hypot(x-p.x,y-p.y);
    if(d<.25){this.cmd({type:'input',dx:0,dy:0});return}
    this.cmd({type:'input',dx:x-p.x,dy:y-p.y});
    e.web_tick(Math.min(.1,d/(92+p.realm*7)));
   }assert.fail('Failed actual route to '+x+','+y)}
 };
}
let game=await open(),start=game.state(),last=start,previous=lightAt(start.world_hour),wraps=0;
const phases=new Set(),tasks=new Set(),dayLantern=new Set(),nightLantern=new Set();
assert.equal(start.world_day,1);assert.equal(start.world_hour,6);
for(let i=0;i<485;i++){
 game.tick(1);
 const s=game.state(), l=lightAt(s.world_hour), clock=formatWorldClock(s.world_day,s.world_hour);
 phases.add(l.phase);for(const n of s.village_life?.residents??s.npcs??[])tasks.add(n.task||n.activity);
 assert(clock.full.startsWith('Ngày '+s.world_day));
 assert.match(clock.full,/\d{2}:\d{2}$/);
 assert(s.world_hour>=0&&s.world_hour<24);assert(l.opacity>=0&&l.opacity<.5);
 assert(Math.abs(l.opacity-previous.opacity)<.08,'ambient must blend smoothly');
 if(l.phase==='day'&&s.world_hour>=8&&s.world_hour<=16)dayLantern.add(l.lantern);
 if(l.phase==='night'&&s.world_hour<4)nightLantern.add(l.lantern);
 if(s.world_hour<last.world_hour){assert.equal(s.world_day,last.world_day+1);wraps++}
 else assert.equal(s.world_day,last.world_day);
 if(i===200){
  const before=game.state();game=await open(JSON.stringify(game.save()));
  assert.equal(game.state().world_day,before.world_day);assert.equal(game.state().world_hour,before.world_hour);
  assert.deepEqual(lightAt(game.state().world_hour),lightAt(before.world_hour));
 }
 previous=l;last=s;
}
assert.equal(wraps,2);assert.deepEqual([...phases].sort(),['dawn','day','dusk','night']);
assert.deepEqual([...dayLantern],[0]);assert.deepEqual([...nightLantern],[1]);
assert(tasks.has('sleeping')); // real schedule uses same authoritative clock
// New actual character, wait via engine ticks to night, walk into actual tea house.
game=await open();game.tick(160);
for(const [x,y] of [[519,281],[504,281],[504,198]])game.walk(x,y);
const outside=game.state();assert.equal(lightAt(outside.world_hour).phase,'night');
game.cmd({type:'interact'});const inside=game.state();
assert.equal(inside.world_id,'thanh_khe_tea_ground');assert(game.world().interior);
assert.equal(inside.world_day,outside.world_day);assert.equal(inside.world_hour,outside.world_hour);
const indoor=lightAt(inside.world_hour,true),outdoor=lightAt(inside.world_hour,false);
assert(indoor.opacity<.12);assert(outdoor.opacity>.35);assert.equal(indoor.shadow,0);
assert.equal(indoor.lantern,0);
console.log(JSON.stringify({actualWasm:true,wraps,phases:[...phases],tasks:[...tasks],saveClockPreserved:true,nightInterior:{hour:inside.world_hour,outside:outdoor.opacity,inside:indoor.opacity}}));
