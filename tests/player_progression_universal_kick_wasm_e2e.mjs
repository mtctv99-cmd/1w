import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Combined progression + universal kick contract; final engine, no mocks.
import assert from 'node:assert/strict';
import fs from 'node:fs';
const file=process.argv[2];assert(file,'Pass actual combined WASM');
async function open(save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports;
 const read=n=>JSON.parse(new TextDecoder().decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=new TextEncoder().encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 if(!save)save=await legacySkillSave();
 call(e.web_init,save);
 return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error??JSON.stringify(c));return r.state}};
}
let g=await open();const row=id=>g.state().techniques.find(r=>r.id===id);
assert.equal(row('skill:punch').resource,'stamina');assert.equal(row('skill:punch').cost,4);assert.equal(row('skill:kick').cost,9);assert.equal(row('skill:kick').weapon_id,null,'kick is a universal technique');
g.cmd({type:'meditate',active:true});for(let i=0;i<1000&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);g.cmd({type:'breakthrough'});
g.cmd({type:'allocate_potential',attribute:'strength',amount:2,expected_unspent:5,expected_allocated:0});g.cmd({type:'allocate_potential',attribute:'insight',amount:2,expected_unspent:3,expected_allocated:0});
function walk(tx,ty){for(let i=0;i<1400;i++){const p=g.state().player,dx=tx-p.x,dy=ty-p.y,d=Math.hypot(dx,dy);if(d<.3){g.cmd({type:'input',dx:0,dy:0});return};g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/(92+p.realm*7)))}assert.fail('blocked')}
walk(519,281);walk(775,281);walk(775,360);
const hp=g.state().mobs.find(m=>m.id==='dummy').hp,qi=g.state().player.qi,stamina=g.state().player.stamina,tu=g.state().player.cultivation;
assert.equal(g.state().player.equipped_weapon,'sword');
g.cmd({type:'kick',x:796,y:360});assert.equal(g.state().mobs.find(m=>m.id==='dummy').hp,hp-18);assert.equal(g.state().player.stamina,stamina-9);assert.equal(g.state().player.qi,qi);assert.equal(row('skill:kick').mastery_xp,3);assert.equal(row('skill:punch').mastery_xp,0);assert.equal(g.state().player.weapon_xp.sword,0);
for(let i=0;i<7;i++)g.tick(.1);
g.cmd({type:'equip_weapon',weapon:'unarmed'});const s=g.state().player.stamina;
g.cmd({type:'strike',x:796,y:360});assert.equal(g.state().mobs.find(m=>m.id==='dummy').hp,hp-18-14);assert.equal(g.state().player.stamina,s-4);assert.equal(row('skill:punch').mastery_xp,3);
for(let i=0;i<4;i++)g.tick(.1);g.cmd({type:'kick',x:796,y:360});assert.equal(g.state().mobs.find(m=>m.id==='dummy').hp,hp-18-14-18);
assert.equal(row('skill:kick').mastery_xp,6);assert.equal(row('skill:punch').mastery_xp,3);assert.equal(row('weapon:sword:strike').mastery_xp,0);assert.equal(g.state().player.weapon_xp.sword,0);assert.equal(g.state().player.cultivation,tu);assert.equal(g.state().progression.unspent_points,1);
g=await open(JSON.stringify(g.save()));assert.equal(row('skill:punch').mastery_xp,3);assert.equal(row('skill:kick').mastery_xp,6);assert.equal(g.state().player.equipped_weapon,'unarmed');assert.equal(g.state().progression.unspent_points,1);
console.log('PASS actual final universal kick progression: equipped sword and unarmed use same independent kick XP, true stamina costs, strength/insight, save, no weapon XP/tu vi/potential');
