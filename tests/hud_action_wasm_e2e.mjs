// Actual WASM commands and real authored world data; no mock response or seeded inventory.
import fs from "node:fs";import assert from "node:assert/strict";
const file=process.argv[2];assert(file,"Supply actual engine");
const ui=await import("data:text/javascript;base64,"+fs.readFileSync(new URL("../web/combat-loot-ui.js",import.meta.url)).toString("base64"));
const {groundActionBlock,gatherBlock,equipBlock,craftBlock,localGroundTarget}=ui;
const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,t=""){let b=enc.encode(t),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(b.length)e.web_release(p,b.length)}}
call(e.web_init);
const state=()=>read(e.web_state()),poi=()=>read(e.web_world()).pois;
function cmd(type,args={},ok=true){let r=call(e.web_command,JSON.stringify({type,...args}));assert.equal(r.ok,ok,r.error);return r.state;}
function wait(t){for(let i=0;i<Math.ceil(t*10);i++)e.web_tick(.1)}
function walk(x,y){for(let i=0;i<1500;i++){let s=state(),dx=x-s.player.x,dy=y-s.player.y,d=Math.hypot(dx,dy);if(d<.2){cmd("input",{dx:0,dy:0});return}cmd("input",{dx,dy});e.web_tick(Math.min(.1,d/(s.traversal.speed_px_per_second)));}assert.fail("real route stuck "+x+","+y)}
const block=(type,id)=>{const s=state(),reason=craftBlock(s,poi(),type,id);assert.equal(reason,s.storage.action_checks[`${type}:${id}`],"client matches authoritative action check");return reason;};
assert.equal(state().storage.slot_capacity,10);assert.equal(state().storage.weight_capacity_grams,5000);
assert.equal(gatherBlock(state(),"herb"),state().storage.action_checks["gather:herb"]);
assert(block("trade","buy_pill").includes("thương nhân"));cmd("trade",{action:"buy_pill"},false);
assert.equal(block("craft","blade"),"Cần học nghề Luyện khí.");cmd("craft",{recipe:"blade"},false);
assert.equal(equipBlock(state(),"blade"),state().storage.action_checks["equip:blade"]);assert(equipBlock(state(),"blade").includes("Chưa sở hữu vũ khí"));
walk(519,281);walk(500,234);assert.equal(block("trade","buy_pill"),"");
let s=cmd("trade",{action:"buy_pill"});assert.equal(s.player.inventory.pill,2);assert.equal(s.player.spirit_stones,7);
cmd("use_item",{item:"pill"});assert.equal(state().player.inventory.pill,1);
assert.equal(state().item_catalog.filter(i=>i.quick_action==="use_item").map(i=>i.id).join(","),"pill");
assert(block("trade","sell_herb"),"actual insufficient ingredient reason");cmd("trade",{action:"sell_herb"},false);
console.log("PASS actual remote craft/trade rejection and nearby affordability/real pill consumption match UI");
gather: {
 walk(519,281);walk(936,280);walk(936,216);walk(959,180);cmd("interact");wait(18.1);cmd("interact");walk(936,216);walk(936,280);walk(900,267);walk(908,247);walk(908,200);
 assert.equal(block("craft","blade"),"Cần học nghề Luyện khí.");cmd("craft",{recipe:"blade"},false);cmd("learn_profession",{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});
 assert.equal(block("craft","blade"),"");cmd("craft",{recipe:"blade"});assert.equal(state().player.inventory.ore,0);
 assert.equal(equipBlock(state(),"blade"),"");cmd("equip_weapon",{weapon:"blade"});
 assert.equal(equipBlock(state(),"unarmed"),"");cmd("equip_weapon",{weapon:"unarmed"});
 assert.equal(state().player.equipped_weapon,"unarmed");
}
assert(block("craft","fan"),"actual insufficient ore reason");
cmd("drop_storage");assert.equal(state().storage.artifact,null);assert.equal(state().storage.slot_capacity,10);assert.equal(gatherBlock(state(),"herb"),"","base inventory remains available without artifact");
const bag=state().ground_loot.find(l=>l.payload.containers.length);assert(bag);cmd("pickup_loot",{drop_id:bag.id});
console.log("PASS actual authoritative crafting/equip readiness and base inventory after storage loss/recovery");
call(e.web_init);walk(519,281);walk(500,234);cmd("trade",{action:"buy_horse"});cmd("equip_mount",{mount:"horse"});
assert.equal(state().traversal.selected,"horse");cmd("drop_item",{item_id:"spirit_stone",quantity:1});
assert(localGroundTarget(state()));cmd("mount");
assert.equal(groundActionBlock(state()),"Hạ ngự trước khi hành động.");
assert.equal(localGroundTarget(state()),undefined);
assert.equal(equipBlock(state(),"unarmed"),"Hạ ngự trước khi hành động.");
assert.equal(block("trade","buy_pill"),"Hạ ngự trước khi hành động.");
for(const [type,args] of [["equip_weapon",{weapon:"unarmed"}],["use_item",{item:"pill"}],["meditate",{active:true}],["drop_storage",{}],["trade",{action:"sell_herb"}]])cmd(type,args,false);
cmd("mount");assert.equal(groundActionBlock(state()),"");assert(localGroundTarget(state()));
console.log("PASS actual mounted UI readiness for inventory, loot, commerce and normal ground commands");
