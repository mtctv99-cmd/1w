// Genuine previously released and candidate engines: no injected coordinates or items.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const [candidate,prior]=process.argv.slice(2);assert(candidate&&prior,'candidate and prior WASM required');
const enc=new TextEncoder(),dec=new TextDecoder();
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const NW='thanh_khe_tay_bac_lo',TH='thanh_ha_tran',origin=[-3328,-135];
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(f,s='')=>{const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(f(p,b.length));}finally{if(p)e.web_release(p,b.length);}};
 const res=call(e.web_init,save);assert(res.player,JSON.stringify(res));
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:d=>e.web_tick(d),cmd(type,args={},ok=true){const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state;}};
}
let g=await open(prior), steps=0, crossings=[];
const S=()=>g.state(),pos=()=>[S().player.x,S().player.y],gp=()=>S().exterior.player_global;
function walk(x,y,global=false,sprint=false){
 for(let i=0;i<4500;i++){
 const s=S(),p=global?gp():pos(),dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
 if(d<.24){g.cmd('input',{dx:0,dy:0});return;}
 const max=Math.max(s.traversal.speed_px_per_second,(92+s.player.realm*7)*(sprint?1.45:1)),dt=Math.min(.075,d/max);
 g.cmd('input',{dx,dy,sprint});g.tick(dt);steps++;
 const t=S(),q=global?gp():pos();
 assert(Math.hypot(q[0]-p[0],q[1]-p[1])<=max*dt+.2,'unexpected jump');
 if(global&&s.world_id!==t.world_id){crossings.push({a:s.world_id,b:t.world_id,p,q});assert(Math.abs(s.elevation.ground_z_px-t.elevation.ground_z_px)<1)}
 }assert.fail('route stuck '+JSON.stringify({target:[x,y],world:S().world_id,pos:pos(),global:global?gp():null}));
}
function route(pts){for(const p of pts)walk(...p)}
function wait(t){while(t>0){const dt=Math.min(t,.05);g.tick(dt);t-=dt}}
route([[519,281],[504,281],[504,218]]);
g.cmd('trade',{action:'buy_horse'}).player;g.cmd('equip_mount',{mount:'horse'});
route([[504,281],[519,281],[20,281]]);walk(-56,281,true);
route([[1072,416],[896,390],[720,385],[608,385],[568,354],[544,300],[352,248],[64,224],[20,224]]);
walk(-1320,89,true);assert.equal(S().world_id,NW);
route([[960,224],[768,192],[608,154],[416,122],[192,96],[64,96]]);
const raw=g.save();const priorPlayer=S().player;g=await open(candidate,JSON.stringify(raw));assert.deepEqual(S().player,priorPlayer);assert.deepEqual(g.save().quest_progress,raw.quest_progress);
walk(20,96);g.cmd('mount');assert.equal(S().traversal.mode,'horse');
walk(-2328,-39,true);assert.equal(S().world_id,TH);
walk(-2284,-39,true);assert.equal(S().world_id,NW);
g.cmd('mount');walk(-2328,-39,true,true);assert.equal(S().world_id,TH);
assert.equal(S().traversal.mode,'ground');assert.deepEqual(S().exterior.origin_px,origin);
let saved=g.save();g=await open(candidate,JSON.stringify(saved));assert.deepEqual(g.save(),saved);
console.log('PASS actual prior 0.25.2 horse-mounted seam roundtrip, walking sprint crossing, prior and new save roundtrip');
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
 if(safe(start,target))return walk(...target);
 const source=closest(start),end=closest(target),prev=new Map([[source,null]]),queue=[source];for(let i=0;i<queue.length&&!prev.has(end);i++){let k=queue[i],x=k%nx,y=Math.floor(k/nx);for(const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1]]){let u=x+dx,v=y+dy,n=v*nx+u;if(u<0||v<0||u>=nx||v>=ny||prev.has(n)||!safe(at(k),at(n)))continue;prev.set(n,k);queue.push(n);}}
 assert(prev.has(end),'room POI no actual geometry path');let pts=[target];for(let k=end;k!==null;k=prev.get(k))pts.push(at(k));pts.reverse();let cur=start;
 for(let i=0;i<pts.length;){let j=i;while(j+1<pts.length&&safe(cur,pts[j+1]))j++;walk(...pts[j]);cur=pts[j];i=j+1;}
}

