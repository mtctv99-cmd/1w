// Exact Alpha 0.25.1 WASM generates real prior physical-capacity fixtures.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const [wasm,full10,full80,all22,output]=process.argv.slice(2);
const raw=fs.readFileSync(wasm);assert.equal(createHash('sha256').update(raw).digest('hex'),'98a841e8940c547b7e49f3bc5fc55dd9dde0e215fd27f82d1b9c195b9dbe2a62');fs.mkdirSync(output,{recursive:true});
async function open(save){const {instance}=await WebAssembly.instantiate(raw,{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n));
 const call=(fn,s)=>{const b=enc.encode(s),p=e.web_alloc(b.length);try{new Uint8Array(e.memory.buffer,p,b.length).set(b);return JSON.parse(read(fn(p,b.length)))}finally{e.web_release(p,b.length)}};
 const init=call(e.web_init,fs.readFileSync(save,'utf8'));assert.notEqual(init.ok,false,init.error);assert.equal(init.player.equipment_layout_version,2);
 return{state:()=>JSON.parse(read(e.web_state())),cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state},save:()=>read(e.web_save())};}
for(const [name,file] of [['full10',full10],['full80',full80],['all22',all22]]){
 const g=await open(file);const s=g.state();assert.equal(s.storage.capacity_revision,1);fs.writeFileSync(output+'/'+name+'.json',g.save());console.log('PASS actual prior save',name,s.storage.used_slots,s.player.spirit_stones);
 if(name==='full10'){
  const old=g.state();const d=g.cmd({type:'drop_storage'});assert.equal(d.player.spirit_stones,old.player.spirit_stones);
  assert.equal(d.storage.artifact,null);fs.writeFileSync(output+'/legacy-sealed-overfull.json',g.save());
  console.log('PASS actual old full10 pouch sealed preserving wallet',d.storage.last_drop);
 }
}
