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
const walk=(...pts)=>pts.forEach(([x,y])=>game.walk(x,y));
const enter=(id,level)=>{game.cmd({type:"interact"});assert.equal(game.state().world_id,id);if(level!==undefined){assert.equal(game.world().interior.floor,level);assert.equal(game.state().chunk_interest.zone_id,id);assert.equal(game.state().exterior,null);assert.deepEqual(game.state().chunk_interest.current,{cx:0,cy:0});}};
const start=game.state();assert.equal(start.exterior.space_id,"thanh_khe_exterior");
game.cmd({type:"interact"},false);
walk([519,281],[504,281],[504,198]);enter("thanh_khe_tea_ground",0);
assert.deepEqual(game.state().player.inventory,start.player.inventory);
walk([160,106],[65,105]);game.cmd({type:"trade",action:"buy_pill"});assert.equal(game.state().player.inventory.pill,(start.player.inventory.pill||0)+1);
walk([160,106],[264,106]);enter("thanh_khe_tea_second",1);
walk([186,137]);
game.cmd({type:"skill",slot:"e",x:186,y:137});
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
assert(game.state().player.y<156);
walk([186,137],[52,137],[52,90]);enter("thanh_khe_tea_attic",2);
const attic=game.save();game=await open(JSON.stringify(attic));
assert.equal(game.state().world_id,"thanh_khe_tea_attic");
walk([202,90]);enter("thanh_khe_tea_second",1);
walk([202,130],[202,90]);enter("thanh_khe_tea_ground",0);
walk([160,106],[160,231]);enter("thanh_khe_thon");
assert.deepEqual([game.state().player.x,game.state().player.y],[472,218]);
walk([472,281],[272,281],[272,240]);enter("thanh_khe_home_d_ground",0);
walk([42,125]);game.cmd({type:"interact"});assert(game.state().player.resting);
walk([96,130]);assert.equal(game.state().player.resting,false);
walk([96,169]);enter("thanh_khe_thon");
assert.deepEqual([game.state().player.x,game.state().player.y],[272,275]);
console.log("PASS actual WASM: physical door -> tea ground/trade -> upstairs/rest without tu vi -> attic -> saved floor reload -> paired down/exit -> house rest/exit; actual furniture collision, chunk IDs, inventory and quest state retained.");
