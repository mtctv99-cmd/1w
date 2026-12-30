// Verify exact authoritative historical town geometry from the genuine compiled Alpha0.2 artifact.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const binary=fs.readFileSync(process.argv[2]);
const capture=JSON.parse(fs.readFileSync(new URL('../content/migrations/legacy_alpha02_town.json',import.meta.url)));
assert.equal(crypto.createHash('sha256').update(binary).digest('hex'),capture.engine_sha256);
const {instance}=await WebAssembly.instantiate(binary,{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function command(c){const b=enc.encode(JSON.stringify(c)),p=e.web_alloc(b.length);new Uint8Array(e.memory.buffer,p,b.length).set(b);try{const r=read(e.web_command(p,b.length));assert(r.ok,r.error);return r.state;}finally{e.web_release(p,b.length)}}
read(e.web_init(0,0));
assert.deepEqual(read(e.web_world()),capture.world);
if(process.argv[3]){
 const walk=(x,y)=>{for(let i=0;i<500;i++){const p=read(e.web_state()).player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<=.25){command({type:'input',dx:0,dy:0});return;}command({type:'input',dx,dy});e.web_tick(Math.min(.1,d/(92+p.realm*7)));}assert.fail('historical actual walk blocked')};
 walk(519,281);walk(264,281);walk(264,83);command({type:'save'});const save=read(e.web_save());assert(Math.hypot(save.player.x-264,save.player.y-83)<1);assert(save.zone_states.thanh_khe_thon.mobs.some(m=>m.id==='boar'));fs.writeFileSync(process.argv[3],JSON.stringify(save));
}
console.log('PASS exact historical engine SHA and actual world payload, optional genuine early fixture');
