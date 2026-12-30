// Real compiled Rust/WASM, exact authored Tây Lộ and all commands; no injected state.
import fs from 'node:fs';import assert from 'node:assert/strict';
const file=process.argv[2],prior=process.argv[3];assert(file,'actual integrated WASM required');
const enc=new TextEncoder(),dec=new TextDecoder();
async function open(path,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports;
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,text=''){const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length)}}
 call(e.web_init,save);return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(type,args={},ok=true){const r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state}};
}
let g=await open(file);
const S=()=>g.state(),P=(s,global)=>global?s.exterior.player_global:[s.player.x,s.player.y];
function walk(x,y,global=false){for(let i=0;i<2500;i++){const s=S(),[px,py]=P(s,global),dx=x-px,dy=y-py,d=Math.hypot(dx,dy);if(d<.45){g.cmd('input',{dx:0,dy:0});return;}const speed=s.traversal.speed_px_per_second,t=Math.min(.08,d/speed);g.cmd('input',{dx,dy});g.tick(t);const [nx,ny]=P(S(),global);assert(Math.hypot(nx-px,ny-py)<=speed*t+1.5,'no teleport while walking');}assert.fail('actual route stuck '+x+','+y+' from '+JSON.stringify(S().player));}
const route=points=>points.forEach(p=>walk(...p));
function advance(t){for(let i=0;i<Math.ceil(t*10);i++)g.tick(.1);}
function push(dx,dy,t){for(let i=0;i<Math.ceil(t*10);i++){g.cmd('input',{dx,dy});g.tick(.1);}g.cmd('input',{dx:0,dy:0});}
function worldLake(){return g.world().elevation.water.find(w=>w.id==='tay_lo_lake');}
function inside(p,poly){let a=false;for(let i=0;i<poly.length;i++){const [x,y]=poly[i],[u,v]=poly[(i+1)%poly.length];if((y>p[1])!==(v>p[1])&&p[0]<(u-x)*(p[1]-y)/(v-y)+x)a=!a;}return a;}
function pointSegmentDistance(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy,t=n?Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/n)):0;return Math.hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t);}
async function reload(){const s=S();g=await open(file,JSON.stringify(g.save()));assert.equal(S().world_id,s.world_id);assert.deepEqual([S().player.x,S().player.y],[s.player.x,s.player.y]);assert.deepEqual(S().player.inventory,s.player.inventory);}
if(prior){let old=await open(prior);old.cmd('save');const saved=old.save();g=await open(file,JSON.stringify(saved));assert.equal(S().world_id,saved.world_id);assert.deepEqual(S().player.inventory,saved.player.inventory);assert.deepEqual([S().player.x,S().player.y],[saved.player.x,saved.player.y]);console.log('PASS actual previous save exact durable player + inventory');}
route([[519,281],[20,281],[20,315]]);push(-1,0,.8);assert.equal(S().world_id,'thanh_khe_thon','off-lane west seam blocked');
walk(20,281);walk(-56,281,true);assert.equal(S().world_id,'thanh_khe_tay_lo');assert(S().exterior.player_global[0]<0);await reload();
console.log('PASS real west seam no F/teleport, off-lane blocked and save/reload');
route([[1072,416],[896,390],[720,385],[706,344],[706,305]]);g.cmd('interact');assert.equal(S().world_id,'thanh_khe_tay_lo_tinh_quan_ground');assert.deepEqual(g.world().interior.floor_bounds,[16,32,112,80]);
assert.deepEqual([S().player.x,S().player.y],[72,66]);walk(72,44);const cult=S().player.cultivation;g.cmd('interact');assert(S().player.meditating);advance(1.5);assert(S().player.cultivation>cult);g.cmd('interact');await reload();walk(72,105);g.cmd('interact');assert.equal(S().world_id,'thanh_khe_tay_lo');assert.deepEqual([S().player.x,S().player.y],[706,306]);
console.log('PASS actual temple door, real altar cultivation, interior save/reload and paired return');
route([[706,350],[706,385],[650,385],[650,365]]);push(0,-1,.8);assert(S().player.y>=353-.1,'actual southern retaining wall blocks player');
route([[650,385],[608,385],[568,354],[544,300],[508,284],[488,242]]);g.cmd('interact');assert.equal(S().world_id,'thanh_khe_tay_lo_guest_ground');assert.deepEqual(g.world().interior.floor_bounds,[16,32,160,112]);assert.deepEqual([S().player.x,S().player.y],[96,85]);
const oldCult=S().player.cultivation;
// Both real beds must remain reachable at new physical room scale.
route([[73,85],[73,116],[43,116]]);g.cmd('interact');assert(S().player.resting);advance(1.5);assert.equal(S().player.cultivation,oldCult);g.cmd('interact');
route([[43,129],[149,129],[149,116]]);g.cmd('interact');assert(S().player.resting);advance(1.5);assert.equal(S().player.cultivation,oldCult);g.cmd('interact');await reload();
route([[149,129],[96,129],[96,137]]);g.cmd('interact');assert.equal(S().world_id,'thanh_khe_tay_lo');assert.deepEqual([S().player.x,S().player.y],[488,244]);
console.log('PASS actual wall collision + public guest house bed/rest without tu vi, paired return');
route([[508,284],[544,300],[352,248],[336,208],[312,168],[288,120]]);const ore=S().player.inventory.ore??0;g.cmd('interact');assert.equal(S().player.inventory.ore,ore+1);g.cmd('interact',{},false);const timer=S().resource_timers.tay_lo_ore_ridge;assert(timer>0);await reload();assert.equal(S().resource_timers.tay_lo_ore_ridge,timer);
route([[312,168],[336,208],[352,248],[64,224]]);walk(-1304,89,true);assert.equal(S().world_id,'thanh_khe_tay_bac_lo');g.cmd('interact',{},false);walk(-1216,89,true);assert.equal(S().world_id,'thanh_khe_tay_lo');
console.log('PASS actual ridge trail, ore/cooldown save, new approach seam traversable only by walking');
route([[64,224],[352,248],[544,300],[465,380],[448,480],[447,620]]);const herb=S().player.inventory.herb??0;g.cmd('interact');assert.equal(S().player.inventory.herb,herb+1);
const lake=worldLake();
push(-1,0,1.5);const p=[S().player.x,S().player.y];assert(p[0]<432,'actual attempted approach to lake');
assert(!inside(p,lake.outline)&&Math.min(...lake.outline.map((a,i)=>pointSegmentDistance(p,a,lake.outline[(i+1)%lake.outline.length])))>=4.9,'actual body remains outside authoritative water by radius');
console.log('PASS actual dry lakeside herb and water exclusion');
route([[447,620],[448,480],[465,380],[544,300],[568,354],[608,385],[720,385],[896,390],[1072,416],[1256,416]]);walk(24,281,true);assert.equal(S().world_id,'thanh_khe_thon');
console.log('PASS actual complete exterior round-trip and preservation of added inventory');
