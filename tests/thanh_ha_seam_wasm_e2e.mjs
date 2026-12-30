// Genuine previously released and candidate engines: no injected coordinates or items.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const [candidate,prior]=process.argv.slice(2);assert(candidate&&prior,'candidate and prior WASM required');
const enc=new TextEncoder(),dec=new TextDecoder();
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const NW='thanh_khe_tay_bac_lo',TH='thanh_ha_tran',origin=[-3328,-135];
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(f,s='')=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(f(p,b.length));}finally{if(p)e.web_release(p,b.length);}};
 const res=call(e.web_init,save);assert(res.player,JSON.stringify(res));
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:d=>e.web_tick(d),cmd(type,args={},ok=true){const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state;}};
}
let g=await open(prior);
const S=()=>g.state(),gp=()=>S().exterior.player_global,local=()=>[S().player.x,S().player.y];
const d=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
let steps=0, crossings=[];
function walk(x,y,global=false,sprint=false){
 for(let i=0;i<3000;i++){
  const s=S(),p=global?s.exterior.player_global:local(),dx=x-p[0],dy=y-p[1],dist=Math.hypot(dx,dy);
  if(dist<.3){g.cmd('input',{dx:0,dy:0,sprint:false});return;}
  // 92 px/s base, terrain only slows. For final tiny step cap dt by nominal
  // maximum; avoid oscillating at path turns.
  const max=(92+s.player.realm*7)*(sprint?1.45:1),dt=Math.min(.08,dist/max);
  g.cmd('input',{dx,dy,sprint});g.tick(dt);
  const t=S(),q=global?t.exterior.player_global:local();
  assert(d(t.exterior?.player_global??[t.player.x,t.player.y],s.exterior?.player_global??[s.player.x,s.player.y])<=max*dt+.08,'teleport / excessive velocity');
  if(t.world_id!==s.world_id)crossings.push([s.world_id,t.world_id,s.exterior.player_global,t.exterior.player_global]);
  steps++;
 }
 assert.fail('walk stuck to '+x+','+y+' from '+JSON.stringify({world:S().world_id,local:local(),global:gp()}));
}
const route=pts=>pts.forEach(p=>walk(...p));
route([[519,281],[20,281]]);walk(-56,281,true);
route([[1072,416],[896,390],[720,385],[608,385],[568,354],[544,300],[352,248],[64,224],[20,224]]);
walk(-1320,89,true);assert.equal(S().world_id,NW);
route([[960,224],[768,192],[608,154],[416,122],[192,96],[64,96]]);
const previousSave=g.save(),oldPlayer=S().player,oldResidents=S().village_life.residents;
assert.equal(previousSave.world_id,NW);
g=await open(candidate,JSON.stringify(previousSave));
assert.deepEqual(S().player,oldPlayer);
for(const old of oldResidents)assert.deepEqual(S().village_life.residents.find(n=>n.id===old.id),old);
assert.deepEqual(g.save().quest_progress,previousSave.quest_progress);
assert.equal(S().player.equipment_layout_version,2);
assert.equal(S().equipment.slots.length,22);
assert(!S().sprint.active);
console.log('PASS actual prior save at Northwest terminal, exact player/old NPC/quest state preserved');
walk(20,96);g.cmd('interact',{},false);
const before=S().player;
walk(-2328,-39,true,true);assert.equal(S().world_id,TH);
assert.deepEqual(S().exterior.origin_px,origin);
assert.deepEqual(g.world().macro_position,[6100,3940]);
assert.equal(S().chunk_interest.zone_id,TH);
assert(S().exterior.visible_zones.some(z=>z.zone_id===NW));
for(const key of ['inventory','equipment_instances','gear_slots','cultivation','learned_skills','profession_xp','storage'])assert.deepEqual(S().player[key],before[key],key);
const here=g.save();g=await open(candidate,JSON.stringify(here));
assert.deepEqual(S().player,here.player);assert(!S().sprint.active);assert.equal(S().world_id,TH);
console.log('PASS real sprint crossing continuous seam and exact new-owner save/reload');
walk(-2284,-39,true);assert.equal(S().world_id,NW);
walk(-2328,-39,true);assert.equal(S().world_id,TH);
console.log('PASS reciprocal no-F seamless walk; crossing evidence',JSON.stringify(crossings.slice(-3)));
g.cmd('learn_profession',{profession_id:'smithing',source_kind:'poi',source_id:'thanh_ha_forge_blacksmith_00'},false);
route([[896,96],[768,72],[640,72],[512,112],[416,144],[320,144],[224,144],[224,269]]);
g.cmd('learn_profession',{profession_id:'commerce',source_kind:'poi',source_id:'thanh_ha_market_trade'});
const coins=S().player.spirit_stones;assert.equal(S().storage.slot_runs.find(x=>x.item_id==='spirit_stone').quantity,coins);
g.cmd('trade',{action:'buy_pill'});
assert.equal(S().player.spirit_stones,coins-5);assert.equal(S().storage.slot_runs.find(x=>x.item_id==='spirit_stone').quantity,coins-5);
route([[224,342],[224,552],[440,552]]);g.cmd('interact');assert.equal(S().world_id,'thanh_ha_forge_ground');
walk(76,125);
g.cmd('learn_profession',{profession_id:'smithing',source_kind:'poi',source_id:'thanh_ha_forge_blacksmith_00'});
g.cmd('learn_profession',{profession_id:'mining',source_kind:'poi',source_id:'thanh_ha_forge_blacksmith_00'});
assert(Object.hasOwn(S().player.profession_xp,'smithing'));assert(Object.hasOwn(S().player.profession_xp,'commerce'));
console.log('PASS actual market physical coin spend, commerce lesson, real paired forge room smithing/mining lesson and remote rejection');
console.log(JSON.stringify({candidate_sha256:sha(candidate),prior_sha256:sha(prior),steps,crossings:crossings.length}));
