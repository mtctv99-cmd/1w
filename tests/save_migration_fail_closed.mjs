// Actual compiled WASM and old real save fixture. Deliberate malformed/future
// revision inputs are negative tests only (not fabricated gameplay evidence).
import fs from 'node:fs';import assert from 'node:assert/strict';
const wasm=process.argv[2],oldFile=process.argv[3];assert(wasm&&oldFile,'actual compiled wasm + old real save json');const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(b.length)e.web_release(p,b.length);}}
const old=fs.readFileSync(oldFile,'utf8'),init=call(e.web_init,old);assert(init.player&&!init.error);const saved=read(e.web_save());
const invalid={...JSON.parse(old),village_layout_revision:999};const denied=call(e.web_init,JSON.stringify(invalid));assert.equal(denied.ok,false);assert(denied.error.includes('giữ nguyên'));assert.deepEqual(read(e.web_save()),saved);
// Deliberately malformed modern legacy save: 264,83 was valid only in
// genuine pre-NPC Alpha0.2. The modern schema must not activate that fallback.
const badPosition=JSON.parse(old);badPosition.world_id='thanh_khe_thon';badPosition.player.x=264;badPosition.player.y=83;
const rejectedPosition=call(e.web_init,JSON.stringify(badPosition));
assert.equal(rejectedPosition.ok,false);assert(rejectedPosition.error.includes('giữ nguyên'));assert.deepEqual(read(e.web_save()),saved);
const malformed=call(e.web_init,'{broken');assert.equal(malformed.ok,false);assert.deepEqual(read(e.web_save()),saved);console.log('PASS actual WASM fails closed on unsupported/malformed/modern invalid coordinate save; prior initialized game unchanged, real save preserved.');
