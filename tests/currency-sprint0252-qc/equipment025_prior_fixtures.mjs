import fs from 'node:fs';import assert from 'node:assert/strict';
const [engine,out]=process.argv.slice(2);assert(engine&&out);
const bytes=fs.readFileSync(engine),enc=new TextEncoder(),dec=new TextDecoder();fs.mkdirSync(out,{recursive:true});
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(bytes,{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,s='')=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}};
 const init=call(e.web_init,save);assert.notEqual(init.ok,false,init.error);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(type,extra={}){const r=call(e.web_command,JSON.stringify({type,...extra}));assert(r.ok,r.error??type);return r.state}};
}
let g=await open(),s=()=>g.state(),cmd=(type,extra={})=>g.cmd(type,extra);
function wait(sec){for(let i=0;i<Math.ceil(sec*10);i++)g.tick(.1)}
function walk(x,y){for(let i=0;i<1600;i++){const p=s().player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.3){cmd('input',{dx:0,dy:0});return}cmd('input',{dx,dy});g.tick(Math.min(.1,d/s().traversal.speed_px_per_second));}assert.fail('blocked actual path '+x+','+y);}
const summary=[];
function save(name){const a=s();cmd('save');fs.writeFileSync(out+'/'+name+'.json',JSON.stringify(g.save()));summary.push({name,xy:[a.player.x,a.player.y],learned:a.player.learned_skills,weapon:a.player.equipped_weapon,slot:a.storage.used_slots,capacity:a.storage.slot_capacity,weight:a.storage.used_weight_grams,mount:a.traversal.selected,mode:a.traversal.mode,stones:a.player.spirit_stones});}
save('fresh');
walk(519,281);save('road-fresh');
walk(936,281);for(let i=0;i<160&&!s().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn);i++)wait(.25);
assert(s().skill_lessons.some(l=>l.skill==='q'&&l.source_id==='town_chau_son'&&l.can_learn));save('guard');
for(const skill of ['kick','q','e'])cmd('learn_skill',{skill,source_id:'town_chau_son'});
assert.deepEqual([...s().player.learned_skills].sort(),['e','kick','q']);save('guard-trained');
walk(519,281);walk(519,440);walk(537,450);
for(let i=0;i<200&&!s().skill_lessons.some(l=>l.skill==='r'&&l.can_learn);i++)wait(.25);
assert(s().skill_lessons.some(l=>l.skill==='r'&&l.can_learn));
for(const skill of ['r','x'])cmd('learn_skill',{skill,source_id:'town_han_du'});
assert.deepEqual([...s().player.learned_skills].sort(),['e','kick','q','r','x']);save('all-five');
walk(519,440);walk(519,281);save('road-trained');
g=await open();walk(519,281);walk(500,234);save('trader');
cmd('trade',{action:'buy_horse'});cmd('equip_mount',{mount:'horse'});walk(519,281);
assert.equal(s().traversal.selected,'horse');assert.equal(s().player.spirit_stones,4);save('horse')
g=await open();walk(519,281);walk(500,234);cmd('buy_storage',{kind:'ring'});save('ring');
fs.writeFileSync(out+'/index.json',JSON.stringify(summary,null,2));console.log(JSON.stringify(summary,null,2));
