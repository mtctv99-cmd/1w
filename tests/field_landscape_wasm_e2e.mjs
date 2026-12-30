// Actual WASM commands on the authored field; no injected coordinates or inventory.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const engine=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const prior=process.argv[3];
async function open(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports;
 const read=n=>JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=new TextEncoder().encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return{state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error??JSON.stringify(c));return r.state}};
}
function walk(g,tx,ty){for(let i=0;i<1700;i++){
 const s=g.state(),[x,y]=s.exterior.player_global,dx=tx-x,dy=ty-y,d=Math.hypot(dx,dy);
 if(d<.4){g.cmd({type:'input',dx:0,dy:0});return}
 assert(s.player.alive,'actual player alive');g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)));
 const now=g.state().exterior.player_global;assert(Math.hypot(now[0]-x,now[1]-y)<12,'no exterior teleport');
 }assert.fail('blocked path '+tx+','+ty+' from '+g.state().exterior.player_global)}
const field=(g,x,y)=>walk(g,x+1024,y-135);
function enter(g){walk(g,519,281);walk(g,990,281);walk(g,1096,281);assert.equal(g.state().world_id,'thanh_khe_ngoai_vuc')}
function gather(g,id,kind){
 const p=g.world().pois.find(p=>p.id===id);assert(p);
 assert(Math.hypot(g.state().player.x-p.x,g.state().player.y-p.y)<16,'at actual authored resource');
 const before=g.state().player.inventory[kind]||0,tu=g.state().player.cultivation;
 g.cmd({type:'interact'});assert.equal(g.state().player.inventory[kind],before+1);assert.equal(g.state().player.cultivation,tu);assert(g.state().resource_timers[id]>0);
 g.cmd({type:'interact'},false);assert.equal(g.state().player.inventory[kind],before+1);
}
if(prior){
 const old=await open(prior);enter(old);field(old,160,416);field(old,160,500);gather(old,'field_herb_west','herb');
 const existed=old.save(),migrated=await open(engine,JSON.stringify(existed));
 assert.equal(migrated.state().world_id,existed.world_id);
 assert.deepEqual(migrated.state().player.inventory,existed.player.inventory);
 assert.equal(migrated.state().player.cultivation,existed.player.cultivation);
 assert.deepEqual(migrated.save().quest_progress,existed.quest_progress);
 assert(migrated.state().resource_timers.field_herb_west>0);
 console.log('PASS previous actual game save with field harvest, inventory/cultivation/quest/cooldown retained');
}
let g=await open(engine);enter(g);
const w=g.world();assert.equal(w.landscape.habitats.length,16);assert.equal(w.pois.filter(p=>['herb','ore'].includes(p.kind)).length,6);
const baselineQuest=g.save().quest_progress;
field(g,160,416);field(g,160,500);gather(g,'field_herb_west','herb');
const saved=g.save(),p0=g.state().exterior.player_global;g=await open(engine,JSON.stringify(saved));
assert.deepEqual(g.state().exterior.player_global,p0);assert(g.state().resource_timers.field_herb_west>0);
assert.deepEqual(g.state().player.inventory,saved.player.inventory);
field(g,160,416);field(g,224,416);field(g,224,304);
const beforeMed=g.state().player.cultivation;g.cmd({type:'interact'});g.tick(.2);g.cmd({type:'interact'});assert(g.state().player.cultivation>beforeMed);
field(g,224,416);field(g,350,416);field(g,350,232);gather(g,'field_herb_grove','herb');
field(g,350,416);field(g,350,688);field(g,650,688);field(g,650,654);gather(g,'field_ore_south','ore');
field(g,650,688);field(g,710,688);field(g,710,560);field(g,650,560);gather(g,'field_herb_river','herb');
field(g,650,416);field(g,816,416);field(g,816,184);gather(g,'field_herb_north_east','herb');
field(g,816,416);field(g,1070,416);field(g,1070,280);gather(g,'field_ore_east','ore');
field(g,1070,416);field(g,650,416);field(g,350,416);field(g,72,416);walk(g,955,281);
assert.equal(g.state().world_id,'thanh_khe_thon');assert.deepEqual(g.save().quest_progress,baselineQuest);assert(g.state().player.inventory.herb>=4&&g.state().player.inventory.ore>=2);
console.log('PASS real authored field WASM seam both ways, all six real habitat resource harvests+cooldown, shrine cultivation, save/reload, second bridge, quest unchanged');
