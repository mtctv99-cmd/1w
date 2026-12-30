// Independent actual compiled WASM and authored candidate geometry.
// Does not synthesize saves or positions. Old release input must be a real WASM binary.
import fs from 'node:fs';import assert from 'node:assert/strict';import path from 'node:path';
const [root,wasm,previous]=process.argv.slice(2);
assert(root&&wasm&&previous,'Usage: node tests/tay_lo_runtime_qc.mjs <candidate root> <actual wasm> <actual previous wasm>');
const data=JSON.parse(fs.readFileSync(path.join(root,'content/tay_lo.json'))),design=JSON.parse(fs.readFileSync(path.join(root,'world/geography/tay_lo-elevation-design.json')));
const E=data.elevation,origin=design.origin_px;
const localToGlobal=p=>[p[0]+origin[0],p[1]+origin[1]];
function zAt(x,y){const sx=x/E.spacing_px,sy=y/E.spacing_px;const i=Math.min(E.columns-2,Math.max(0,Math.floor(sx))),j=Math.min(E.rows-2,Math.max(0,Math.floor(sy)));const u=sx-i,v=sy-j;
 const a=E.heights_px[j*E.columns+i],b=E.heights_px[j*E.columns+i+1],c=E.heights_px[(j+1)*E.columns+i],d=E.heights_px[(j+1)*E.columns+i+1];return (1-v)*((1-u)*a+u*b)+v*((1-u)*c+u*d);}
