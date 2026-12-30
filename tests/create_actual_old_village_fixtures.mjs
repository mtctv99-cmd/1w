import assert from "node:assert/strict";
import fs from "node:fs";
const durableLife=(life)=>({...life,residents:life.residents.map(n=>[n.id,n.world_id,n.household_id,n.appearance_id,n.x,n.y,n.facing,n.energy,n.hunger,n.carried_grain,n.carried_meals,n.carried_herbs,n.carried_by,n.indoors])});

const path=process.argv[2]||"wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm";
async function open(save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const invoke=(fn,text="")=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length);}};
 invoke(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=invoke(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;}};
}
const candidateDir=process.argv[3],out=process.argv[4],startSave=process.argv[5];assert(candidateDir&&out&&startSave);fs.mkdirSync(out,{recursive:true});let g=await open(fs.readFileSync(startSave,"utf8"));
const town=g.world();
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
function walk(x,y){
 for(let i=0;i<500;i++){const p=g.state().player,d=Math.hypot(x-p.x,y-p.y);if(d<.24){g.cmd({type:"input",dx:0,dy:0});return;}
  g.cmd({type:"input",dx:x-p.x,dy:y-p.y});g.tick(Math.min(.10,d/(92+p.realm*7)));
 }
 assert.fail("Actual walk stuck to "+x+","+y+" from "+JSON.stringify(g.state().player));
}
function approach(x,y){
 const w=g.world(),p=g.state().player;const a=[p.x,p.y],goal=[x,y];if(segment(w,a,goal)){walk(x,y);return;}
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
 for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&segment(w,current,points[j+1]))j++;walk(...points[j]);current=points[j];i=j+1;}
}

const metadata=[];
function candidate(w){const file=w.id==='thanh_khe_thon'?'town.json':w.id==='thanh_khe_tay_lo'?'tay_lo.json':w.id+'.json';return JSON.parse(fs.readFileSync(candidateDir+'/'+file,'utf8'));}
async function capture(label){const base=g.save(),w=g.world(),p=g.state().player;g.cmd({type:'drop_item',item_id:'spirit_stone',quantity:1});g.cmd({type:'drop_storage'});const save=g.save();const file=label+'.json';fs.writeFileSync(out+'/'+file,JSON.stringify(save));metadata.push({file,scene:w.id,old:[p.x,p.y],candidateBlocked:w.id==='thanh_khe_ngoai_vuc'||w.id.includes('_tay_lo')?false:blocked(candidate(w),p.x,p.y),drops:save.zone_states[w.id].ground_loot.map(d=>d.id)});g=await open(JSON.stringify(base));}
function target(w,wanted,side){const n=candidate(w),p=g.state().player;const points=[];for(let y=6;y<w.height-5;y+=4)for(let x=6;x<w.width-5;x+=4){if(side==='west'&&x>=w.river.x||side==='east'&&x<=w.river.x+w.river.width)continue;if(!blocked(w,x,y)&&blocked(n,x,y)===wanted)points.push([x,y]);}points.sort((a,b)=>dist(a,[p.x,p.y])-dist(b,[p.x,p.y])||a[1]-b[1]||a[0]-b[0]);for(const point of points.slice(0,25)){try{approach(...point);return true;}catch(e){}}return false;}
async function fixtureRoom(){const w=g.world();assert(w.interior);assert(target(w,false),'no valid old/new point '+w.id);await capture(w.id+'-valid');assert(target(w,true),'no newly blocked actual old point '+w.id);await capture(w.id+'-blocked');}
assert(g.world().id===town.id);assert(target(town,false,'east'));await capture('town-east-valid');assert(target(town,true,'east'));await capture('town-east-blocked');assert(target(town,false,'west'));await capture('town-west-valid');if(target(town,true,'west'))await capture('town-west-blocked');
for(const door of town.pois.filter(p=>p.kind==='door')){approach(door.x,door.y);g.cmd({type:'interact'});assert.equal(g.world().id,door.target_world);await fixtureRoom();
 if(g.world().interior.building_id==='tea'){
  let stair=g.world().pois.find(p=>p.id==='tea_stair_up');approach(stair.x,stair.y);g.cmd({type:'interact'});assert.equal(g.world().interior.floor,1);await fixtureRoom();
  stair=g.world().pois.find(p=>p.id==='tea_stair_attic');approach(stair.x,stair.y);g.cmd({type:'interact'});assert.equal(g.world().interior.floor,2);await fixtureRoom();
  stair=g.world().pois.find(p=>p.id==='tea_attic_down');approach(stair.x,stair.y);g.cmd({type:'interact'});assert.equal(g.world().interior.floor,1);stair=g.world().pois.find(p=>p.id==='tea_stair_down');approach(stair.x,stair.y);g.cmd({type:'interact'});assert.equal(g.world().interior.floor,0);
 }
 const exit=g.world().pois.find(p=>p.target_world===town.id);approach(exit.x,exit.y);g.cmd({type:'interact'});assert.equal(g.world().id,town.id);
}
// Real unchanged exterior seam crossing and corpse in field, using actual commands.
approach(990,281);walk(1018,281);await capture('town-east-seam-valid');
function globalWalk(x,y){for(let i=0;i<1400;i++){const s=g.state(),p=s.exterior.player_global,dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){g.cmd({type:'input',dx:0,dy:0});return;}g.cmd({type:'input',dx,dy});g.tick(Math.min(.1,d/92));}assert.fail('actual exterior seam blocked');}
globalWalk(1096,281);assert.equal(g.world().id,'thanh_khe_ngoai_vuc');walk(600,416);const boarId='field_boar_river';for(let i=0;i<4&&g.state().mobs.find(m=>m.id===boarId).hp>0;i++){let m=g.state().mobs.find(m=>m.id===boarId);g.cmd({type:'cast',slot:'q',aim:{mode:'pointer',x:m.x,y:m.y}});if(g.state().mobs.find(m=>m.id===boarId).hp>0)for(let j=0;j<15;j++)g.tick(.1);}
assert(g.state().corpses.some(c=>c.mob_id===boarId),'actual corpse');await capture('field-corpse-unchanged');
// The 0.18 source is the first engine with a third contiguous western zone.
if(process.env.MIGRATION_INCLUDE_WEST==='1'){
 const westRouteSave=fs.readFileSync(startSave,'utf8');
 g=await open(westRouteSave);
 if(g.world().id===town.id){
  approach(519,281);approach(20,281);await capture('town-west-seam-valid');
  globalWalk(-56,281);assert.equal(g.world().id,'thanh_khe_tay_lo');await capture('west-exterior-unchanged');
  for(const point of [[1072,416],[896,390],[720,385],[706,344],[706,305]])walk(...point);
  g.cmd({type:'interact'});assert.equal(g.world().id,'thanh_khe_tay_lo_tinh_quan_ground');await capture('west-temple-unchanged');walk(72,105);g.cmd({type:'interact'});
  for(const point of [[706,350],[706,385],[650,385],[608,385],[568,354],[544,300],[508,284],[488,242]])walk(...point);
  g.cmd({type:'interact'});assert.equal(g.world().id,'thanh_khe_tay_lo_guest_ground');await capture('west-lodge-unchanged');
 }
}
fs.writeFileSync(out+'/index.json',JSON.stringify(metadata,null,2));console.log('ACTUAL old save fixtures',metadata.length,'floor scenes',new Set(metadata.filter(x=>x.scene.includes('_ground')||x.scene.includes('_second')||x.scene.includes('_attic')).map(x=>x.scene)).size,metadata.filter(m=>m.candidateBlocked).length,'newly blocked');
