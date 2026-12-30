// Actual compiled engine and authored NPC schedules; no edited game state.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const [engine,prior,out]=process.argv.slice(2);assert(engine&&prior&&out);fs.mkdirSync(out,{recursive:true});
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text='')=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert.notEqual(init.ok,false,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error??JSON.stringify(c));return r.state}};
}
let g=await open(engine),s=()=>g.state(),cmd=(type,extra={})=>g.cmd({type,...extra});
function wait(sec){for(let i=0;i<Math.ceil(sec*10);i++)g.tick(.1)}
function walk(x,y){for(let i=0;i<1600;i++){const p=s().player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.3){cmd('input',{dx:0,dy:0});return}cmd('input',{dx,dy});g.tick(Math.min(.1,d/s().traversal.speed_px_per_second));}assert.fail('blocked actual path');}
function save(name){fs.writeFileSync(out+'/'+name+'.json',JSON.stringify(g.save()));}
walk(519,281);walk(936,281);for(let i=0;i<160&&!s().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn);i++)wait(.25);
assert(s().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn));assert.deepEqual(s().player.learned_skills,[]);save('guard');
g=await open(engine);walk(519,440);walk(537,450);for(let i=0;i<200&&!s().skill_lessons.some(l=>l.skill==='r'&&l.can_learn);i++)wait(.25);
assert(s().skill_lessons.some(l=>l.skill==='r'&&l.can_learn));save('elder');
g=await open(engine);walk(519,281);walk(775,281);walk(775,360);
for(let i=0;i<10;i++){while(!s().mobs.find(m=>m.id==='dummy'&&m.hp>0))wait(.5);cmd('strike',{x:796,y:360});wait(.5);}
assert(s().techniques.find(t=>t.id==='weapon:sword:strike').mastery_rank===2);save('trained');
g=await open(prior);cmd('learn_skill',{skill:'r'});cmd('learn_skill',{skill:'x'});assert(g.save().player.learned_skills.includes('q'));save('old-five');
g=await open(engine,JSON.stringify(g.save()));cmd('equip_weapon',{weapon:'unarmed'});assert(g.save().player.learned_skills.includes('q'));save('old-five-unarmed');
console.log('PASS genuine 0.24 guard, elder, trained strike and actual previous all-learned fixture');
