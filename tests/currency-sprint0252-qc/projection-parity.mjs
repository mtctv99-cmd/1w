// Deep independent parity of pure preview flags to authoritative commands.
// Source states were all earned from the real engine; each branch reloads
// same exact save before executing actual candidate command. No mocks.
import fs from 'node:fs';import assert from 'node:assert/strict';
const [wasm,...saves]=process.argv.slice(2);assert(wasm&&saves.length);
const module=await WebAssembly.compile(fs.readFileSync(wasm));
const enc=new TextEncoder(),dec=new TextDecoder();
async function open(raw){const instance=await WebAssembly.instantiate(module,{});const e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,raw){const bytes=enc.encode(raw),p=bytes.length?e.web_alloc(bytes.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,bytes.length).set(bytes);return read(fn(p,bytes.length))}finally{if(p)e.web_release(p,bytes.length)}}
 const init=call(e.web_init,raw);assert.notEqual(init.ok,false,init.error);
 return {state:()=>read(e.web_state()),exec:c=>call(e.web_command,JSON.stringify(c))}
}
let checks=0;for(const path of saves){const raw=fs.readFileSync(path,'utf8');const g=await open(raw);const e=g.state().equipment;let tested=0;
 let actions=[];for(const s of e.slots){actions.push([{type:'unequip_gear',slot:s.id},s.can_unequip]);for(const c of s.compatible_instances)actions.push([{type:'equip_gear',slot:s.id,instance_id:c.id},c.can_equip]);}
 for(const o of e.offers)actions.push([{type:'buy_gear',item_id:o.item_id},o.can_buy]);
 for(const [action,expected] of actions){const branch=await open(raw),r=branch.exec(action);assert.equal(r.ok,expected,JSON.stringify({path,action,expected,error:r.error}));tested++;}
 console.log('PASS projection equals actual commands',path,tested);checks+=tested;
}
console.log('PASS TOTAL',checks,'actual command branches');
