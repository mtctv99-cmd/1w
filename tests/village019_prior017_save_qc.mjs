// Actual released 0.17.1 legacy room save into proportional 0.19; old gameplay only.
import fs from 'node:fs';import assert from 'node:assert/strict';
const [oldPath,newPath]=process.argv.slice(2);assert(oldPath&&newPath,'Usage: node tests/building_scale_legacy_wasm_qc.mjs <previous.wasm> <new.wasm>');
async function open(file,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const out=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,t=''){const b=enc.encode(t),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return out(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 const initial=call(e.web_init,save);assert(initial.player,initial.error);
 return {state:()=>out(e.web_state()),world:()=>out(e.web_world()),save:()=>out(e.web_save()),cmd(c){const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state;},tick:dt=>e.web_tick(dt)};
}
let g=await open(oldPath);
function cmd(type,args={}){return g.cmd({type,...args})}
function walk(x,y){for(let i=0;i<1500;i++){const s=g.state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);if(d<.2){cmd('input',{dx:0,dy:0});return}cmd('input',{dx,dy});g.tick(Math.min(.075,d/s.traversal.speed_px_per_second));}assert.fail('real old room route blocked '+x+','+y)}
walk(519,281);walk(504,281);walk(504,198);cmd('interact');assert.equal(g.state().world_id,'thanh_khe_tea_ground');
walk(160,106);walk(65,105);cmd('trade',{action:'buy_pill'});
walk(160,106);walk(264,106);cmd('interact');assert.equal(g.state().world_id,'thanh_khe_tea_second');
walk(186,137);cmd('skill',{slot:'e',x:186,y:137});
const old=g.save(),prior=g.state(),oldRoom=g.world();assert.equal(prior.player.inventory.pill,2);
g=await open(newPath,JSON.stringify(old));const current=g.state();assert.equal(current.world_id,prior.world_id);assert.equal(g.world().interior.floor,oldRoom.interior.floor);assert.equal(g.world().interior.building_id,oldRoom.interior.building_id);assert.equal(g.save().village_layout_revision,1);
assert.notDeepEqual([current.player.x,current.player.y],[prior.player.x,prior.player.y],'actual old occupied position needs relocation in smaller room');
for(const k of ['name','realm','cultivation','hp','qi','stamina','inventory','weapons','equipment_instances','spirit_stones','technique_mastery','skill_mastery','potential','storage'])
 assert.deepEqual(current.player[k],prior.player[k],'legacy retained '+k);
const baselineRestored=await open(oldPath,JSON.stringify(old));
assert.deepEqual(current.player.learned_skills,baselineRestored.state().player.learned_skills,'existing old-engine learned-skill normalization retained');
assert.deepEqual([...current.player.learned_skills].sort(),[...prior.player.learned_skills].sort(),'actual learned set retained');
assert.deepEqual(g.save().quest_progress,old.quest_progress);assert.deepEqual(current.cooldowns,prior.cooldowns);
const migrated=g.save(),pos=[current.player.x,current.player.y];const loaded=await open(newPath,JSON.stringify(migrated));assert.deepEqual([loaded.state().player.x,loaded.state().player.y],pos);g=loaded;
const w=g.world(),floor=w.interior.floor_bounds;
function blocked(x,y){const [a,b,c,d]=floor;if(x<a+5||y<b+5||x>a+c-5||y>b+d-5)return true;return w.props.some(q=>q.block_size?Math.abs(x-q.x)<q.block_size[0]/2+5&&Math.abs(y-q.y)<q.block_size[1]/2+5:q.radius>0&&Math.hypot(x-q.x,y-q.y)<q.radius+3);}
function segment(a,b){let n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*2));return Array.from({length:n+1},(_,i)=>i/n).every(t=>!blocked(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])));}
function approach(goal){
 const actor=g.state().player,a=[actor.x,actor.y];if(segment(a,goal)){walk(...goal);return;}
 const [fx,fy,fw,fh]=floor,cells=[];for(let y=fy+5;y<=fy+fh-5;y+=4)for(let x=fx+5;x<=fx+fw-5;x+=4)if(!blocked(x,y))cells.push([x,y]);
 const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]),key=p=>p.join(','),by=new Map(cells.map(p=>[key(p),p]));
 function nearest(p){return cells.filter(q=>distance(p,q)<=6&&segment(p,q)).sort((a,b)=>distance(p,a)-distance(p,b))[0];}
 const start=nearest(a),end=nearest(goal);assert(start&&end);const parents=new Map([[key(start),null]]),queue=[start];
 for(let i=0;i<queue.length&&!parents.has(key(end));i++)for(const [dx,dy] of [[-4,0],[4,0],[0,-4],[0,4]]){const q=[queue[i][0]+dx,queue[i][1]+dy],k=key(q);if(by.has(k)&&!parents.has(k)&&segment(queue[i],q)){parents.set(k,queue[i]);queue.push(q);}}
 assert(parents.has(key(end)));const path=[goal];for(let q=end;q;q=parents.get(key(q)))path.push(q);path.reverse();let at=a;
 for(let i=0;i<path.length;){let j=i;while(j+1<path.length&&segment(at,path[j+1]))j++;walk(...path[j]);at=path[j];i=j+1;}
}
const rest=w.pois.find(p=>p.id==='tea_guest_bed_b');approach([rest.x,rest.y]);cmd('interact');assert(g.state().player.resting);assert.equal(g.state().player.cultivation,prior.player.cultivation);
const stair=w.pois.find(p=>p.id==='tea_stair_attic');approach([stair.x,stair.y]);cmd('interact');assert.equal(g.state().world_id,'thanh_khe_tea_attic');
console.log('PASS actual released old 0.17.1 legacy tea room identity preserved and newly blocked point relocated once, inventories/stats/potential/quest/cooldown exact, actual smaller room rest and attic stairs reachable');
