import assert from 'node:assert/strict';
import fs from 'node:fs';
import {fileURLToPath} from 'node:url';
const engine=process.argv[2]||fileURLToPath(new URL('../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm',import.meta.url));
const prior=process.argv[3];
async function open(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
 const e=instance.exports,dec=new TextDecoder(),enc=new TextEncoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:dt=>e.web_tick(dt)};
}
function walk(g,x,y,useGlobal=true){
 for(let i=0;i<2000;i++){
   const s=g.state(),p=useGlobal?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
   if(d<.2){assert(g.cmd({type:'input',dx:0,dy:0}).ok);return}
   assert(g.cmd({type:'input',dx,dy}).ok);const dt=Math.min(.1,d/(92+s.player.realm*7));g.tick(dt);
   if(useGlobal){const q=g.state().exterior.player_global;assert(Math.hypot(q[0]-p[0],q[1]-p[1])<12,'exterior movement is never a spawn jump')}
 }
 assert.fail('walk blocked '+x+','+y);
}
if(prior){
 const old=await open(prior);
 walk(old,519,281,false);walk(old,990,281,false);assert(old.cmd({type:'interact'}).ok);
 const oldSave=old.save(),before=old.state();
 const migrated=await open(engine,JSON.stringify(oldSave)),s=migrated.state();
 assert.equal(s.world_id,before.world_id);
 assert.deepEqual([s.player.x,s.player.y],[before.player.x,before.player.y]);
 assert.deepEqual(s.player.inventory,before.player.inventory);
 assert.deepEqual(s.exterior.player_global,[before.player.x+1024,before.player.y-135]);
 console.log('PASS actual prior gate-world save migration to continuous exterior');
}
let g=await open(engine);
walk(g,519,281);walk(g,990,281);
assert(!g.cmd({type:'interact'}).ok,'F signpost must not teleport');
walk(g,1018,281);
const before=g.state().exterior.player_global;
assert(g.cmd({type:'input',dx:1,dy:0}).ok);
g.tick(8/92);
let s=g.state();
assert.equal(s.world_id,'thanh_khe_ngoai_vuc');
assert(Math.abs(s.exterior.player_global[0]-before[0]-8)<.1);
assert(Math.abs(s.player.x-2)<.25);
assert(Math.abs(s.player.y-416)<.1);
assert(s.exterior.visible_zones.length>=2);
const save=g.save(),restored=await open(engine,JSON.stringify(save));
assert.deepEqual(restored.state().exterior.player_global,s.exterior.player_global);
assert.equal(restored.state().world_id,s.world_id);
g.tick(.1);
assert(Math.abs(g.state().exterior.player_global[0]-s.exterior.player_global[0]-9.2)<.2,'movement continues through scene identity change');
walk(g,955,281);
assert.equal(g.state().world_id,'thanh_khe_thon');
walk(g,990,320);
for(let j=0;j<12;j++){assert(g.cmd({type:'input',dx:1,dy:0}).ok);g.tick(.1)}
assert.equal(g.state().world_id,'thanh_khe_thon');
assert(g.state().exterior.player_global[0]<=1019.1,'off-road seam is blocked');
console.log('PASS real WASM continuous exterior both ways, no F/teleport/reset, seam-local save, off-lane blocked');
