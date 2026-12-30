import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real compiled Rust WASM, actual player movement/commands, no seeded state.
// Client projections against actual Rust WASM responses; browser controls/visual QA still required.
import assert from "node:assert/strict";
import fs from "node:fs";
import {fileURLToPath} from "node:url";
const enginePath=process.argv[2]||fileURLToPath(new URL("../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm",import.meta.url));
const progressionPath=process.argv[3];
async function open(file=enginePath,save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
 const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const invoke=(fn,text="")=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 if(!save&&file===enginePath)save=await legacySkillSave();
 invoke(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),
   cmd(c,ok=true){const r=invoke(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;},
   tick:dt=>e.web_tick(dt),wait(seconds){for(let i=0;i<Math.ceil(seconds/.1);i++)e.web_tick(.1);}};
}
let g=await open();
function walk(x,y,global=false){
 for(let i=0;i<1500;i++){
  const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.3){g.cmd({type:'input',dx:0,dy:0});return}
  g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)));
 }
 assert.fail("actual route stuck "+x+","+y);
}
const cmd=(type,args={},ok=true)=>g.cmd({type,...args},ok);

const ui=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/combat-loot-ui.js',import.meta.url)).toString('base64'));
const {localGroundTarget,renderedGround,describeLoot,describeCorpse,lootAsset,canAllocate}=ui;
let s=g.state();
assert(Array.isArray(s.item_catalog));
const initialStones=s.player.spirit_stones;
cmd("drop_item",{item_id:"spirit_stone",quantity:1});
s=g.state();
let loot=s.ground_loot[0],target=localGroundTarget(s);
assert(target&&target.kind==="loot"&&target.object.id===loot.id);
assert.equal(lootAsset(loot),"ground-spirit-stone");
assert(describeLoot(loot.payload,s.item_catalog).includes("×1"));
let draw=renderedGround(s);
assert.equal(draw.loot.length,1);
assert.deepEqual([draw.loot[0].x,draw.loot[0].y],[loot.x+s.exterior.origin_px[0],loot.y+s.exterior.origin_px[1]]);
cmd("pickup_loot",{drop_id:target.object.id});
assert.equal(g.state().player.spirit_stones,initialStones);
assert.equal(localGroundTarget(g.state()),undefined);cmd("pickup_loot",{drop_id:loot.id},false);
// The actual continuous outdoor route, no injected position.
walk(519,281);walk(990,281);walk(1096,281,true);
walk(160,416);walk(420,416);walk(560,416);walk(630,416);
const before=g.state().player.spirit_stones,boarId='field_boar_river';
cmd("drop_item",{item_id:"spirit_stone",quantity:2});
const offered=g.state().ground_loot.find(p=>p.payload.stacks.spirit_stone===2).id;
for(let i=0;i<60&&g.state().ground_loot.some(p=>p.id===offered);i++)g.tick(.1);
assert(!g.state().ground_loot.some(p=>p.id===offered));
for(let i=0;i<7;i++){
 const mob=g.state().mobs.find(m=>m.id===boarId);
 if(mob.hp===0)break;
 cmd("skill",{slot:"q",x:mob.x,y:mob.y});
 if(g.state().mobs.find(m=>m.id===boarId).hp>0)g.wait(1.5);
}
s=g.state();assert.equal(s.mobs.find(m=>m.id===boarId).hp,0);
loot=s.ground_loot.find(d=>d.payload.stacks.spirit_stone===3);
const corpse=s.corpses.find(c=>c.mob_id===boarId);assert(loot&&corpse);
assert.equal(corpse.species_id,"boar");
assert(!("demon_core" in corpse.materials));
assert.equal(s.player.spirit_stones,before-2);
assert(describeCorpse(corpse,s.item_catalog).length>0);
walk(545,416);assert.equal(localGroundTarget(g.state()),undefined);
cmd("pickup_loot",{drop_id:loot.id},false);
cmd("harvest_corpse",{corpse_id:corpse.id},false);
walk(630,416);walk(loot.x,loot.y);s=g.state();target=localGroundTarget(s);
assert(target&&target.kind==="loot"&&target.object.id===loot.id);
cmd("pickup_loot",{drop_id:target.object.id});
target=localGroundTarget(g.state());assert(target&&target.kind==="corpse"&&target.object.id===corpse.id);
cmd("harvest_corpse",{corpse_id:target.object.id});cmd("harvest_corpse",{corpse_id:corpse.id},false);
assert.equal(localGroundTarget(g.state()),undefined);
assert.equal(g.state().player.inventory.boar_meat,2);
assert.equal(g.state().player.inventory.boar_bone,1);
assert.equal(g.state().player.inventory.boar_tusk,1);
assert.equal(g.state().player.spirit_stones,before+1);
console.log("PASS actual loot UI selector, world projection, labels, priority/F command, remote rejection, currency and corpse actual transfers");
if(progressionPath){
 const p=await open(progressionPath);
 let v=p.state();assert.equal(canAllocate(v.progression,"constitution",v.player.alive),false);
 p.cmd({type:"meditate",active:true});for(let i=0;i<1000&&p.state().player.cultivation+.001<p.state().breakthrough_need;i++)p.tick(.2);
 p.cmd({type:"breakthrough"});v=p.state();assert(canAllocate(v.progression,"constitution",v.player.alive));
 const prev=v.progression;
 const intent={type:"allocate_potential",attribute:"constitution",amount:1,expected_unspent:prev.unspent_points,expected_allocated:prev.attributes.constitution};
 p.cmd(intent);p.cmd(intent,false);v=p.state();
 assert.equal(v.progression.attributes.constitution,prev.attributes.constitution+1);
 assert.equal(v.progression.unspent_points,prev.unspent_points-1);
 assert(v.progression.derived.max_hp>prev.derived.max_hp);
 console.log("PASS actual potential UI availability -> real breakthrough -> CAS command -> dynamic capacity and stale replay rejected");
}
// When the same actual engine includes storage authority, test true container
// target and recovery. Standalone loot-only engine does not claim storage QA.
g=await open();s=g.state();
if(s.storage){
 const artifact=s.storage.artifact;
 assert(artifact&&s.storage.can_drop);
 cmd("drop_storage");s=g.state();
 assert.equal(s.storage.artifact,null);assert(s.storage.last_drop);
 target=localGroundTarget(s);assert(target&&target.kind==="loot");
 assert.equal(target.object.id,s.storage.last_drop.drop_id);
 assert(target.object.payload.containers.some(c=>c.id===artifact.id));
 assert(describeLoot(target.object.payload,s.item_catalog).includes("Túi"));
 cmd("pickup_loot",{drop_id:target.object.id});s=g.state();
 assert.equal(s.storage.artifact.id,artifact.id);assert(!s.storage.last_drop);
 cmd("pickup_loot",{drop_id:target.object.id},false);
 assert.equal(s.storage.can_buy,false);
 walk(519,281);walk(504,281);walk(504,218);
 s=g.state();assert(s.storage.can_buy);
 const ring=s.storage.offers.find(o=>o.kind==="ring");assert(ring?.can_buy);
 cmd("buy_storage",{kind:ring.kind});
 assert.equal(g.state().storage.artifact.capacity,ring.capacity);
 console.log("PASS actual storage UI target/drop/reclaim once and validated trader upgrade/capacity");
}
