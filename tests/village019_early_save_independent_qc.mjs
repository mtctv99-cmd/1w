// Actual old Alpha 0.2 and final rebuilt village engine. No manipulated old
// save positions; historical fixture is emitted by real WASM commands.
import fs from 'node:fs';import assert from 'node:assert/strict';
const [oldFile,newFile,saveOut]=process.argv.slice(2);
async function open(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 function read(n){return JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)))}
 function call(f,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(f(p,b.length))}finally{if(p)e.web_release(p,b.length)}}
 const initial=call(e.web_init,save);
 return {initial,state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,JSON.stringify(c)+': '+r.error);return r.state}}
}
const cold=await open(oldFile);assert(cold.initial.player&&cold.state().mobs.some(m=>m.id==='boar'));
const coldSave=cold.save();
assert.equal(coldSave.player.x,519);assert.equal(coldSave.player.y,359);
function expectPreserved(prior,next){
 assert(next.initial.player,next.initial.error);
 const actual=next.save();assert.equal(actual.world_id,prior.world_id);assert.equal(actual.village_layout_revision,1);
 for(const k of ['name','hp','qi','stamina','cultivation','realm','sword_xp','roots','aptitude','spirit_stones','inventory','sword_rank','alive'])assert.deepEqual(actual.player[k],prior.player[k],k);
 for(const [k,v] of Object.entries(prior.cooldowns))assert.equal(actual.cooldowns[k],v,'cooldown '+k);
 if(prior.zone_states[prior.world_id])for(const [k,v] of Object.entries(prior.zone_states[prior.world_id].resource_timers))assert.equal(actual.zone_states[actual.world_id].resource_timers[k],v,'timer '+k);
 assert(!actual.zone_states.thanh_khe_thon.mobs.some(m=>m.id==='boar'),'historical retired town-only mob must not be reintroduced');
 return actual
}
let next=await open(newFile,JSON.stringify(coldSave)),actual=expectPreserved(coldSave,next);
const coldPos=[next.state().player.x,next.state().player.y];assert(Math.hypot(coldPos[0]-519,coldPos[1]-359)<=50,'cold spawn same nearby bank');
next=await open(newFile,JSON.stringify(actual));assert.deepEqual([next.state().player.x,next.state().player.y],coldPos);
const old=await open(oldFile);for(let i=0;i<22;i++){old.cmd({type:'input',dx:1,dy:0});old.tick(.1)}
old.cmd({type:'input',dx:0,dy:0});const mob=old.state().mobs.find(m=>m.id==='dummy');
old.cmd({type:'skill',slot:'q',x:mob.x,y:mob.y});
old.cmd({type:'meditate',active:true});for(let i=0;i<110;i++)old.tick(.1);old.cmd({type:'breakthrough'});
const progressed=old.save();assert(progressed.player.realm>0&&progressed.player.sword_xp>0);
if(saveOut)fs.writeFileSync(saveOut,JSON.stringify(progressed));
next=await open(newFile,JSON.stringify(progressed));actual=expectPreserved(progressed,next);
const moved=[actual.player.x,actual.player.y];assert(moved[0]>old.world().river.x+old.world().river.width,'same bank');
const resumed=await open(newFile,JSON.stringify(actual));assert.deepEqual([resumed.state().player.x,resumed.state().player.y],moved);
assert.equal(resumed.state().player.realm,progressed.player.realm);
console.log('PASS genuine Alpha0.2 cold and progressed saves; old', [progressed.player.x,progressed.player.y], 'new',moved,'realm',progressed.player.realm,'swordXP',progressed.player.sword_xp,'preserved exact stats/inventory/cooldowns and idempotent revision; cold',coldPos);
