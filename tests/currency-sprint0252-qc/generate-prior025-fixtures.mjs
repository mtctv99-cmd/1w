// Actual prior Alpha 0.25 engine restore of genuine earlier earned saves,
// followed by actual engine web_save. No injected or synthetic positive fields.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const [wasm,oldDir,gearDir,out]=process.argv.slice(2);
assert(wasm&&oldDir&&gearDir&&out);const raw=fs.readFileSync(wasm);assert.equal(createHash('sha256').update(raw).digest('hex'),'52115bf6ca72aad2c67918f233eeb86403606e6d22b9cd35f615021404119e8d');
fs.mkdirSync(out,{recursive:true});
for(const [dir,names] of [[oldDir,['fresh','unarmed','all-five','ring','space','horse','flight','female']],[gearDir,['all-equipped','full-belt-return','death-equipment']]]){
  for(const name of names){
    const {instance}=await WebAssembly.instantiate(raw,{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
    const bytes=enc.encode(fs.readFileSync(dir+'/'+name+'.json','utf8')),p=e.web_alloc(bytes.length);
    const read=n=>dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n));
    try{new Uint8Array(e.memory.buffer,p,bytes.length).set(bytes);const init=JSON.parse(read(e.web_init(p,bytes.length)));assert.notEqual(init.ok,false,init.error);assert.equal(init.player.equipment_layout_version,1);}
    finally{e.web_release(p,bytes.length)}
    const saved=read(e.web_save());assert.equal(JSON.parse(saved).player.equipment_layout_version,1);fs.writeFileSync(out+'/'+name+'.json',saved);
    console.log('PASS actual prior Alpha 0.25 saved',name);
  }
}
