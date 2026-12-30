// Actual compiled Rust WASM, not a mocked API. Optional prior artifact for migration.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const wasm=process.argv[2];assert(wasm);
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text='')=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert(init.ok!==false,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(type,extra={},ok=true){const r=call(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,JSON.stringify({type,extra,error:r.error}));return r.state;}};
}
let g=await open(wasm),s=g.state();
const run=s=>s.storage.slot_runs.find(r=>r.item_id==='spirit_stone');
assert.equal(s.storage.capacity_revision,2);assert.equal(s.storage.slot_capacity,10);assert.equal(s.storage.used_slots,2);assert.equal(s.storage.used_weight_grams,1310);
assert.equal(s.player.spirit_stones,12);assert.equal(s.player.inventory.spirit_stone,undefined);
assert.deepEqual(run(s),{item_id:'spirit_stone',quantity:12,stack_limit:100,occupied_slots:1,unit_weight_grams:5});
s=g.cmd('drop_item',{item_id:'spirit_stone',quantity:12});assert.equal(s.player.spirit_stones,0);assert.equal(run(s),undefined);assert.equal(s.storage.used_slots,1);assert.equal(s.storage.used_weight_grams,1250);
let d=s.ground_loot.find(x=>x.payload.stacks.spirit_stone===12);assert(d);
s=g.cmd('pickup_loot',{drop_id:d.id});assert.equal(s.player.spirit_stones,12);assert.equal(s.storage.used_slots,2);g.cmd('pickup_loot',{drop_id:d.id},false);
s=g.cmd('drop_storage');assert.equal(s.player.spirit_stones,0);assert.equal(run(s),undefined);
d=s.ground_loot.find(x=>x.payload.containers.some(c=>c.contents.spirit_stone===12));assert(d);
assert.equal(d.payload.containers[0].payload_revision,2);
s=g.cmd('pickup_loot',{drop_id:d.id});assert.equal(s.player.spirit_stones,12);assert.equal(s.storage.used_slots,2);
assert.equal(g.save().inventory_revision,2);
g=await open(wasm,JSON.stringify(g.save()));assert.equal(g.state().player.spirit_stones,12);assert.equal(g.state().storage.used_slots,2);
if(process.argv[3]){
 const old=await open(process.argv[3]),raw=old.save();assert.equal(raw.inventory_revision,1);
 const migrated=await open(wasm,JSON.stringify(raw));assert.equal(migrated.state().player.spirit_stones,raw.player.spirit_stones);
 assert.equal(migrated.save().inventory_revision,2);assert.equal(migrated.state().storage.used_slots,old.state().storage.used_slots+1);
 assert.equal(migrated.state().storage.used_weight_grams,old.state().storage.used_weight_grams+60);
 assert.deepEqual(migrated.state().player.inventory,old.state().player.inventory);
}
console.log('PASS actual WASM physical currency, drop/pickup, sealed storage, migration roundtrip');
