/** Migration E2E: use a real prior build to generate the old save, then load in the current build.
 * node tests/legacy_save_e2e.mjs /path/to/previous-build/engine.wasm [wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm]
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const oldPath=process.argv[2];
const newPath=process.argv[3]||path.join(root,'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm');
assert(oldPath,'Provide original prior engine binary; never fabricate legacy save data');
async function openEngine(file,prior=''){
  const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
  const e=instance.exports;
  function read(n){return JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));}
  function call(fn,data=''){
    const bytes=new TextEncoder().encode(data),p=bytes.length?e.web_alloc(bytes.length):0;
    try{if(bytes.length)new Uint8Array(e.memory.buffer,p,bytes.length).set(bytes);return read(fn(p,bytes.length));}
    finally{if(bytes.length)e.web_release(p,bytes.length);}
  }
  const initial=call(e.web_init,prior);
  return {
    initial,
    state:()=>read(e.web_state()),
    world:()=>read(e.web_world()),
    save:()=>read(e.web_save()),
    cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state;},
    tick(dt){e.web_tick(dt);}
  };
}
const old=await openEngine(oldPath);
assert.equal(old.world().id,'thanh_khe_thon');
for(let i=0;i<22;i++){old.cmd({type:'input',dx:1,dy:0});old.tick(.1);}
old.cmd({type:'input',dx:0,dy:0});
const mob=old.state().mobs.find(m=>m.id==='dummy');
old.cmd({type:'skill',slot:'q',x:mob.x,y:mob.y});
old.cmd({type:'meditate',active:true});
for(let i=0;i<110;i++)old.tick(.1);
old.cmd({type:'breakthrough'});
old.cmd({type:'save'});
const actualLegacy=old.save(),oldPlayer=actualLegacy.player;
assert(!('world_id' in actualLegacy),'the provided old engine must predate multi-zone saves');
assert(oldPlayer.realm>0 && oldPlayer.sword_xp>0,'legacy engine progressed using real gameplay');
const updated=await openEngine(newPath,JSON.stringify(actualLegacy));
const newState=updated.state(),newPlayer=newState.player;
assert.equal(updated.world().id,'thanh_khe_thon');
assert.equal(newState.world_id,'thanh_khe_thon');
for(const key of ['name','x','y','realm','cultivation','sword_xp','spirit_stones','inventory'])assert.deepEqual(newPlayer[key],oldPlayer[key],`legacy ${key} preserved`);
assert.equal(updated.save().world_id,'thanh_khe_thon','resave uses the new save schema');
console.log(`PASS real prior-WASM migration: ${newState.realm_name}, sword XP ${newPlayer.sword_xp}, coordinates (${newPlayer.x.toFixed(1)},${newPlayer.y.toFixed(1)}) retained, town assigned`);
