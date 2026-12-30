// Actual compiled WASM and an actual pre-layout-v1 saved game. Deliberate
// malformed/future inputs are negative tests only, not gameplay evidence.
import fs from 'node:fs';import assert from 'node:assert/strict';
const wasm=process.argv[2],oldFile=process.argv[3];assert(wasm&&oldFile,'actual compiled wasm + actual legacy revision0 save JSON');
const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(b.length)e.web_release(p,b.length);}}
const old=JSON.parse(fs.readFileSync(oldFile,'utf8'));
assert.equal(old.village_layout_revision??0,0,'use an actual pre-layout-v1 save fixture, not a current-layout save');
assert(old.player.technique_mastery_version>0,'fixture must be post-Alpha0.2, so the historical geometry fallback cannot apply');
assert.equal(old.world_id,'thanh_khe_thon','use a genuine legacy town save, so current recovery stays in the same scene');
const init=call(e.web_init,JSON.stringify(old));assert(init.player&&!init.error);
const saved=read(e.web_save());assert.equal(saved.village_layout_revision,1);
const reject=bad=>{const result=call(e.web_init,bad);assert.equal(result.ok,false);assert(result.error.includes('giữ nguyên'));assert.deepEqual(read(e.web_save()),saved);};
reject(JSON.stringify({...old,village_layout_revision:999}));
// 264,83 was valid only in genuine pre-NPC Alpha0.2. It is invalid in
// both the later source geometry and current target geometry. The old data
// cannot be mapped from a known source point and must remain untouched.
for(const [x,y] of [[264,83],[-1,-1],[1000000,1000000]]){
 const bad=structuredClone(old);bad.world_id='thanh_khe_thon';bad.player.x=x;bad.player.y=y;reject(JSON.stringify(bad));
}
reject('{broken');
console.log('PASS actual WASM fails closed on unsupported/malformed/invalid legacy coordinates; prior initialized game and saved state unchanged.');

// Current layout saves don't use the old-scene migration. The generic safe
// spawn fallback recovers blocked or out-of-bounds current player coordinates.
// This is a deliberate existing policy, not a migration of legacy records.
// Only the position and traversal-active flag may change, never possessions,
// XP, quests, equipment, NPC state, world clock, cooldowns or loot.
const baseline=call(e.web_init,JSON.stringify(saved));assert(baseline.player&&!baseline.error);
const modern=read(e.web_save());
const townFresh=call(e.web_init,'');assert.equal(townFresh.world_id,'thanh_khe_thon');
const spawn=[townFresh.player.x,townFresh.player.y];
for(const [x,y] of [[264,83],[500,100],[-1,-1],[1000000,1000000]]){
 const bad=structuredClone(modern);bad.world_id='thanh_khe_thon';bad.player.x=x;bad.player.y=y;
 const recovered=call(e.web_init,JSON.stringify(bad));assert(recovered.player&&!recovered.error);
 assert.equal(recovered.world_id,bad.world_id);assert.deepEqual([recovered.player.x,recovered.player.y],spawn);
 const after=read(e.web_save()),expected=structuredClone(bad);[expected.player.x,expected.player.y]=spawn;
 // Traversal activity is explicitly cleared in spawn recovery.
 expected.player.traversal.active=false;
 assert.deepEqual(after,expected,'safe recovery must preserve all other durable save fields');
 const once=call(e.web_init,JSON.stringify(after));assert(once.player&&!once.error);assert.deepEqual(read(e.web_save()),after,'recovery idempotence');
}
console.log('PASS actual current-layout invalid-position spawn recovery is same-scene, preserves all other durable save fields, and reload is idempotent.');
