// Live active-scene animation regression. Since Alpha 0.7, 8 town residents
// (incl. infant/caregiver, child, elder) replace the original 4 adult NPCs.
// Use actual scene snapshots and never treat indoor relocations as gait.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const {measuredNpcSpeed,npcActionCandidates}=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/npc-animation.js',import.meta.url)).toString('base64'));
assert(process.argv[2],'pass actual combined WASM');
const {instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{});
const e=instance.exports,read=n=>JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
e.web_init(0,0);
let state=read(e.web_state());
assert.equal(state.npcs.length,8,'actual approved Alpha0.7 town roster');
let previous=new Map(),actions=new Set(),roles=new Set(),walks=0,stationary=0,infants=0;
for(let i=0;i<20*240;i++){
 e.web_tick(.05);if(i%2)continue;
 state=read(e.web_state());const present=new Set(state.npcs.map(n=>n.id));
 for(const id of previous.keys())if(!present.has(id))previous.delete(id);
 for(const n of state.npcs){
  roles.add(n.role);
  const sample={x:n.x,y:n.y,time:state.time},prior=previous.get(n.id);
  previous.set(n.id,sample);if(!prior)continue;
  const speed=measuredNpcSpeed(prior,sample),moving=speed>2;
  const carrying=state.npcs.some(p=>p.carried_by===n.id&&p.world_id===n.world_id);
  const cand=npcActionCandidates({speed,moving,activity:n.activity,role:n.role,talking:false,ageGroup:n.age_group,job:n.job,task:n.task,carried:!!n.carried_by,carrying});
  assert(!cand.includes('jump')&&!cand.includes('attack'));
  if(n.age_group==='infant'){
   assert.deepEqual(cand,['carried']);infants++;continue;
  }
  if(n.age_group==='child')assert(!cand.some(a=>a.startsWith('work_')));
  if(n.age_group==='elder')assert(!cand.includes('run'));
  if(moving&&!(carrying&&n.task==='feeding')){
   assert(['walk','run','carry_walk'].includes(cand[0]));walks++;
  }else{
   assert(!cand.includes('walk')&&!cand.includes('run'));stationary++;
  }
  actions.add(cand[0]);
 }
}
assert(walks>100&&stationary>100&&infants>100);
// Rest can occur entirely inside hidden rooms; the family/scene suites
// separately assert actual indoor rest. Here require observed scene gait.
assert(actions.has('walk')&&actions.has('carry_walk'), [...actions].join(','));
console.log('PASS actual active-scene NPC action selector',JSON.stringify({walks,stationary,infants,roles:[...roles],actions:[...actions]}));
