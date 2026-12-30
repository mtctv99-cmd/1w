import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Actual WASM command/scene authority, no mock or edited saves.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const engine=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const previous=process.argv[3];
async function open(path=engine,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{});
 const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 if(!save&&path===engine)save=await legacySkillSave();
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:d=>e.web_tick(d)};
}
function cmd(g,c,ok=true){const r=g.cmd(c);assert.equal(r.ok,ok,r.error);return r.state;}
function wait(g,s){while(s>0.0001){const dt=Math.min(.1,s);g.tick(dt);s-=dt;}}
function walk(g,x,y,global=false){
 for(let i=0;i<1500;i++){const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){cmd(g,{type:'input',dx:0,dy:0});return}cmd(g,{type:'input',dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)));}
 assert.fail('real walk blocked '+x+','+y);
}
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function blocked(w,x,y){
 const r=5;
 if(x<r||x>w.width-r||y<r||y>w.height-r)return true;
 if(w.interior){const [a,b,c,d]=w.interior.floor_bounds;if(x-r<a||x+r>a+c||y-r<b||y+r>b+d)return true;}
 if(x+r>w.river.x&&x-r<w.river.x+w.river.width&&!w.river.bridges.some(([lo,hi])=>y-r>lo&&y+r<hi))return true;
 if(w.buildings.some(b=>x+r>b.x+5&&x-r<b.x+b.w-5&&y+r>b.y+20&&y-r<b.y+b.h+2))return true;
 if(w.trees.some(t=>Math.hypot(x-t[0],y-t[1]-9)<9))return true;
 return w.props.some(p=>p.block_size
 ?Math.abs(x-p.x)<p.block_size[0]/2+r&&Math.abs(y-p.y)<p.block_size[1]/2+r
 :p.radius>0&&Math.hypot(x-p.x,y-p.y)<p.radius+3);
}
function segment(w,a,b){const n=Math.ceil(dist(a,b)*2);for(let i=0;i<=n;i++){const t=n?i/n:0;if(blocked(w,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;}return true;}
function approach(g,x,y){
 const w=g.world(),p=g.state().player;const a=[p.x,p.y],goal=[x,y];if(segment(w,a,goal)){walk(g,x,y);return;}
 const step=4,cols=Math.ceil(w.width/step),rows=Math.ceil(w.height/step);
 const at=k=>[k%cols*step+2,Math.floor(k/cols)*step+2];
 function closest(p){let best=null;const cx=Math.floor(p[0]/step),cy=Math.floor(p[1]/step);for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const x=cx+i,y=cy+j;if(x<0||x>=cols||y<0||y>=rows)continue;const k=y*cols+x,q=at(k);if(segment(w,p,q)&&(!best||dist(p,q)<best.d))best={k,d:dist(p,q)};}assert(best,"No nearby free cell");return best.k;}
 const start=closest(a),end=closest(goal),parent=new Map([[start,null]]),queue=[start];
 for(let j=0;j<queue.length&&!parent.has(end);j++){
  const k=queue[j],x=k%cols,y=Math.floor(k/cols);
  for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=x+dx,v=y+dy,n=v*cols+u;if(u<0||u>=cols||v<0||v>=rows||parent.has(n)||!segment(w,at(k),at(n)))continue;parent.set(n,k);queue.push(n);}
 }
 assert(parent.has(end),"No real authored route to "+x+","+y);
 const points=[goal];for(let k=end;k!==null;k=parent.get(k))points.push(at(k));points.reverse();
 let current=a;
 for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&segment(w,current,points[j+1]))j++;walk(g,...points[j]);current=points[j];i=j+1;}
}