async function open(file=wasm,save=''){const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const out=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,t=''){const b=enc.encode(t),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return out(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);return{state:()=>out(e.web_state()),world:()=>out(e.web_world()),save:()=>out(e.web_save()),cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;},tick:dt=>e.web_tick(dt)}}
let g=await open(previous);
const near=(a,b,t=.1)=>assert(Math.abs(a-b)<t,`${a} != ${b}`);
function cmds(type,extra={},ok=true){return g.cmd({type,...extra},ok)}
function position(s,global){return global?s.exterior.player_global:[s.player.x,s.player.y]}
function terrainCheck(s){
 if(s.world_id!==data.id)return;
 const p=s.player,expected=zAt(p.x,p.y);
 near(s.elevation.ground_z_px,expected,.015);assert(s.elevation.landable);
 near(s.elevation.player_z_px,s.elevation.ground_z_px+(s.traversal.mode==='flying_sword'?16:0),.015);
}
function walk(target,global=true){
 for(let i=0;i<1800;i++){
  const s=g.state(),at=position(s,global),dx=target[0]-at[0],dy=target[1]-at[1],d=Math.hypot(dx,dy);
  if(d<.2){cmds('input',{dx:0,dy:0});terrainCheck(s);return s}
  cmds('input',{dx,dy});const dt=Math.min(.075,d/(s.traversal?.speed_px_per_second??92));g.tick(dt);
  const n=g.state(),p=position(n,global);assert(Math.hypot(p[0]-at[0],p[1]-at[1])<22,'unexpected world-position jump');terrainCheck(n);
 }
 assert.fail('actual route blocked at '+JSON.stringify(position(g.state(),global))+' toward '+JSON.stringify(target));
}
const wLocal=p=>walk(localToGlobal(p));
function wait(t){while(t>.0001){let d=Math.min(.1,t);g.tick(d);t-=d}}
walk([519,281]);walk([25,281]);
const prior=g.save(),priorPos=g.state().exterior.player_global;
g=await open(wasm,JSON.stringify(prior));assert.deepEqual(g.state().exterior.player_global,priorPos);
assert.equal(g.state().world_id,'thanh_khe_thon');assert.deepEqual(g.state().player.inventory,prior.player.inventory);near(g.state().elevation.ground_z_px,0);
walk([20,250]);cmds('input',{dx:-1,dy:0});for(let i=0;i<12;i++)g.tick(.1),cmds('input',{dx:-1,dy:0});
assert.equal(g.state().world_id,'thanh_khe_thon');assert(g.state().exterior.player_global[0]>=4.8,'offroad west boundary blocked');
cmds('input',{dx:0,dy:0});walk([25,250]);walk([25,281]);walk([-24,281]);assert.equal(g.state().world_id,data.id);near(g.state().elevation.ground_z_px,0);
console.log('PASS actual previous save, offroad boundary and continuous western seam at same ground height');
for(const p of design.road.points.slice(1))wLocal(p);
const end=g.state();assert(end.elevation.ground_z_px>25);
const westSave=g.save();g=await open(wasm,JSON.stringify(westSave));assert.deepEqual(g.state().exterior.player_global,end.exterior.player_global);terrainCheck(g.state());
for(const p of [...design.road.points].reverse().slice(1,3))wLocal(p);
const lodging=design.road_branches.find(r=>r.id==='lodging_approach');for(const p of lodging.points.slice(1))wLocal(p);
assert.equal(Math.round(g.state().elevation.ground_z_px),28);
cmds('interact');assert.equal(g.state().world_id,'thanh_khe_tay_lo_guest_ground');
const room=g.world(),exit=room.pois.find(x=>x.kind==='door');assert(exit);
// The proportional room now has an actual central table; test the authored
// narrow walkable aisle, not the former oversized room’s direct exit line.
walk([70,85],false);walk([70,132],false);walk([exit.x,exit.y],false);cmds('interact');assert.equal(g.state().world_id,data.id);terrainCheck(g.state());
for(const p of [...lodging.points].reverse().slice(1))wLocal(p);
const south=design.road_branches.find(r=>r.id==='south_herb_spur');for(const p of south.points.slice(1))wLocal(p);
const herbs=g.state().player.inventory.herb||0;cmds('interact');assert.equal(g.state().player.inventory.herb,herbs+1);cmds('interact',{},false);
// Approach the actual authored eastern lake outline from the herb anchor.
// Derive signed distance from its real polygon, not obsolete rectangular X.
// All real movement ticks must stay dry; final contact within the player's
// five-pixel radius + one swept step demonstrates actual shore obstruction.
const polygon=E.water[0].outline;
function shore(p){
 let inside=false,d=Infinity;
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],dx=b[0]-a[0],dy=b[1]-a[1];
  if((a[1]>p.y)!=(b[1]>p.y)&&p.x<a[0]+(b[0]-a[0])*(p.y-a[1])/(b[1]-a[1]))inside=!inside;
  const q=Math.max(0,Math.min(1,((p.x-a[0])*dx+(p.y-a[1])*dy)/(dx*dx+dy*dy)));
  d=Math.min(d,Math.hypot(p.x-a[0]-q*dx,p.y-a[1]-q*dy));
 }
 return inside?-d:d;
}
const beforeShore=g.state().player;
cmds('input',{dx:-1,dy:0});for(let i=0;i<30;i++){g.tick(.075);cmds('input',{dx:-1,dy:0});const s=g.state();terrainCheck(s);assert(shore(s.player)>=4.99,'actual actor entered the lake support radius')}
let landed=g.state();const shoreDistance=shore(landed.player);assert(landed.player.x<beforeShore.x-20&&shoreDistance>=4.99&&shoreDistance<=8.2,`actual lake-only obstruction at authored shoreline: distance ${shoreDistance}`);
cmds('input',{dx:0,dy:0});wLocal(south.points.at(-1));for(const p of [...south.points].reverse().slice(1))wLocal(p);
console.log('PASS actual west road height, guest room reciprocal door, herb and genuine lake collision');
for(const p of design.road.points.slice(1).filter(p=>p[0]<544).slice(0,1))wLocal(p);
const rocky=design.road_branches.find(r=>r.id==='rocky_spur');for(const p of rocky.points.slice(1))wLocal(p);
const ore=g.state().player.inventory.ore||0;cmds('interact');assert.equal(g.state().player.inventory.ore,ore+1);
for(const p of [...rocky.points].reverse().slice(1))wLocal(p);
const main=design.road.points;const mid=main.findIndex(p=>p[0]===352),temple=design.road_branches.find(r=>r.id==='temple_approach');
for(const p of main.slice(3,mid).reverse())wLocal(p);
for(const p of temple.points.slice(1))wLocal(p);
assert.equal(Math.round(g.state().elevation.ground_z_px),28);
cmds('interact');assert.equal(g.state().world_id,'thanh_khe_tay_lo_tinh_quan_ground');
const tExit=g.world().pois.find(x=>x.kind==='door');walk([tExit.x,tExit.y],false);cmds('interact');assert.equal(g.state().world_id,data.id);terrainCheck(g.state());
for(const p of [...temple.points].reverse().slice(1))wLocal(p);
for(const p of [...main.slice(1,3)].reverse())wLocal(p);
const east=design.road_branches.find(r=>r.id==='east_herb_spur');for(const p of east.points.slice(1))wLocal(p);
cmds('interact');for(const p of [...east.points].reverse().slice(1))wLocal(p);
wLocal([1256,416]);walk([25,281]);assert.equal(g.state().world_id,'thanh_khe_thon');near(g.state().elevation.ground_z_px,0);
assert.equal(g.state().player.inventory.ore,ore+1);assert.equal(g.state().player.inventory.herb,herbs+2);
console.log('PASS actual ridge resource, temple reciprocal door/flat height, east herb branch, return seam and exact retained inventory');
// Real purchase; horse seam and graded main approach use same authority.
g=await open(wasm);walk([519,281]);walk([504,281]);walk([504,218]);
cmds('trade',{action:'buy_horse'});cmds('equip_mount',{mount:'horse'});walk([519,281]);walk([25,281]);cmds('mount');walk([-24,281]);assert.equal(g.state().traversal.mode,'horse');
const horseStart=g.state().player.stamina;
for(const p of design.road.points.slice(1,4))wLocal(p);
assert(g.state().elevation.ground_z_px>0&&g.state().player.stamina<horseStart);
cmds('mount');assert.equal(g.state().traversal.mode,'ground');terrainCheck(g.state());
console.log('PASS actual purchased horse same exterior seam and uphill terrain, true stamina drain, safe dismount');
