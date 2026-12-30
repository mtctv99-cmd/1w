// Actual previous and candidate Rust WASM. All old saves from real commands,
// all travel through actual input; no edited positions, clocks or inventories.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const candidate=process.argv[2], prior=process.argv[3];
assert(candidate&&prior,'candidate and released0.20 WASM files required');
const enc=new TextEncoder(), dec=new TextDecoder();
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const Z='thanh_khe_tay_bac_lo',R=Z+'_guest_ground',G='tay_bac_watchman',H='tay_bac_watch_household';
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}), e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(f,s='')=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(f(p,b.length));}finally{if(p)e.web_release(p,b.length);}};
 const res=call(e.web_init,save);assert(res.player,JSON.stringify(res));
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:d=>e.web_tick(d),
   cmd(type,args={},ok=true){const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state;}};
}
let old=await open(prior),g=old;
const S=()=>g.state(), global=s=>s.exterior.player_global;
function walk(x,y,isGlobal=false){
 for(let i=0;i<2600;i++){
  const s=S(),p=isGlobal?global(s):[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.35){g.cmd('input',{dx:0,dy:0});return;}
  const speed=s.traversal.speed_px_per_second,dt=Math.min(.08,d/speed);
  g.cmd('input',{dx,dy});g.tick(dt);
  const q=isGlobal?global(S()):[S().player.x,S().player.y];
  assert(Math.hypot(q[0]-p[0],q[1]-p[1])<=speed*dt+1.6,'no teleport on actual route');
 }
 assert.fail('walk stuck to '+x+','+y+' from '+JSON.stringify(S().player));
}
const route=pts=>pts.forEach(p=>walk(...p));
function stay(sec){while(sec>1e-6){const d=Math.min(sec,.05);g.tick(d);sec-=d;}}
const pos=s=>[s.player.x,s.player.y], pcount=(s,k)=>s.player.inventory[k]??0;
const guard=s=>s.village_life.residents.find(n=>n.id===G);
function stripEconomy(e){let a=structuredClone(e);delete a.pantries[H];return a;}
function oldParity(a,b){
 assert.deepEqual(a.village_life.residents.filter(n=>n.id!==G),b.village_life.residents,'existing residents unchanged exactly');
 assert.deepEqual(a.village_life.households.filter(n=>n.id!==H),b.village_life.households,'existing household views unchanged exactly');
 assert.deepEqual(stripEconomy(a.village_life.economy),b.village_life.economy,'existing food/remedy ledgers unchanged exactly');
}
route([[519,281],[20,281]]);walk(-56,281,true);
assert.equal(S().world_id,'thanh_khe_tay_lo');
route([[1072,416],[896,390],[720,385],[608,385],[568,354],[544,300],[352,248],[64,224]]);
const original=old.save();old=await open(prior,JSON.stringify(original));g=await open(candidate,JSON.stringify(original));
assert.deepEqual(S().player,old.state().player);assert.deepEqual(S().quest_progress??g.save().quest_progress,original.quest_progress);
assert.equal(S().world_id,'thanh_khe_tay_lo');
oldParity(S(),old.state());
const oldGuardStart=guard(S());assert(oldGuardStart&&oldGuardStart.household_id===H);
assert.equal(S().village_life.households.find(h=>h.id===H).pantry_meals,0);
let indoor=0,outdoor=0,work=0,market=0,rest=0,moving=0,blocked=0,transitions=0,checks=0,last=null;
for(let i=0;i<9600;i++){
 old.tick(.05);g.tick(.05);
 if(i%4!==0&&i!==9599)continue;
 const a=S(),b=old.state();oldParity(a,b);checks++;
 const n=guard(a);assert(n);
 assert([R,Z].includes(n.world_id),'guard never travels to old village');
 assert.equal(n.carried_grain,0);assert.equal(n.carried_meals,0);assert.equal(n.carried_herbs,0);
 assert.equal(a.village_life.households.find(h=>h.id===H).pantry_meals,0);
 if(n.world_id===R){indoor++;assert(n.indoors);}else{outdoor++;assert(!n.indoors);}
 if(n.task==='guarding')work++;if(n.task==='visiting_market')market++;
 if(n.task==='resting'||n.task==='sleeping')rest++;if(n.moving)moving++;
 if(n.activity==='blocked')blocked++;
 if(last&&n.world_id!==last){transitions++;}
 last=n.world_id;
}
assert(indoor&&outdoor&&work&&market&&rest&&moving&&transitions>=2&&blocked===0,JSON.stringify({indoor,outdoor,work,market,rest,moving,transitions,blocked}));
console.log('PASS actual 2-day new guard natural indoor/outdoor schedule; existing old0.20 village economy+residents exactly identical on',checks,'snapshots',JSON.stringify({indoor,outdoor,work,market,rest,moving,transitions,blocked}));
const guardSave=g.save();const guardBefore=guard(S());g=await open(candidate,JSON.stringify(guardSave));
const guardAfter=guard(S());
assert.equal(guardAfter.world_id,guardBefore.world_id);
assert.deepEqual([guardAfter.x,guardAfter.y],[guardBefore.x,guardBefore.y]);
assert.deepEqual(g.save().player,guardSave.player);
assert.deepEqual(g.save().quest_progress,guardSave.quest_progress);
walk(20,224);g.cmd('interact',{},false);walk(-1320,89,true);
assert.equal(S().world_id,Z);
assert.deepEqual(g.world().macro_position,[6300,4100]);assert.equal(g.world().elevation.water.length,0);
route([[960,224],[768,192],[608,154],[608,208],[608,240],[624,264],[624,344]]);
const trader=g.world().pois.find(p=>p.id==='tay_bac_road_trader');assert.deepEqual([trader.x,trader.y],[644,344]);
const beforeTrade=S().player;
g.cmd('trade',{action:'buy_pill'});assert.equal(S().player.spirit_stones,beforeTrade.spirit_stones-5);assert.equal(pcount(S(),'pill'),(beforeTrade.inventory.pill??0)+1);
// Follow a dry route to one real herb and then trade this item back.
route([[624,424],[504,424],[504,469],[400,469],[390,380],[390,335],[335,335]]);
const herb=pcount(S(),'herb'),cult=S().player.cultivation;
g.cmd('interact');assert.equal(pcount(S(),'herb'),herb+1);assert.equal(S().player.cultivation,cult);
g.cmd('interact',{},false);assert(S().resource_timers.tay_bac_herb_west_grove>0);
const harvested=g.save(),timer=S().resource_timers.tay_bac_herb_west_grove;
g=await open(candidate,JSON.stringify(harvested));
assert.equal(pcount(S(),'herb'),herb+1);assert.equal(S().resource_timers.tay_bac_herb_west_grove,timer);
g.cmd('trade',{action:'sell_herb'},false);
route([[390,335],[390,380],[400,469],[504,469],[504,424],[624,424],[624,344]]);
const cash=S().player.spirit_stones;g.cmd('trade',{action:'sell_herb'});
assert.equal(pcount(S(),'herb'),herb);assert.equal(S().player.spirit_stones,cash+3);
console.log('PASS actual trader buy/sell and resource cooldown/reload, remote sale rejected, no cultivation gain');
route([[624,424],[504,424],[504,415]]);
g.cmd('interact');assert.equal(S().world_id,R);assert.deepEqual(pos(S()),[96,85]);assert.equal(S().elevation.ground_z_px,50);
assert.deepEqual(g.world().interior.floor_bounds,[16,32,160,112]);
route([[73,85],[73,116],[43,116]]);
const beforeCult=S().player.cultivation;g.cmd('interact');assert(S().player.resting);stay(1.5);
assert.equal(S().player.cultivation,beforeCult);g.cmd('interact');
route([[43,129],[149,129],[149,116]]);
g.cmd('interact');assert(S().player.resting);stay(1.5);assert.equal(S().player.cultivation,beforeCult);g.cmd('interact');
const roomSave=g.save();g=await open(candidate,JSON.stringify(roomSave));
assert.equal(S().world_id,R);assert.deepEqual(S().player,roomSave.player);assert.equal(S().elevation.ground_z_px,50);
route([[149,129],[96,129],[96,137]]);g.cmd('interact');assert.equal(S().world_id,Z);assert.deepEqual(pos(S()),[504,417]);
console.log('PASS actual proportional room both beds/rest, no cultivation, exact save and reciprocal exit');
console.log(JSON.stringify({candidate_sha256:sha(candidate),prior_sha256:sha(prior),old_parity_checks:checks,guard:{indoor,outdoor,work,market,rest,moving,transitions,blocked}}));