const cast=(g,slot,aim,ok=true)=>cmd(g,{type:'cast',slot,...(aim?{aim}:{})},ok);
const dummy=g=>g.state().mobs.find(m=>m.id==='dummy');
let g=await open(),s=g.state();
assert.deepEqual(s.cast_targets.strike,[]);const qi=s.player.qi;
cast(g,'strike',{mode:'auto',target_id:'dummy'},false);
cast(g,'strike',{mode:'direction',dx:0,dy:0},false);
assert.equal(g.state().player.qi,qi);assert(!g.state().cooldowns.strike);
cast(g,'e');assert(g.state().cooldowns.guard>0); // self skill without aim or targets.
walk(g,519,281);walk(g,775,281);walk(g,775,360);
assert.deepEqual(g.state().cast_targets.strike,['dummy']);
let hp=dummy(g).hp;const before=g.state().player;
cmd(g,{type:'input',dx:-1,dy:0});
s=cast(g,'strike',{mode:'auto',target_id:'unknown_foreign_or_npc'});
assert.equal(dummy(g).hp,hp-15);assert.equal(s.player.qi,before.qi-4);
assert.equal(s.player.cultivation,before.cultivation);assert.equal(s.player.facing,'right');
const fx=s.effects.find(e=>e.kind==='strike');assert(fx.tx>fx.x);
g.tick(.1);assert(g.state().player.x<before.x-8,'same movement continues after instant attack');
cast(g,'strike',{mode:'auto'},false);cmd(g,{type:'input',dx:0,dy:0});
wait(g,.35);
hp=dummy(g).hp;
s=cast(g,'strike',{mode:'direction',dx:-3e38,dy:0});
assert.equal(dummy(g).hp,hp,'manual aim does not redirect');
assert(s.effects.find(e=>e.kind==='strike').tx<s.player.x);
wait(g,.35);
s=cast(g,'strike',{mode:'pointer',x:1e20,y:360});
assert.equal(dummy(g).hp,hp-15);assert(Math.abs(s.techniques.find(t=>t.id==="weapon:sword:strike").arc_cos-.4)<1e-6);
wait(g,.35);
approach(g,844,458);
assert(Math.hypot(dummy(g).x-844,dummy(g).y-458)<=135);
assert(!g.state().cast_targets.q.includes('dummy'),'actual home_b occludes cast');
hp=dummy(g).hp;
const qib=g.state().player.qi;
cast(g,'q',{mode:'auto',target_id:'dummy'},false);assert.equal(g.state().player.qi,qib);
cast(g,'q',{mode:'pointer',x:dummy(g).x,y:dummy(g).y});
assert.equal(dummy(g).hp,hp,'manual cast through actual authored obstacle cannot hit');
assert(g.state().cooldowns.slash>0);
console.log('PASS actual manual/auto/no-target/cooldown/continuous movement, actual obstacle blocks cast');
g=await open();walk(g,519,281);walk(g,990,281);walk(g,1096,281,true);walk(g,160,416);walk(g,420,416);walk(g,560,416);walk(g,630,416);
assert.equal(g.state().world_id,'thanh_khe_ngoai_vuc');
const id='field_boar_river';
assert(g.state().cast_targets.q.includes(id));const monster=g.state().mobs.find(m=>m.id===id);
s=cast(g,'q',{mode:'auto',target_id:'dummy'});assert(s.mobs.find(m=>m.id===id).hp<monster.hp);
const saved=g.save();g=await open(engine,JSON.stringify(saved));
assert.equal(g.state().mobs.find(m=>m.id===id).hp,s.mobs.find(m=>m.id===id).hp);
cast(g,'q',{mode:'auto',target_id:id},false);assert(g.state().cooldowns.slash>0);
assert(!('cast_targets' in saved)&&!('target_id' in saved),'preview and lock are not persisted');
console.log('PASS actual scene-scoped target selection, old zone ID rejected, combat state persisted');
// Two real boars: guide the first along traversable paths until the second
// is also within Q range; fork only an actual saved game, never seed positions.
g=await open();walk(g,519,281);walk(g,990,281);walk(g,1096,281,true);
walk(g,160,416);walk(g,420,416);walk(g,560,416);walk(g,630,416);
for(const p of [[700,416],[760,416],[820,416],[880,416],[940,416],[980,450],[980,490]]){walk(g,...p);wait(g,.95);}
const eligible=g.state().cast_targets.q;
assert.deepEqual(eligible,['field_boar_river','field_boar_east']);
const actualDuel=JSON.stringify(g.save());
const beforeDuel=g.state().mobs;
const hpOf=(s,id)=>s.mobs.find(m=>m.id===id).hp;
const near=eligible[0],far=eligible[1];
let automatic=cast(g,'q',{mode:'auto'});
assert(hpOf(automatic,near)<beforeDuel.find(m=>m.id===near).hp);
assert.equal(hpOf(automatic,far),beforeDuel.find(m=>m.id===far).hp);
g=await open(engine,actualDuel);let locked=cast(g,'q',{mode:'auto',target_id:far});
assert(hpOf(locked,far)<beforeDuel.find(m=>m.id===far).hp);
assert.equal(hpOf(locked,near),beforeDuel.find(m=>m.id===near).hp);
console.log('PASS actual two-hostile nearest default vs explicit farther valid lock');
if(previous){
 g=await open(previous);walk(g,519,281);walk(g,775,281);walk(g,775,360);
 cmd(g,{type:'strike',x:dummy(g).x,y:dummy(g).y});
 const prior=g.save();g=await open(engine,JSON.stringify(prior));
 assert.equal(g.state().player.technique_mastery['weapon:sword:strike'],prior.player.technique_mastery['weapon:sword:strike']);
 assert.equal(g.state().mobs.find(m=>m.id==='dummy').hp,85);
 cast(g,'strike',{mode:'auto'},false);wait(g,.35);
 cast(g,'strike',{mode:'auto',target_id:'dummy'});
 assert.equal(dummy(g).hp,70);
 console.log('PASS previous actual saves retain HP/mastery/cooldown; new cast available after cooldown');
}
