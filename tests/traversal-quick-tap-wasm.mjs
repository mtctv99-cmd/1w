import fs from 'node:fs';import assert from 'node:assert/strict';
const wasm=process.argv[2];assert(wasm);
const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{});
const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
function read(n){return JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)))}
function call(fn,value){const b=enc.encode(value),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
call(e.web_init,'');
const state=()=>read(e.web_state()),command=c=>call(e.web_command,JSON.stringify(c));
const {QuickTap}=await import('data:text/javascript;base64,'+fs.readFileSync(new URL('../web/quick-tap.js',import.meta.url)).toString('base64'));
const initial=state();const option=initial.item_catalog.filter(i=>i.quick_action==='use_item');
assert.deepEqual(option.map(i=>i.id),['pill']);
assert(initial.player.inventory.pill>0);assert(initial.traversal.options.length===2);
const owner=initial.world_id,view='390x780';const tap=new QuickTap();
const confirm=()=>{if(tap.commit(11,owner,view,140))assert(command({type:'use_item',item:'pill'}).ok)};
tap.start(11,10,100,owner,view,100);tap.move(11,10,145);tap.release(11,10,145);confirm();
assert.equal(state().player.inventory.pill,initial.player.inventory.pill,'swipe does not consume');
tap.start(11,10,100,owner,view,100);tap.cancel(11);confirm();assert.equal(state().player.inventory.pill,initial.player.inventory.pill);
tap.start(11,10,100,owner,view,100);tap.release(11,10,100);assert(!tap.commit(11,owner,'780x390',130));
tap.start(11,10,100,owner,view,100);tap.release(11,10,100);assert(!tap.commit(11,'other-scene',view,130));
tap.start(11,10,100,owner,view,100);assert(!tap.start(12,10,100,owner,view,100));tap.release(12,10,100);assert(!tap.commit(12,owner,view,130));
tap.start(11,10,100,owner,view,100);tap.release(11,11,100);confirm();confirm();
assert.equal(state().player.inventory.pill,initial.player.inventory.pill-1,'one deliberate tap consumes exactly one real pill');
console.log('PASS actual WASM catalog/traversal and real pill use through quick-tap gate; swipe/cancel/scene/rotation/foreign pointer and duplicate never consume; browser physical input not claimed');
