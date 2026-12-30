import assert from "node:assert/strict";
import fs from "node:fs";

const path=process.argv[2]||"wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm";
async function open(save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const invoke=(fn,text="")=>{const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;try{if(p)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(p)e.web_release(p,b.length);}};
 invoke(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),cmd(c,ok=true){const r=invoke(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;}};
}
let g=await open();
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

const scene=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/npc-scenes.js',import.meta.url)).toString('base64'));
const anim=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/npc-animation.js',import.meta.url)).toString('base64'));
const art=JSON.parse(fs.readFileSync(new URL('../web/assets/npc-animations/manifest.json',import.meta.url)));
const {visibleSceneNpcs,currentSceneNpc}=scene;
const seenOutdoor=new Set(),seenIndoor=new Set(),seenTasks=new Set();
let exteriorFrames=0,interiorFrames=0,indoorInfants=0,actualActorSamples=0;
function inspect(){
 const s=g.state(), actors=visibleSceneNpcs(s),ids=new Set(actors.map(n=>n.id));
 assert.equal(ids.size,actors.length,'no duplicate actor IDs');
 if(s.exterior){
   exteriorFrames++;
   const expected=s.exterior.visible_zones.flatMap(z=>z.npcs.map(n=>({...n,x:n.x+z.origin_px[0],y:n.y+z.origin_px[1]})));
   assert.equal(actors.length,expected.length);
   for(const a of actors){
     assert(!a.indoors);const e=expected.find(n=>n.id===a.id);
     assert(e);assert.deepEqual([a.x,a.y],[e.x,e.y]);seenOutdoor.add(a.id);
   }
 }else{
   interiorFrames++;
   assert.deepEqual(actors,s.npcs,'actual interior actors included, never hidden due indoors flag');
   for(const a of actors){assert(a.indoors);assert(currentSceneNpc(a,s.world_id));seenIndoor.add(a.id);}
 }
 for(const a of actors){
   const variant=art.variants[art.appearance_aliases[a.appearance_id]||a.appearance_id];
   assert(variant,'missing exact actual appearance '+a.appearance_id);
   seenTasks.add(a.task);
   if(a.age_group==='infant'){
     const caregiver=actors.find(n=>n.id===a.carried_by);assert(caregiver,'same-scene caregiver');
     assert.equal(a.world_id,caregiver.world_id);assert.deepEqual([a.x,a.y],[caregiver.x,caregiver.y]);
     const list=anim.npcActionCandidates({role:a.role,speed:0,moving:a.moving,activity:a.activity,ageGroup:a.age_group,task:a.task,carried:true,talking:false});
     assert.deepEqual(list,['carried']);assert(variant.animations.carried[caregiver.facing]);
     if(!s.exterior)indoorInfants++;
   }
   actualActorSamples++;
 }
}
for(let i=0;i<2500;i++){g.tick(.2);inspect();}
const home=town.pois.find(p=>p.id==='home_b_entrance');
assert(home);approach(home.x,home.y);g.cmd({type:'interact'});
assert.equal(g.state().world_id,home.target_world);assert.equal(g.state().exterior,null);
for(let i=0;i<2500;i++){g.tick(.2);inspect();}
assert(seenIndoor.has('town_moc_nhi'),'actual mother visited current house scene');
assert(seenIndoor.has('town_chau_nam'),'actual infant visited current house scene');
assert(indoorInfants>0,'actual carried infant rendered in interior');
assert(seenOutdoor.has('town_moc_nhi'),'actual caregiver also outside');
const saved=g.save(),before=g.state();g=await open(JSON.stringify(saved));
assert.equal(g.state().world_id,before.world_id);
assert.equal(g.state().world_hour,before.world_hour);assert.equal(g.state().world_day,before.world_day);
inspect();
console.log(JSON.stringify({actualWasm:true,exteriorFrames,interiorFrames,actualActorSamples,indoorInfants,seenIndoor:[...seenIndoor],seenOutdoor:[...seenOutdoor],seenTasks:[...seenTasks]}));
