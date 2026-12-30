// Exercise the same client action selector against actual Rust NPC snapshots,
// not simulated API responses. Browser sprite draw must still be verified.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const animation = await import('data:text/javascript;base64,' +
  fs.readFileSync(new URL('../web/npc-animation.js', import.meta.url)).toString('base64'));
const { measuredNpcSpeed, npcActionCandidates } = animation;
assert(process.argv[2], 'Provide the current actual Rust engine.wasm');
const {instance} = await WebAssembly.instantiate(fs.readFileSync(process.argv[2]), {});
const e = instance.exports, decoder = new TextDecoder(), encoder = new TextEncoder();
const read = n => JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer, e.web_result_ptr(), n)));
const call = (f, payload) => {
  const data = encoder.encode(payload || ''), p = data.length ? e.web_alloc(data.length) : 0;
  try {
    if(data.length) new Uint8Array(e.memory.buffer,p,data.length).set(data);
    return read(f(p,data.length));
  } finally { if(data.length) e.web_release(p,data.length); }
};
call(e.web_init, '');
let s=read(e.web_state());
let roles = new Set(), actions = new Set(), measuredWalks=0, stationaryActions=0;
const previous = new Map(s.npcs.map(n=>[n.id,{x:n.x,y:n.y,time:s.time}]));
assert(s.npcs.length===4, 'starting zone has real resident NPCs');
for(let tick=0;tick<20*240;tick++){
  e.web_tick(.05);
  if(tick%2) continue;
  s=read(e.web_state());
  for(const n of s.npcs){
    roles.add(n.role);
    const sample = {x:n.x,y:n.y,time:s.time};
    const prior=previous.get(n.id);
    previous.set(n.id,sample);
    if(!prior)continue;
    const speed=measuredNpcSpeed(prior,sample);
    const moving=Math.hypot(n.x-prior.x,n.y-prior.y)>0.15;
    const states=npcActionCandidates({speed,moving,activity:n.activity,role:n.role,talking:false});
    actions.add(states[0]);
    assert(!states.includes('jump')&&!states.includes('attack'),'no false combat or jump');
    if(moving){
      assert(states[0]==='walk' || states[0]==='run');
      assert(speed<48,'current real NPC speeds are walking only');
      measuredWalks++;
    } else{
      assert(!states.includes('walk')&&!states.includes('run'),'stationary sprite has no gait');
      stationaryActions++;
    }
  }
}
assert.deepEqual([...roles].sort(), ['guard','herbalist','villager','wanderer']);
for(const action of ['walk','idle','work_guard','work_gather','work_trade','rest','sleep','cultivate']){
  assert(actions.has(action), 'actual NPC day saw '+action);
}
assert(measuredWalks>100 && stationaryActions>100);
console.log(JSON.stringify({actualWasm:true, roles:[...roles], primaryActions:[...actions], measuredWalks, stationaryActions}));
