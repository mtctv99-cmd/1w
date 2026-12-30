import {legacySkillSave,awaitElder} from './legacy_skill_fixture.mjs';
// Actual compiled Rust snapshots and real client cooldown projection. No local
// timer, mocked response or fabricated save; browser layout tested separately.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {SkillCooldown} from '../web/skill-cooldown.js';
const file=process.argv[2];assert(file,'Actual engine required');
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}}if(!save)save=await legacySkillSave();call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd:(c,ok=true)=>{const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state}};
}
function walk(g,x,y){for(let i=0;i<1500;i++){const p=g.state().player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.3){g.cmd({type:'input',dx:0,dy:0});return;}g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/g.state().traversal.speed_px_per_second));}assert.fail('real elder route blocked');}
let checked=0;
for(const [slot,key,aim] of [['strike','strike',{mode:'direction',dx:1,dy:0}],['kick','kick',{mode:'direction',dx:1,dy:0}],['q','slash',{mode:'direction',dx:1,dy:0}],['e','guard',undefined],['r','burst',undefined],['x','wind',{mode:'direction',dx:1,dy:0}]]){
 const g=await open(),t=new SkillCooldown();
 if(['r','x'].includes(slot)){assert(!t.sample(g.state().cooldowns[key]||0,1,false).visible);walk(g,519,440);walk(g,537,450);awaitElder(g,slot);g.cmd({type:'learn_skill',skill:slot,source_id:'town_han_du'});}
 const row=g.state().techniques.find(r=>r.slot===slot&&(r.weapon_id==='sword'||r.weapon_id===null));
 assert(row,slot);const duration=row.cooldown_seconds;
 t.sample(g.state().cooldowns[key]||0,duration,true);
 const s=g.cmd({type:'cast',slot,...(aim?{aim}:{})});
 assert(s.cooldowns[key]>0,slot);let prev=1.00001;
 for(let i=0;i<250;i++){
  const rem=g.state().cooldowns[key]||0,f=t.sample(rem,duration,true);
  if(rem<=.0001){assert(!f.visible);assert.equal(f.text,'');break;}
  assert(f.visible&&f.fraction<=prev+.00001&&f.fraction>0);prev=f.fraction;
  assert(Number(f.text)>0);assert.equal(f.text,rem>1?String(Math.ceil(rem-.0001)):Math.max(.1,Math.ceil((rem-.0001)*10)/10).toFixed(1));
  assert(!t.sample(rem,duration,false).visible,'actual cooldown hidden when unavailable');checked++;
  g.tick(.05);
 }
 assert(!t.sample(g.state().cooldowns[key]||0,duration,true).visible,'actual cooldown reached zero');
}
console.log('PASS six actual Rust attack/skill cooldowns and '+checked+' authoritative snapshot display samples; learned/hidden state and real zero readiness');
for(const [holdSecs,expected] of [[0,.8],[.75,1.3]]){
 const g=await open(),t=new SkillCooldown();t.sample(g.state().cooldowns.dodge||0,1.3,true,true);
 g.cmd({type:'dodge_begin',dx:1,dy:0});
 for(let x=0;x<holdSecs-1e-5;x+=.05)g.tick(.05);
 assert(g.state().dodge_charge.charging);
 assert(!t.sample(g.state().cooldowns.dodge||0,1.3,true,true,true).visible,'charge is not cooldown');
 const s=g.cmd({type:'dodge_release',dx:1,dy:0});assert(Math.abs(s.cooldowns.dodge-expected)<.001);
 let f=t.sample(s.cooldowns.dodge,1.3,true,true);assert.equal(f.fraction,1,'actual variable recovery starts fully masked');
 g.tick(.1);f=t.sample(g.state().cooldowns.dodge,1.3,true,true);assert(Math.abs(f.fraction-(expected-.1)/expected)<.001);
 const saved=await open(JSON.stringify(g.save())),loaded=new SkillCooldown();const actual=saved.state().cooldowns.dodge;
 f=loaded.sample(actual,1.3,true,true);assert(Math.abs(f.fraction-actual/1.3)<.001,'reload never fabricates initial duration');
}
console.log('PASS real tap .8/charged 1.3s cooldown fractions, actual charge separation and real mid-cooldown save/reload');
