// Independent missed-render lifecycle test: all observations are genuine WASM snapshots.
// Deliberately do NOT feed intermediate actual dead/inactive snapshots to clock.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {pathToFileURL} from 'node:url';
const [repo,wasm]=process.argv.slice(2);assert(repo&&wasm);
const {BoarAnimationClock}=await import(pathToFileURL(path.resolve(repo,'web/boar-animation.js')).href);
const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
function read(n){return JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)))}
function call(fn,t=''){const b=enc.encode(t),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
call(e.web_init);
const state=()=>read(e.web_state()),id='field_boar_river',mob=()=>state().mobs.find(m=>m.id===id);
let now=0;function tick(d){e.web_tick(d);now+=d*1000;}
function cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;}
function walk(x,y,global=false){for(let i=0;i<1500;i++){let s=state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){cmd({type:'input',dx:0,dy:0});return}cmd({type:'input',dx,dy});tick(Math.min(.075,d/s.traversal.speed_px_per_second));}assert.fail('real path blocked');}
function wait(t){while(t>.0001){let d=Math.min(.05,t);tick(d);t-=d}}
function firstAttack(generation){
 for(let i=0;i<350;i++){const m=mob();if(m?.hp>0&&m.visual.generation>generation&&m.visual.attack_seq>0&&m.visual.attack_remaining>.25)return m;tick(.05);}
 assert.fail('actual new-life attack did not occur');
}
walk(519,281);walk(990,281);walk(1096,281,true);walk(660,416);
let m=mob();cmd({type:'dodge',dx:m.x-state().player.x,dy:m.y-state().player.y});tick(.05);wait(1.25);
const old=mob();assert(old.visual.attack_seq>=2&&old.visual.attack_hit&&old.visual.attack_remaining>0);
const clock=new BoarAnimationClock();let pose=clock.sample(id,old.visual,true,true,now);assert.equal(pose.action,'attack');
const oldGen=old.visual.generation;
for(let i=0;i<5&&mob().hp>0;i++){
 m=mob();cmd({type:'skill',slot:'q',x:m.x,y:m.y});if(mob().hp>0)wait(1.45);
}
assert.equal(mob().hp,0);assert(state().corpses.some(c=>c.mob_id===id));
const newLife=firstAttack(oldGen);assert(newLife.visual.generation>oldGen);assert(newLife.visual.attack_seq<=old.visual.attack_seq);
pose=clock.sample(id,newLife.visual,true,true,now);assert.equal(pose.action,'attack');assert.equal(pose.attackSeq,newLife.visual.attack_seq);assert.equal(pose.attackHit,newLife.visual.attack_hit);
const stale=clock.sample(id,old.visual,true,true,now+15);assert.deepEqual(stale,clock.sample(id,newLife.visual,true,true,now+15),'late prior life cannot replace current pose');
const again=clock.sample(id,newLife.visual,true,true,now+1000);assert(!['attack','hurt'].includes(again.action),'same stale payload cannot extend presentation');
console.log('PASS actual skipped-death snapshots: new life generation, fresh lower sequence, rejected late old life, no replay');
// Clear by actual exit/reactivation is not necessary: preserve old track and
// deliberately omit neighboring/inactive snapshots, then return to field.
const beforeOwner=newLife.visual.generation;
walk(160,416);walk(955,281,true);assert.equal(state().world_id,'thanh_khe_thon');
walk(990,281);walk(1096,281,true);walk(660,416);
const afterOwner=firstAttack(beforeOwner);assert(afterOwner.visual.generation>beforeOwner);
const newPose=clock.sample(id,afterOwner.visual,true,true,now);assert.equal(newPose.action,'attack');assert.equal(newPose.attackSeq,afterOwner.visual.attack_seq);
console.log('PASS actual skipped-owner snapshots: new generation after seamless return renders real attack');
