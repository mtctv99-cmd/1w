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
const seen=new Set();
for(const door of town.pois.filter(p=>p.kind==="door")){
 approach(door.x,door.y);
 const after=g.cmd({type:"interact"});assert.equal(after.world_id,door.target_world);
 const room=g.world();assert.equal(room.interior.floor,0);assert.equal(room.interior.parent_zone_id,town.id);
 seen.add(room.interior.building_id);assert.equal(after.exterior,null);
 assert.equal(after.chunk_interest.zone_id,room.id);
 assert.deepEqual(after.chunk_interest.current,{cx:0,cy:0});
 for(const p of Object.values(room.interior.resident_anchors||{}))assert(!blocked(room,...p));
 // Actual save/reload preserves position and floor, including old household/quest data.
 const save=g.save(),life=g.state().village_life;g=await open(JSON.stringify(save));
 assert.equal(g.state().world_id,room.id);assert.deepEqual([g.state().player.x,g.state().player.y],[save.player.x,save.player.y]);
 assert.deepEqual(g.save().quest_progress,save.quest_progress);assert.deepEqual(durableLife(g.state().village_life),durableLife(life));
 const bed=room.pois.find(p=>p.kind==="rest");
 if(bed){approach(bed.x,bed.y);g.cmd({type:"interact"});assert(g.state().player.resting);g.tick(.1);assert(g.state().player.resting);}
 if(room.interior.building_id==="sect_shrine"){const altar=room.pois.find(p=>p.kind==="altar");approach(altar.x,altar.y);const c=g.state().player.cultivation;g.cmd({type:"interact"});g.tick(.1);assert(g.state().player.cultivation>=c);}
 const exit=room.pois.find(p=>p.target_world===town.id);approach(exit.x,exit.y);
 const out=g.cmd({type:"interact"});assert.equal(out.world_id,town.id);
 assert.deepEqual([out.player.x,out.player.y],exit.target_spawn);assert(!out.player.resting);
 console.log("PASS physical door, floor reload, optional bed/altar and paired exterior return:",room.id);
}
assert.deepEqual([...seen].sort(),town.buildings.map(b=>b.id).sort());
// Legitimately mine/gather real outdoor nodes, then craft at actual fixture in workshop.
const herb=town.pois.find(p=>p.id==="herb_a"),herb2=town.pois.find(p=>p.id==="herb_b"),
 ore=town.pois.find(p=>p.id==="ore_a"),ore2=town.pois.find(p=>p.id==="ore_b");
for(const p of [herb,herb2,ore,ore2]){approach(p.x,p.y);g.cmd({type:"interact"});}
for(const [bid,recipe] of [["apothecary","pill"],["forge","blade"]]){
 const door=town.pois.find(p=>p.id===bid+"_entrance");approach(door.x,door.y);g.cmd({type:"interact"});
 const room=g.world(),fixture=room.pois.find(p=>p.fixture);
 assert(fixture);approach(fixture.x,fixture.y);
 g.cmd({type:"learn_profession",profession_id:recipe==="pill"?"alchemy":"smithing",source_kind:"poi",source_id:recipe==="pill"?"apothecary_bench":"forge_workbench_service"});
 const before=g.state().player;
 g.cmd({type:"craft",recipe});const after=g.state().player;
 if(recipe==="pill"){assert.equal(after.inventory.pill,(before.inventory.pill||0)+1);assert.equal(after.inventory.herb,before.inventory.herb-2);}
 else {assert.equal(after.weapons.blade,1);assert.equal(after.inventory.ore,before.inventory.ore-2);}
 const exit=room.pois.find(p=>p.target_world===town.id);approach(exit.x,exit.y);g.cmd({type:"interact"});
}
console.log("PASS all 10 outdoor buildings enterable via actual paired doors, real indoor crafting from gathered ingredients, floor/quest/household persistence");
