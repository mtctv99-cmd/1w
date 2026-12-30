// Actual native-compiled-domain WASM exports, real zone data and commands.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const file=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
async function open(wasm,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(wasm),{});
 const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;
  try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}
  finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:d=>e.web_tick(d)};
}
function cmd(g,c){const r=g.cmd(c);assert(r.ok,r.error);return r.state}
function wait(g,s){while(s>0.0001){const dt=Math.min(.10,s);g.tick(dt);s-=dt}}
function walk(g,x,y){
 for(let i=0;i<1500;i++){
  const p=g.state().exterior.player_global,dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
  if(d<.2){cmd(g,{type:'input',dx:0,dy:0});return}
  cmd(g,{type:'input',dx,dy});g.tick(Math.min(.1,d/92));
 }
 assert.fail('real walk blocked '+x+','+y);
}

let g=await open(file),s=g.state();
assert.equal(s.player.equipped_weapon,'sword');
walk(g,519,281);walk(g,775,281);walk(g,774,360);
s=g.state();
const dummy=s.mobs.find(m=>m.id==='dummy');
const row=(s,slot)=>s.techniques?.find(t=>t.slot===slot&&(slot==="kick"?t.weapon_id===null:t.weapon_id==="unarmed"));
const beforeKick=row(s,'kick');assert(beforeKick&&beforeKick.available&&beforeKick.learned);
const prevStamina=s.player.stamina;
s=cmd(g,{type:'kick',x:dummy.x,y:dummy.y});
assert.equal(s.player.equipped_weapon,'sword','kick must not unequip weapon');
assert.equal(s.player.stamina,prevStamina-beforeKick.cost);
assert(s.effects.some(f=>f.kind==='kick'),'actual armed kick effect');
assert(s.mobs.find(m=>m.id==='dummy').hp<dummy.hp,'actual armed kick hit');
assert(row(s,'kick').mastery_xp>beforeKick.mastery_xp);
assert(!g.cmd({type:'kick',x:dummy.x,y:dummy.y}).ok,'kick respects cooldown');
wait(g,1);
s=cmd(g,{type:'equip_weapon',weapon:'unarmed'});assert.equal(s.player.equipped_weapon,'unarmed');
assert(!g.cmd({type:'skill',slot:'q',x:dummy.x,y:dummy.y}).ok);
const punchRow=row(s,'punch')||row(s,'strike');assert(punchRow);
s=cmd(g,{type:'strike',x:dummy.x,y:dummy.y});
assert(s.effects.some(f=>f.kind==='punch'));
assert((row(s,'punch')||row(s,'strike')).mastery_xp>punchRow.mastery_xp);
wait(g,1);
const kickRow=row(g.state(),'kick');
s=cmd(g,{type:'kick',x:dummy.x,y:dummy.y});
assert(s.effects.some(f=>f.kind==='kick'));
assert(row(s,'kick').mastery_xp>kickRow.mastery_xp);
wait(g,1);
const before=s.player;
s=cmd(g,{type:'dodge',dx:-1,dy:0});
assert(s.effects.some(f=>f.kind==='dodge'));
assert(s.player.stamina<before.stamina+10);
assert(!g.cmd({type:'dodge',dx:-1,dy:0}).ok);
console.log('PASS actual armed and unarmed kick share technique and cooldown, punch unarmed, Q denied without weapon, real dash and stamina');
