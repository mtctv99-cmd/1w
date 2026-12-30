import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real Rust WASM command path; no injected state.
import assert from "node:assert/strict";
import fs from "node:fs";
const durableLife=(life)=>({...life,residents:life.residents.map(n=>[n.id,n.world_id,n.household_id,n.appearance_id,n.x,n.y,n.facing,n.energy,n.hunger,n.carried_grain,n.carried_meals,n.carried_herbs,n.carried_by,n.indoors])});

const file=process.argv[2] || "wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm";
async function open(save=""){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
 const e=instance.exports, enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 const call=(fn,text="")=>{
  const b=enc.encode(text),p=b.length?e.web_alloc(b.length):0;
  try {if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}
  finally{if(b.length)e.web_release(p,b.length);}
 };
 if(!save)save=await legacySkillSave();
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:t=>e.web_tick(t),
  cmd(c,ok=true){const r=call(e.web_command,JSON.stringify(c));assert.equal(r.ok,ok,r.error);return r.state;},
  walk(x,y){
   for(let i=0;i<400;i++){
    const p=this.state().player,d=Math.hypot(x-p.x,y-p.y);
    if(d<.25){this.cmd({type:"input",dx:0,dy:0});return;}
    this.cmd({type:"input",dx:x-p.x,dy:y-p.y});
    this.tick(Math.min(.1,d/(92+p.realm*7)));
   }
   assert.fail("Blocked: "+JSON.stringify(this.state().player)+" -> "+x+","+y)
  }
 };
}
let game=await open();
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
function approach(x,y){
 const w=game.world(),p=game.state().player;const a=[p.x,p.y],goal=[x,y];if(segment(w,a,goal)){game.walk(x,y);return;}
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
 for(let i=0;i<points.length;){let j=i;while(j+1<points.length&&segment(w,current,points[j+1]))j++;game.walk(...points[j]);current=points[j];i=j+1;}
}

const poi=id=>{const p=game.world().pois.find(p=>p.id===id);assert(p,id);return p;};
const go=id=>{const p=poi(id);approach(p.x,p.y);return p;};

const enter=(id,level)=>{game.cmd({type:"interact"});assert.equal(game.state().world_id,id);if(level!==undefined){assert.equal(game.world().interior.floor,level);assert.equal(game.state().chunk_interest.zone_id,id);assert.equal(game.state().exterior,null);assert.deepEqual(game.state().chunk_interest.current,{cx:0,cy:0});}};
const start=game.state();assert.equal(start.exterior.space_id,"thanh_khe_exterior");
game.cmd({type:"interact"},false);
go("tea_entrance");enter("thanh_khe_tea_ground",0);
assert.deepEqual(game.state().player.inventory,start.player.inventory);
go("tea_innkeeper");game.cmd({type:"trade",action:"buy_pill"});assert.equal(game.state().player.inventory.pill,(start.player.inventory.pill||0)+1);
go("tea_stair_up");enter("thanh_khe_tea_second",1);
const bed=go("tea_guest_bed_b");
game.cmd({type:"skill",slot:"e",x:bed.x,y:bed.y});
let p=game.state().player, qi=p.qi, cult=p.cultivation;
game.cmd({type:"interact"});assert(game.state().player.resting);
game.tick(.2);assert(game.state().player.qi>qi);assert.equal(game.state().player.cultivation,cult);
const life=game.state().village_life;
const save=game.save();game=await open(JSON.stringify(save));
assert.deepEqual(durableLife(game.state().village_life),durableLife(life));
assert.equal(game.state().world_id,"thanh_khe_tea_second");
assert.deepEqual(game.state().player.inventory,save.player.inventory);
assert.deepEqual([game.state().player.x,game.state().player.y],[save.player.x,save.player.y]);
assert.equal(game.state().player.resting,false);
assert.deepEqual(game.save().quest_progress,save.quest_progress);
// Furniture and cutaway wall prevent moving through them.
game.cmd({type:"input",dx:0,dy:1});
for(let i=0;i<10;i++)game.tick(.1),game.cmd({type:"input",dx:0,dy:1});
game.cmd({type:"input",dx:0,dy:0});
const bedProp=game.world().props.find(p=>p.id==="tea_bed_2");assert(bedProp);assert(game.state().player.y<=bedProp.y-bedProp.block_size[1]/2-5+.2);
go("tea_stair_attic");enter("thanh_khe_tea_attic",2);
const attic=game.save();game=await open(JSON.stringify(attic));
assert.equal(game.state().world_id,"thanh_khe_tea_attic");
go("tea_attic_down");enter("thanh_khe_tea_second",1);
go("tea_stair_down");enter("thanh_khe_tea_ground",0);
const teaExit=go("tea_exit");enter("thanh_khe_thon");
assert.deepEqual([game.state().player.x,game.state().player.y],teaExit.target_spawn);
go("home_d_entrance");enter("thanh_khe_home_d_ground",0);
go("home_guest_bed");game.cmd({type:"interact"});assert(game.state().player.resting);
approach(...game.world().spawn);assert.equal(game.state().player.resting,false);
const homeExit=go("home_exit");enter("thanh_khe_thon");
assert.deepEqual([game.state().player.x,game.state().player.y],homeExit.target_spawn);
console.log("PASS actual WASM: physical door -> tea ground/trade -> upstairs/rest without tu vi -> attic -> saved floor reload -> paired down/exit -> house rest/exit; actual furniture collision, chunk IDs, inventory and quest state retained.");