const town=g.world();
const gates=town.pois.filter(p=>p.kind==='door');assert.equal(gates.length,4);
for(const door of gates){
 pathRoom(g,[door.x,door.y]);g.cmd('interact');assert.equal(S().world_id,door.target_world);
 const room=g.world(),interiorRaw=g.save();g=await open(candidate,JSON.stringify(interiorRaw));assert.deepEqual(g.save(),interiorRaw);
 for(const p of room.pois.filter(p=>p.kind==='rest')){
 pathRoom(g,[p.x,p.y]);g.cmd('interact');assert(S().player.resting);g.cmd('interact');assert(!S().player.resting);
 }
 for(const p of room.pois.filter(p=>p.kind==='blacksmith'))pathRoom(g,[p.x,p.y]);
 const exit=room.pois.find(p=>p.kind==='door');pathRoom(g,[exit.x,exit.y]);g.cmd('interact');assert.equal(S().world_id,TH);
 assert(Math.hypot(pos()[0]-exit.target_spawn[0],pos()[1]-exit.target_spawn[1])<.2);
}
console.log('PASS all four actual interiors with reciprocal door interactions/return, four beds, physical forge route & interior save reload');
const before=g.save();g.cmd('trade',{action:'buy_pill'},false);
for(const p of town.pois.filter(p=>['herb','ore'].includes(p.kind))){
 pathRoom(g,[p.x,p.y]);let before=S();g.cmd('interact');assert.equal(S().player.inventory[p.kind],(before.player.inventory[p.kind]||0)+1);assert.equal(S().player.cultivation,before.player.cultivation);assert(S().resource_timers[p.id]>0);g.cmd('interact',{},false);
 const a=g.save();g=await open(candidate,JSON.stringify(a));assert.deepEqual(g.save(),a);
}
const trader=town.pois.find(p=>p.kind==='trader');pathRoom(g,[trader.x,trader.y]);
let coins=S().player.spirit_stones,herbs=S().player.inventory.herb;g.cmd('trade',{action:'sell_herb'});assert.equal(S().player.inventory.herb,herbs-1);assert(S().player.spirit_stones>coins);
const qty=S().player.spirit_stones;const dropped=g.cmd('drop_item',{item_id:'spirit_stone',quantity:qty}).ground_loot.find(q=>q.payload.stacks.spirit_stone===qty);assert(dropped);assert.equal(S().player.spirit_stones,0);g.cmd('pickup_loot',{drop_id:dropped.id});assert.equal(S().player.spirit_stones,qty);g.cmd('pickup_loot',{drop_id:dropped.id},false);
assert.equal(S().player.cultivation,before.player.cultivation);assert.deepEqual(g.save().quest_progress,before.quest_progress);
console.log('PASS new district real resource interactions, resource cooldown/save, trader denial/sale, physical currency drop/pickup, unchanged cultivation/quest');
pathRoom(g,[896,96]);walk(1000,96);
const edge=[994,56];pathRoom(g,edge);for(let i=0;i<25;i++){g.cmd('input',{dx:1,dy:0});g.tick(.05)}
assert.equal(S().world_id,TH);assert(pos()[0]<=1019.1);g.cmd('input',{dx:0,dy:0});
pathRoom(g,[1000,96]);wait(3);
const tap=dx=>{g.cmd('dodge_gesture_begin',{dx,dy:0});return g.cmd('dodge_gesture_release',{dx,dy:0})};
const prev=gp();tap(1);wait(.05);tap(1);assert.equal(S().world_id,NW);assert(Math.abs(gp()[0]-prev[0]-100)<.4);wait(3);
const prev2=gp();tap(-1);wait(.05);tap(-1);assert.equal(S().world_id,TH);assert(Math.abs(gp()[0]-prev2[0]+100)<.4);
console.log('PASS unauthorized edge walk blocked, actual double blink crosses seam both ways');

console.log(JSON.stringify({candidate:sha(candidate),prior:sha(prior),steps,crossings,final:gp()},null,2));
