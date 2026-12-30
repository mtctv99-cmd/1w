// Independent actual Alpha 0.21 WASM movement, save and state. No authored saves or injected coordinates.
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const [root,wasm,previous]=process.argv.slice(2);assert(root&&wasm&&previous,'usage: node northwest021_runtime_qc.mjs <candidate> <actual WASM> <official 0.20 WASM>');
const sha=f=>createHash('sha256').update(fs.readFileSync(f)).digest('hex');
assert.equal(sha(previous),'1b6f0d16ad06d9988dd70ee2df01f20c0596b5928aaa787041447d60d4431749','use exact official prior engine');
const read=p=>JSON.parse(fs.readFileSync(path.join(root,p),'utf8'));
const D=read('world/geography/tay_bac_lo-elevation-design.json'),E=read('world/geography/tay_bac_lo-elevation.json'),oldD=read('world/geography/tay_lo-elevation-design.json');
const cat=read('world/catalog.json'),newZ=cat.zones.find(z=>z.id===D.zone_id);assert.equal(newZ.status,'active');
const NW=read('content/'+newZ.content_file),W=read('content/tay_lo.json');
const worlds=Object.fromEntries(cat.zones.filter(z=>z.status==='active').map(z=>[z.id,read('content/'+z.content_file)]));
const toG=(z,p)=>[p[0]+z[0],p[1]+z[1]];
async function open(binary,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(binary),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const out=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function invoke(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return out(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 const init=invoke(e.web_init,save);assert(init.player,init.error||'actual engine initialization failed');
 return{state:()=>out(e.web_state()),world:()=>out(e.web_world()),save:()=>out(e.web_save()),cmd(type,extra={},ok=true){const r=invoke(e.web_command,JSON.stringify({type,...extra}));assert.equal(r.ok,ok,r.error||type);return r.state;},tick:t=>e.web_tick(t)};
}
function height(e,x,y){
 if(!e)return 0;
 const nx=e.columns,ny=e.rows,sp=e.spacing_px,g=e.heights_px;const u=Math.max(0,Math.min(nx-1,x/sp)),v=Math.max(0,Math.min(ny-1,y/sp));
 const i=Math.min(nx-2,Math.floor(u)),j=Math.min(ny-2,Math.floor(v)),a=u-i,b=v-j;
 return (1-b)*((1-a)*g[j*nx+i]+a*g[j*nx+i+1])+b*((1-a)*g[(j+1)*nx+i]+a*g[(j+1)*nx+i+1]);
}
const near=(a,b,t=.1)=>assert(Math.abs(a-b)<=t,`${a} != ${b} ±${t}`);
let actualTicks=0,checkedZ=0,observedTransitions=[];
function terrain(s){
 if(!s.exterior)return;
 const w=worlds[s.world_id];assert(w,s.world_id);
 const z=height(w.elevation,s.player.x,s.player.y);near(s.elevation.ground_z_px,z,.03);near(s.elevation.player_z_px,z+(s.traversal.mode==='flying_sword'?16:0),.03);
 const origin=cat.zones.find(q=>q.id===s.world_id).exterior_origin_px;near(s.exterior.player_global[0],origin[0]+s.player.x,.04);near(s.exterior.player_global[1],origin[1]+s.player.y,.04);
 assert(s.elevation.landable);checkedZ++;
}
function position(s,global){return global?s.exterior.player_global:[s.player.x,s.player.y]}
function walk(g,target,global=true,checkZ=true){
 for(let i=0;i<4500;i++){
  let s=g.state(),p=position(s,global),dx=target[0]-p[0],dy=target[1]-p[1],d=Math.hypot(dx,dy);
  if(d<.24){g.cmd('input',{dx:0,dy:0});if(checkZ)terrain(s);return s;}
  g.cmd('input',{dx,dy});const dt=Math.min(.05,d/s.traversal.speed_px_per_second);g.tick(dt);actualTicks++;
  const n=g.state(),q=position(n,global);
  if(checkZ)terrain(n);
  assert(Math.hypot(q[0]-p[0],q[1]-p[1])<s.traversal.speed_px_per_second*dt+1,'unexpected coordinate jump');
  if(n.world_id!==s.world_id){
   observedTransitions.push({from:s.world_id,to:n.world_id,at:q,ground_before:s.elevation?.ground_z_px,ground_after:n.elevation?.ground_z_px});
   if(checkZ)assert(Math.abs(n.elevation.ground_z_px-s.elevation.ground_z_px)<1,'step jump at adjoining graded seam');
  }
 }
 assert.fail('route blocked: '+JSON.stringify(position(g.state(),global))+' toward '+JSON.stringify(target));
}
const oldRoad=oldD.road.points;
const newRoad=D.roads.find(r=>r.id==='tay_bac_main').points;
const branch=D.roads.find(r=>r.id==='tay_bac_service_branch').points;
const goOld=(g,p,checkZ=true)=>walk(g,toG(oldD.origin_px,p),true,checkZ);
const goNew=(g,p)=>walk(g,toG(D.origin_px,p));
function wait(g,t){while(t>1e-6){const dt=Math.min(t,.05);g.tick(dt);t-=dt;}}
function walkWest(g,checkZ=true){walk(g,[519,281],true,checkZ);walk(g,[25,281],true,checkZ);walk(g,[-24,281],true,checkZ);for(const p of oldRoad.slice(1))goOld(g,p,checkZ);goOld(g,[24,224],checkZ);}
const push=(g,dx,dy,n=14)=>{for(let i=0;i<n;i++){g.cmd('input',{dx,dy});g.tick(.1);actualTicks++;terrain(g.state());}g.cmd('input',{dx:0,dy:0});};
const global=g=>g.state().exterior.player_global;
function ensureSameSave(prior,now){
 for(const k of Object.keys(prior)){
  if(k==='zone_states'){for(const [name,val] of Object.entries(prior.zone_states))assert.deepEqual(now.zone_states[name],val,'old zone '+name);}
  else if(k==='npc_save'){
   const old=prior[k],cur=now[k];near(cur.elapsed,old.elapsed,1e-9);
   for(const [id,val] of Object.entries(old.residents))assert.deepEqual(cur.residents[id],val,'old NPC '+id);
   const extras=Object.keys(cur.residents).filter(id=>!(id in old.residents));assert(extras.every(id=>id==='tay_bac_watchman'),'unapproved new NPC save keys');
   const oldLife=structuredClone(old.life),newLife=structuredClone(cur.life);
   if(newLife?.pantries&&oldLife?.pantries&&!('tay_bac_watch_household' in oldLife.pantries)){assert.equal(newLife.pantries.tay_bac_watch_household??0,0);delete newLife.pantries.tay_bac_watch_household;}
   assert.deepEqual(newLife,oldLife,'old NPC economy must remain exact on reload');
  }
  else if(k==='player'){const old=structuredClone(prior[k]),cur=structuredClone(now[k]);old.learned_skills.sort();cur.learned_skills.sort();assert.deepEqual(cur,old,'all player durable fields except unordered learned skill set order');}
  else assert.deepEqual(now[k],prior[k],'old save durable '+k);
 }
}
function tap(g,dir){g.cmd('dodge_gesture_begin',dir);return g.cmd('dodge_gesture_release',dir);}
const left={dx:-1,dy:0},right={dx:1,dy:0};
let g=await open(previous);g.cmd('set_appearance',{preset_id:'female_young_traveler',expected_preset_id:'male_adult_van_du'});walkWest(g,false);
const oldSave=g.save(),oldPos=global(g);assert.equal(g.state().world_id,'thanh_khe_tay_lo');
g=await open(wasm,JSON.stringify(oldSave));ensureSameSave(oldSave,g.save());assert.deepEqual(global(g),oldPos);assert.equal(g.state().player.appearance.preset_id,'female_young_traveler');terrain(g.state());
console.log('PASS actual exact 0.20 West-edge save: all old durable fields/zone payload and youth costume preserved');
g.cmd('interact',{},false); // near gate, cannot F teleport
goOld(g,[20,252]);push(g,-1,0);assert.equal(g.state().world_id,'thanh_khe_tay_lo');assert(global(g)[0]>=-1275.2,'off-lane old West edge blocked');goOld(g,[24,252]);goOld(g,[24,224]);
const before=global(g);goNew(g,[1000,224]);assert.equal(g.state().world_id,D.zone_id);near(global(g)[1],89,.25);assert(Math.abs(global(g)[0]-before[0]+48)<.5);assert(g.state().exterior.visible_zones.includes('thanh_khe_tay_lo')||g.state().exterior.visible_zones.some(z=>z.id==='thanh_khe_tay_lo'||z.zone_id==='thanh_khe_tay_lo'));
const arrived=g.save();let restored=await open(wasm,JSON.stringify(arrived));assert.deepEqual(restored.state().exterior.player_global,global(g));ensureSameSave(arrived,restored.save());
g.cmd('interact',{},false);goNew(g,[1000,252]);push(g,1,0);assert.equal(g.state().world_id,D.zone_id);assert(global(g)[0]<=-1284.8,'off-lane new east border blocked');goNew(g,[1000,252]);goNew(g,[1000,224]);goOld(g,[24,224]);assert.equal(g.state().world_id,'thanh_khe_tay_lo');
console.log('PASS actual both-way walking seam without F, smooth terrain Z, both off-lane borders blocked, NW exact save reload');
for(const r of [left,right]){
 if(r===left)goOld(g,[20,224]);else goNew(g,[1000,224]);
 let x=global(g)[0];tap(g,r);wait(g,.05);const stamina=g.state().player.stamina;let n=tap(g,r);near(global(g)[0]-x,r.dx*100,.3);
 assert.equal(n.world_id,r===left?D.zone_id:'thanh_khe_tay_lo');near(n.player.stamina,stamina-28,.01);near(n.cooldowns.dodge,1.1,.002);
 const fx=n.effects.filter(e=>e.kind==='blink');assert.equal(fx.length,1);near(fx[0].x+n.exterior.origin_px[0],x,.3);near(fx[0].tx+n.exterior.origin_px[0],global(g)[0],.3);
 assert.equal(n.player.appearance.preset_id,'female_young_traveler');terrain(n);wait(g,3); // true recovery
}
console.log('PASS authoritative double blink crosses actual shared lane both ways, one effect, one charge, correct global origin/destination and youth identity');
goNew(g,[1000,224]);for(const p of newRoad.slice(1))goNew(g,p);
const end=g.state();assert(end.elevation.ground_z_px>50);push(g,-1,0);assert.equal(g.state().world_id,D.zone_id);assert(global(g)[0]>=D.origin_px[0]+4.8,'future western boundary must not open');
const terminated=g.state().exterior.player_global;const energy=g.state().player.stamina;tap(g,left);wait(g,.05);g.cmd('dodge_gesture_begin',left);const rejected=g.cmd('dodge_gesture_release',left,false);assert.deepEqual(global(g),terminated);assert.equal(rejected.player.stamina,energy);assert(!rejected.cooldowns.dodge);
goNew(g,newRoad.at(-1));for(const p of [...newRoad].reverse().slice(1).filter(x=>x[0]<=608))goNew(g,p);
for(const p of branch.slice(1))goNew(g,p);
const door=NW.pois.find(p=>p.kind==='door'&&Math.hypot(p.x-D.service_terrace.entrance_px[0],p.y-D.service_terrace.entrance_px[1])<=3);
assert(door,'planned service terrace must have actual usable door if built');
near(g.state().elevation.ground_z_px,50,.001);g.cmd('interact');assert.equal(g.state().world_id,door.target_world);
const room=g.world(),exit=room.pois.find(p=>p.kind==='door'&&p.target_world===D.zone_id);assert(exit,'actual reciprocal room exit');
const interiorSave=g.save();restored=await open(wasm,JSON.stringify(interiorSave));ensureSameSave(interiorSave,restored.save());
function blockedRoom(w,x,y){const r=5;if(x<r||x>w.width-r||y<r||y>w.height-r)return true;if(w.interior){const[a,b,c,d]=w.interior.floor_bounds;if(x-r<a||x+r>a+c||y-r<b||y+r>b+d)return true;}for(const b of w.buildings||[]){if(x+r>b.x+5&&x-r<b.x+b.w-5&&y+r>b.y+20&&y-r<b.y+b.h+2)return true;}if(w.elevation){
 const e=w.elevation,nx=e.columns,ny=e.rows,sp=e.spacing_px,h=e.heights_px;
 function grade(x,y){const sx=Math.max(0,Math.min(nx-1,x/sp)),sy=Math.max(0,Math.min(ny-1,y/sp)),i=Math.min(nx-2,Math.floor(sx)),j=Math.min(ny-2,Math.floor(sy)),u=sx-i,v=sy-j;const a=h[j*nx+i],b=h[j*nx+i+1],c=h[(j+1)*nx+i],d=h[(j+1)*nx+i+1];return Math.hypot(((b-a)*(1-v)+(d-c)*v)/sp,((c-a)*(1-u)+(d-b)*u)/sp);}
 if([[0,0],[-5,0],[5,0],[0,-5],[0,5]].some(([dx,dy])=>grade(x+dx,y+dy)>.601))return true;
 }
 for(const t of w.trees||[])if(Math.hypot(x-t[0],y-t[1]-9)<9)return true;
 return (w.props||[]).some(p=>p.block_size?Math.abs(x-p.x)<p.block_size[0]/2+r&&Math.abs(y-p.y)<p.block_size[1]/2+r:p.radius>0&&Math.hypot(x-p.x,y-p.y)<p.radius+3);}
function pathRoom(g,target){const w=g.world(),s=g.state(),start=[s.player.x,s.player.y],step=4,nx=Math.ceil(w.width/step),ny=Math.ceil(w.height/step);const at=k=>[k%nx*step+2,Math.floor(k/nx)*step+2];
 const safe=(a,b)=>{let n=Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])*2);for(let i=0;i<=n;i++){let t=n?i/n:0;if(blockedRoom(w,a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))return false;}return true;};
 function closest(p){let best=null;const cx=Math.floor(p[0]/step),cy=Math.floor(p[1]/step);for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){let x=cx+i,y=cy+j;if(x<0||x>=nx||y<0||y>=ny)continue;let k=y*nx+x,q=at(k),d=Math.hypot(p[0]-q[0],p[1]-q[1]);if(safe(p,q)&&(!best||d<best.d))best={k,d};}assert(best,'no authored nearby room cell');return best.k}
 if(safe(start,target))return walk(g,target,false,!!s.exterior);
 const source=closest(start),end=closest(target),prev=new Map([[source,null]]),queue=[source];for(let i=0;i<queue.length&&!prev.has(end);i++){let k=queue[i],x=k%nx,y=Math.floor(k/nx);for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){let u=x+dx,v=y+dy,n=v*nx+u;if(u<0||v<0||u>=nx||v>=ny||prev.has(n)||!safe(at(k),at(n)))continue;prev.set(n,k);queue.push(n);}}
 assert(prev.has(end),'room POI no actual geometry path');let pts=[target];for(let k=end;k!==null;k=prev.get(k))pts.push(at(k));pts.reverse();let cur=start;
 for(let i=0;i<pts.length;){let j=i;while(j+1<pts.length&&safe(cur,pts[j+1]))j++;walk(g,pts[j],false,!!s.exterior);cur=pts[j];i=j+1;}
}
const bed=room.pois.find(p=>p.kind==='rest');if(bed){pathRoom(g,[bed.x,bed.y]);g.cmd('interact');assert(g.state().player.resting);g.cmd('interact');}
pathRoom(g,[exit.x,exit.y]);g.cmd('interact');assert.equal(g.state().world_id,D.zone_id);terrain(g.state());near(g.state().elevation.ground_z_px,50,.001);
console.log('PASS actual dry road slope, west future boundary and rejected blink no spend, reciprocal proportional service room and exact interior save');
const resources=NW.pois.filter(p=>p.kind==='herb'||p.kind==='ore'),priorQuest=g.save().quest_progress;assert.equal(resources.length,3);
const trader=NW.pois.find(p=>p.kind==='trader');assert(trader);
g.cmd('trade',{action:'buy_pill'},false); // remote trader action must deny
for(const item of resources){
 pathRoom(g,[item.x,item.y]);const before=g.state().player.inventory[item.kind]||0,tu=g.state().player.cultivation;g.cmd('interact');assert.equal(g.state().player.inventory[item.kind],before+1);assert.equal(g.state().player.cultivation,tu);assert(g.state().resource_timers[item.id]>0);g.cmd('interact',{},false);
 const s=g.save();restored=await open(wasm,JSON.stringify(s));ensureSameSave(s,restored.save());assert(restored.state().resource_timers[item.id]>0);
}
pathRoom(g,[trader.x,trader.y]);const oldPills=g.state().player.inventory.pill||0,coins=g.state().player.spirit_stones;g.cmd('trade',{action:'buy_pill'});assert.equal(g.state().player.inventory.pill,oldPills+1);assert.equal(g.state().player.spirit_stones,coins-5);
const hBefore=g.state().player.inventory.herb;g.cmd('trade',{action:'sell_herb'});assert.equal(g.state().player.inventory.herb,hBefore-1);
assert.deepEqual(g.save().quest_progress,priorQuest);
console.log('PASS actual independent NW trader remote denial, all 3 real resources with one-time cooldown persisted, purchases/sale and no quest or tu vi drift');
const mob=NW.mobs[0];assert.equal(NW.mobs.length,1);assert.equal(mob.kind,'boar');
// Approach a real point within combat reach; avoid entering a second world or editing actor state.
const points=[[mob.x+65,mob.y],[mob.x,mob.y-65],[mob.x-65,mob.y],[mob.x,mob.y+65]];
const aimPoint=points.find(([x,y])=>!blockedRoom(NW,x,y));assert(aimPoint,'no actual dry walkable attack point near boar');pathRoom(g,aimPoint);
const cultivation=g.state().player.cultivation;
for(let i=0;i<10;i++){
 const b=g.state().mobs.find(m=>m.id===mob.id);if(!b.hp)break;
 if(Math.hypot(b.x-g.state().player.x,b.y-g.state().player.y)>120){const px=b.x+50,py=b.y;assert(!blockedRoom(NW,px,py));pathRoom(g,[px,py]);}
 const q=g.state().mobs.find(m=>m.id===mob.id);g.cmd('skill',{slot:'q',x:q.x,y:q.y});if(g.state().mobs.find(m=>m.id===mob.id).hp>0)wait(g,1.5);
}
assert.equal(g.state().mobs.find(m=>m.id===mob.id).hp,0);assert.equal(g.state().player.cultivation,cultivation,'no kill tu vi');const corpse=g.state().corpses.find(q=>q.mob_id===mob.id);assert(corpse);
const beforeMeat=g.state().player.inventory.boar_meat||0;pathRoom(g,[corpse.x,corpse.y]);g.cmd('harvest_corpse',{corpse_id:corpse.id});g.cmd('harvest_corpse',{corpse_id:corpse.id},false);assert.equal(g.state().player.inventory.boar_meat,beforeMeat+2);
console.log('PASS actual NW boar defeated via Q, corpse harvested once, no tu vi from killing');
// Return to actual route rather than a straight collision-prone shortcut.
pathRoom(g,branch.at(-1));
for(const p of [...branch].reverse().slice(1))goNew(g,p);
const ix=newRoad.findIndex(p=>p[0]===608);for(const p of [...newRoad.slice(0,ix)].reverse().slice(0,-1))goNew(g,p);goNew(g,[1000,224]);goOld(g,[24,224]);assert.equal(g.state().world_id,'thanh_khe_tay_lo');
for(const p of [...oldRoad].reverse().slice(0,-1))goOld(g,p);goOld(g,[1256,416]);walk(g,[25,281]);assert.equal(g.state().world_id,'thanh_khe_thon');assert.equal(g.state().player.appearance.preset_id,'female_young_traveler');
console.log(JSON.stringify({result:'PASS_ACTUAL_OLD_SAVE_CONTIGUOUS_NW_RUNTIME',actualTicks,checkedTerrainZ:checkedZ,transitions:observedTransitions,finalGlobal:global(g),wasm_sha256:sha(wasm)},null,2));
