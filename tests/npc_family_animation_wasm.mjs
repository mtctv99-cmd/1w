// Real family/household Rust WASM snapshots and actual shipped generated
// manifest. No fabricated NPC states; this is action-selection and asset
// coverage validation, not a browser draw/visual acceptance test. Household
// directory is ONLY for coverage across physical rooms; actual rendering
// membership is tested separately in npc_scene_client_wasm_e2e.mjs.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {npcActionCandidates,measuredNpcSpeed}=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/npc-animation.js',import.meta.url)).toString('base64'));
const m=JSON.parse(fs.readFileSync(new URL('../web/assets/npc-animations/manifest.json',import.meta.url)));
assert.equal(Object.keys(m.variants).length,9);
assert(process.argv[2],'pass actual household+interior engine');
const {instance}=await WebAssembly.instantiate(fs.readFileSync(process.argv[2]),{});
const e=instance.exports,decoder=new TextDecoder(),encoder=new TextEncoder(),read=n=>JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,payload=''){
 const b=encoder.encode(payload),p=b.length?e.web_alloc(b.length):0;
 try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}
 finally{if(b.length)e.web_release(p,b.length);}
}
call(e.web_init);
const initial=read(e.web_state());
const townResidents=s=>s.village_life.residents.filter(n=>n.id.startsWith("town_"));
assert.equal(townResidents(initial).length,8);
const exactTown = {
 town_lam_tam:'adult-male-villager',town_lam_yen:'adult-female-cook',town_lam_vy:'child-female',
 town_moc_nhi:'adult-female-herbalist',town_chau_son:'adult-male-guard',town_chau_nam:'infant-male',
 town_han_du:'elder-male',town_ly_minh:'youth-male-apprentice',
};
for(const n of townResidents(initial))assert.equal(n.appearance_id,exactTown[n.id]);
const previous=new Map(),seenActions=new Set(),seenTasks=new Set(),seenAge=new Set(),seenSex=new Set();
let samples=0, infantSamples=0, carryingWalks=0, carryingIdle=0;
for(let i=0;i<2500;i++){
 e.web_tick(.2);
 const s=read(e.web_state()), list=townResidents(s);
 assert.equal(list.length,8);
 for(const n of list){
  const sample={x:n.x,y:n.y,time:s.time,world_id:n.world_id};
  const prior=previous.get(n.id);previous.set(n.id,sample);
  const sameScene=prior?.world_id===n.world_id;
  const speed=prior&&sameScene?measuredNpcSpeed(prior,sample):0;
  const moving=!!prior&&sameScene&&Math.hypot(n.x-prior.x,n.y-prior.y)/.2>2;
  const key=m.appearance_aliases[n.appearance_id]||n.appearance_id,variant=m.variants[key];
  assert(variant,'missing exact authored appearance '+n.appearance_id);
  seenAge.add(n.age_group);seenSex.add(n.sex);seenTasks.add(n.task);
  const carrier=list.find(p=>p.id===n.carried_by&&p.world_id===n.world_id), carrying=list.some(p=>p.carried_by===n.id&&p.world_id===n.world_id);
  if(n.age_group==='infant'){
    assert(carrier,'dependent has actual caregiver');
    assert.deepEqual([n.x,n.y],[carrier.x,carrier.y]);
    const candidates=npcActionCandidates({role:n.role,appearanceId:n.appearance_id,ageGroup:n.age_group,task:n.task,activity:n.activity,job:n.job,speed,moving,carried:true,talking:false});
    assert.deepEqual(candidates,['carried']);assert(variant.animations.carried[carrier.facing]);infantSamples++;
    continue;
  }
  assert(!n.carried_by);
  const candidates=npcActionCandidates({role:n.role,appearanceId:n.appearance_id,ageGroup:n.age_group,task:n.task,activity:n.activity,job:n.job,speed,moving,carrying,talking:false});
  assert(!candidates.includes('jump')&&!candidates.includes('attack'));
  if(n.age_group==='elder')assert(!candidates.includes('run'));
  const action=candidates.find(a=>variant.animations[a]?.[n.facing] ||
     ((!moving||(carrying&&a==='feeding'))&&a!=='idle'&&variant.animations[a]?.down));
  assert(action,'no authored compatible clip '+n.id+' '+n.facing+' '+candidates.join('/'));
  if(carrying){
   if(moving&&n.task!=='feeding'){assert.equal(action,'carry_walk');carryingWalks++;}
   else {assert(['carry_idle','feeding'].includes(action));carryingIdle++;}
  }
  if(n.age_group==='child')assert(!action.startsWith('work'),'student must not perform adult labor');
  seenActions.add(action);samples++;
 }
}
assert.equal(infantSamples,2500);assert(carryingWalks>0&&carryingIdle>0);
assert.deepEqual([...seenAge].sort(),['adult','child','elder','infant','youth']);
assert.deepEqual([...seenSex].sort(),['female','male']);
for(const task of ['tending_crop','harvesting','cooking_meal','feeding','playing','learning'])assert(seenTasks.has(task),task);
for(const action of ['work_farm','work_harvest','work_cook','feeding','play','learn','carry_walk','carry_idle','rest'])assert(seenActions.has(action),action);
console.log(JSON.stringify({actualWasm:true,exactTown:8,samples,infantSamples,carryingWalks,carryingIdle,seenAge:[...seenAge],seenSex:[...seenSex],seenActions:[...seenActions],seenTasks:[...seenTasks]}));
