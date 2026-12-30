import fs from 'node:fs';import assert from 'node:assert/strict';
const[wasm,dir]=process.argv.slice(2),raw=fs.readFileSync(wasm),enc=new TextEncoder(),dec=new TextDecoder();
async function open(f){const {instance}=await WebAssembly.instantiate(raw,{});const e=instance.exports;const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(p)e.web_release(p,b.length)}}let init=call(e.web_init,fs.readFileSync(dir+'/'+f+'.json','utf8'));assert.notEqual(init.ok,false);return {state:()=>read(e.web_state()),tick:t=>e.web_tick(t),cmd(type,extra){let r=call(e.web_command,JSON.stringify({type,...extra}));assert(r.ok,r.error);return r.state},save:()=>read(e.web_save())}}
let g=await open('road-trained'),s=g.cmd('equip_weapon',{weapon:'unarmed'});assert(s.player.equipped_weapon==='unarmed');assert(s.player.learned_skills.includes('q'));fs.writeFileSync(dir+'/unarmed.json',JSON.stringify(g.save()));
g=await open('road-fresh');s=g.cmd('set_appearance',{preset_id:'female_adult_sage',expected_preset_id:'male_adult_van_du'});assert(s.player.appearance.preset_id==='female_adult_sage');fs.writeFileSync(dir+'/female.json',JSON.stringify(g.save()));console.log('PASS actual unarmed and appearance saves');

function walk(g,x,y){for(let i=0;i<1800;i++){let st=g.state(),p=st.player,dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);if(d<.25){g.cmd('input',{dx:0,dy:0});return;}g.cmd('input',{dx,dy});g.tick(Math.min(.1,d/st.traversal.speed_px_per_second));}assert.fail('blocked actual path '+x+','+y)}
function wait(g,t){for(let i=0;i<Math.ceil(t*10);i++)g.tick(.1)}
g=await open('road-fresh');walk(g,952,281);walk(g,952,384);for(let i=0;i<3;i++){if(i)wait(g,19);g.cmd('interact');}
walk(g,952,281);walk(g,504,281);walk(g,504,218);for(let i=0;i<3;i++)g.cmd('trade',{action:'sell_herb'});s=g.cmd('buy_storage',{kind:'space'});assert.equal(s.storage.slot_capacity,80);assert.equal(s.storage.artifact.bound,true);fs.writeFileSync(dir+'/space.json',JSON.stringify(g.save()));console.log('PASS actual earned bound 80-slot space');
g=await open('road-fresh');walk(g,936,280);walk(g,936,216);walk(g,959,180);
for(let i=0;i<4;i++){g.cmd('interact');if(i!==3)wait(g,18.1);}
walk(g,936,216);walk(g,936,280);walk(g,900,267);walk(g,908,247);walk(g,908,200);g.cmd('learn_profession',{profession_id:'smithing',source_kind:'poi',source_id:'forge_npc'});
for(let realm=1;realm<=2;realm++){g.cmd('meditate',{active:true});for(let i=0;i<1200&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);g.cmd('breakthrough');assert.equal(g.state().player.realm,realm);}
s=g.cmd('craft',{recipe:'flying_sword'});assert.equal(s.player.inventory.flying_sword,1);save();
function save(){fs.writeFileSync(dir+'/flight.json',JSON.stringify(g.save()));console.log('PASS actual earned flying sword, ready select from drawer')}
