// True current/previous compiled Rust WASM, actual input/tick/learn/cast/save.
// No edited save, position injection, or fake XP used for successful progression.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [current,previous,fixturePath]=process.argv.slice(2);assert(current&&previous);
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text='')=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert.notEqual(init.ok,false,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error??JSON.stringify(c));return r.state}};
}
let g=await open(current),s=()=>g.state(),cmd=(type,extra={},ok=true)=>g.cmd({type,...extra},ok);
function wait(sec){for(let i=0;i<Math.ceil(sec*10);i++)g.tick(.1)}
function walk(x,y){for(let i=0;i<1600;i++){const p=s().player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.3){cmd('input',{dx:0,dy:0});return}cmd('input',{dx,dy});g.tick(Math.min(.1,d/s().traversal.speed_px_per_second));}assert.fail('blocked real path to '+x+','+y);}
function lesson(skill,source_id,ok=true){return cmd('learn_skill',{skill,source_id},ok)}
const technique=id=>s().techniques.find(x=>x.id===id);
assert.deepEqual(s().player.learned_skills,[]);assert.equal(s().player.skill_learning_version,1);
assert.deepEqual(Object.keys(s().cast_targets),['strike']);assert.equal(s().skill_lessons.length,11);
assert.equal(technique('skill:kick').learned,false);assert.equal(technique('weapon:sword:q').learned,false);
const before=s();for(const slot of ['q','e','r','x','kick']){
 cmd('cast',{slot,aim:{mode:'direction',dx:1,dy:0}},false);
 if(slot!=='kick')cmd('skill',{slot,x:600,y:359},false);
}
cmd('kick',{x:600,y:359},false);lesson('q','town_chau_son',false);lesson('r','town_chau_son',false);lesson('r','town_han_du',false);cmd('learn_skill',{skill:'q'},false);
assert.equal(s().player.qi,before.player.qi);assert.equal(s().player.stamina,before.player.stamina);assert.equal(s().player.spirit_stones,before.player.spirit_stones);assert.deepEqual(s().player.skill_mastery,{});
g=await open(current,JSON.stringify(g.save()));assert.deepEqual(s().player.learned_skills,[]);
cmd('dodge',{dx:1,dy:0});wait(1);assert.deepEqual(s().player.learned_skills,[]);
walk(519,359);walk(519,281);walk(775,281);walk(775,360);
const cult=s().player.cultivation,initialXp=technique('weapon:sword:strike').mastery_xp;
for(let i=0;i<10;i++){while(!s().mobs.find(m=>m.id==='dummy'&&m.hp>0))wait(.5);cmd('strike',{x:796,y:360});wait(.5);}
assert(technique('weapon:sword:strike').mastery_xp>=initialXp+20);assert.equal(technique('weapon:sword:strike').mastery_rank,2);assert.equal(technique('weapon:sword:strike').mastery_progress_xp,technique('weapon:sword:strike').mastery_xp%20);assert.equal(technique('skill:punch').mastery_xp,0);assert.equal(s().player.cultivation,cult);
cmd('equip_weapon',{weapon:'unarmed'});cmd('strike',{x:796,y:360});assert.equal(technique('skill:punch').mastery_xp,2);cmd('equip_weapon',{weapon:'sword'});
console.log('PASS fresh two default actions, every direct/aimed locked cast denied and no XP, exact basic mastery rank/progress and weapon/unarmed independence');
// Walk actual early-day roads and wait for the guard's existing job at east gate.
g=await open(current);walk(519,281);walk(936,281);for(let i=0;i<160&&!s().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn);i++)wait(.25);
assert(s().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn));
const coins=s().player.spirit_stones;for(const id of ['q','e','kick']){lesson(id,'town_chau_son');assert(s().player.learned_skills.includes(id));assert.equal(s().player.skill_mastery[id],0);}
lesson('q','town_chau_son',false);lesson('r','town_chau_son',false);assert.equal(s().player.spirit_stones,coins);
g=await open(current,JSON.stringify(g.save()));assert.deepEqual(s().player.learned_skills,['e','kick','q']);assert.equal(s().skill_lessons.filter(l=>l.skill==='kick').length,0);
cmd('cast',{slot:'e'});wait(3);cmd('kick',{x:900,y:281});wait(1);cmd('skill',{slot:'q',x:900,y:281});wait(1);
console.log('PASS real guard job position, Q/E/kick zero-cost study, duplicate/wrong source rejection, durable zero progression and actual casts');
// Elder goes to actual cultivation pavilion [537,472] at hour 9.5.
g=await open(current);walk(519,440);walk(537,450);
for(let i=0;i<200&&!s().skill_lessons.some(l=>l.skill==='r'&&l.can_learn);i++)wait(.25);
assert(s().skill_lessons.some(l=>l.skill==='r'&&l.can_learn),'actual elder reached at pavilion');
const elderCoins=s().player.spirit_stones;for(const id of ['r','x'])lesson(id,'town_han_du');
assert.equal(s().player.spirit_stones,elderCoins-4);assert.deepEqual(s().player.learned_skills,['r','x']);assert.deepEqual(s().player.skill_mastery,{r:0,x:0});
g=await open(current,JSON.stringify(g.save()));assert.deepEqual(s().player.learned_skills,['r','x']);
console.log('PASS actual elder teaches R/X fee once and learned-zero survives reload');
// Actual predecessor produced the old global Q/E, ordinary kick and paid R/X.
g=await open(previous);cmd('learn_skill',{skill:'r'});cmd('learn_skill',{skill:'x'});const old=g.save();if(fixturePath)fs.writeFileSync(fixturePath,JSON.stringify(old));assert(old.player.learned_skills.includes('q')&&old.player.learned_skills.includes('e'));
g=await open(current,JSON.stringify(old));assert.deepEqual(s().player.learned_skills,[...new Set([...old.player.learned_skills,'kick'])].sort());assert.deepEqual(s().player.skill_mastery,old.player.skill_mastery);assert.deepEqual(s().player.technique_mastery,old.player.technique_mastery);assert.deepEqual(s().player.inventory,old.player.inventory);assert.equal(s().player.spirit_stones,old.player.spirit_stones);
g=await open(current,JSON.stringify(g.save()));assert.equal(s().player.skill_learning_version,1);assert.equal(s().player.learned_skills.length,5);
console.log('PASS genuine old engine migration all unlocked and historical kick retained, exact old mastery, inventory and wallet');
