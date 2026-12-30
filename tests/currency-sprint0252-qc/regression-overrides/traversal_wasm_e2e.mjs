// Actual game commands and authored terrain, previous engine save, no mocks.
import fs from 'node:fs';import assert from 'node:assert/strict';
const file=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm',old=process.argv[3];
async function open(p=file,save=''){const {instance}=await WebAssembly.instantiate(fs.readFileSync(p),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 call(e.web_init,save);return{state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:dt=>e.web_tick(dt)}}
const cmd=(g,type,extra={},ok=true)=>{let r=g.cmd({type,...extra});assert.equal(r.ok,ok,r.error);return r.state;};
function wait(g,t){while(t>1e-5){const d=Math.min(.1,t);g.tick(d);t-=d}}
function walk(g,x,y,global=false){for(let i=0;i<1500;i++){let s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){cmd(g,'input',{dx:0,dy:0});return}cmd(g,'input',{dx,dy});g.tick(Math.min(.1,d/(s.traversal?.speed_px_per_second??(92+s.player.realm*7))));}throw Error('real walk stuck '+x+','+y)}
const toggle=g=>cmd(g,'mount');const equip=(g,mount)=>cmd(g,'equip_mount',{mount});const near=(a,b)=>assert(Math.abs(a-b)<.3,`${a} != ${b}`);
function buyHorse(g){walk(g,519,281);walk(g,500,234);cmd(g,'trade',{action:'buy_horse'});}
let g=await open(),s=g.state();assert.equal(s.traversal.mode,'ground');assert.equal(s.traversal.selected,null);assert.equal(s.traversal.options[0].owned,false);
assert.equal(s.item_catalog.find(i=>i.id==='pill').quick_action,'use_item');assert.equal(s.item_catalog.filter(i=>i.quick_action).length,1);
cmd(g,'mount',{},false);cmd(g,'equip_mount',{mount:'horse'},false);cmd(g,'trade',{action:'buy_horse'},false);
buyHorse(g);s=g.state();assert.equal(s.player.spirit_stones,4);assert.equal(s.player.inventory.mount_horse,1);
cmd(g,'trade',{action:'buy_horse'},false);assert.equal(g.state().player.spirit_stones,4);
equip(g,'horse');walk(g,519,281);s=toggle(g);assert.equal(s.traversal.mode,'horse');assert.equal(s.traversal.altitude_px,0);near(s.traversal.speed_px_per_second,92*1.65);
const before=s.player;cmd(g,'input',{dx:1,dy:0});g.tick(.1);s=g.state();near(s.player.x-before.x,92*1.65*.1);near(before.stamina-s.player.stamina,1.2);
cmd(g,'cast',{slot:'strike',aim:{mode:'direction',dx:1,dy:0}},false);cmd(g,'dodge',{dx:1,dy:0},false);cmd(g,'meditate',{active:true},false);cmd(g,'drop_storage',{},false);
cmd(g,'input',{dx:0,dy:0});g=await open(file,JSON.stringify(g.save()));assert.equal(g.state().traversal.mode,'horse');assert.equal(g.state().player.inventory.mount_horse,1);
// Continuously cross actual outdoor seam mounted. The loaded-neighbor client
// receives mounted speed via the exact same chunk interest inputs.
walk(g,990,281);walk(g,1096,281,true);s=g.state();assert.equal(s.world_id,'thanh_khe_ngoai_vuc');assert.equal(s.traversal.mode,'horse');
toggle(g);walk(g,160,416);walk(g,420,416);walk(g,560,416);walk(g,630,416);toggle(g);
let hp=g.state().player.hp;wait(g,6);
s=g.state();assert(s.player.hp<hp);assert.equal(s.traversal.mode,'ground','actual boar hit forced dismount');
wait(g,20);s=g.state();assert(!s.player.alive);assert.equal(s.traversal.mode,'ground');assert.equal(s.traversal.selected,null);
assert(s.ground_loot.some(d=>d.payload.containers.some(c=>c.contents.mount_horse===1))||s.mobs.some(m=>m.carried_container_count>0),'horse deed lost in actual death storage, not copied');
cmd(g,'respawn');assert(!g.state().traversal.options[0].owned);cmd(g,'mount',{},false);
console.log('PASS horse cost/ownership, speed+stamina, no mounted attack, seamless crossing, save and actual PvE death');
g=await open();buyHorse(g);equip(g,'horse');walk(g,519,281);walk(g,500,234);toggle(g);cmd(g,'interact',{},false);toggle(g);
walk(g,500,212);cmd(g,'interact');assert(g.state().world_id!== 'thanh_khe_thon');cmd(g,'mount',{},false);
console.log('PASS doors require dismount; cannot mount indoors');
// Actual four ore and ordinary breakthroughs; no edited save.
g=await open();walk(g,519,281);walk(g,936,280);walk(g,936,216);walk(g,959,180);
for(let i=0;i<4;i++){cmd(g,'interact');if(i!==3)wait(g,18.1);}
walk(g,936,216);walk(g,936,280);walk(g,900,267);walk(g,908,247);walk(g,908,200);
cmd(g,"learn_profession",{profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});assert.equal(g.state().player.inventory.ore,4);cmd(g,'craft',{recipe:'flying_sword'},false);assert.equal(g.state().player.inventory.ore,4);
for(let realm=1;realm<=2;realm++){cmd(g,'meditate',{active:true});for(let i=0;i<1200&&g.state().player.cultivation+.001<g.state().breakthrough_need;i++)g.tick(.2);cmd(g,'breakthrough');assert.equal(g.state().player.realm,realm);}
s=cmd(g,'craft',{recipe:'flying_sword'});assert.equal(s.player.inventory.ore,0);assert.equal(s.player.inventory.flying_sword,1);assert.equal(s.player.weapons.flying_sword,undefined);cmd(g,'craft',{recipe:'flying_sword'},false);
equip(g,'flying_sword');walk(g,908,247);walk(g,900,267);walk(g,855,281);s=toggle(g);assert.equal(s.traversal.mode,'flying_sword');assert.equal(s.traversal.altitude_px,16);near(s.traversal.speed_px_per_second,106*2.1);
let qi=s.player.qi;let px=s.player.x;cmd(g,'input',{dx:1,dy:0});g.tick(.1);near(g.state().player.x-px,106*2.1*.1);near(qi-g.state().player.qi,.7);
cmd(g,'input',{dx:0,dy:0});qi=g.state().player.qi;g.tick(.1);near(qi-g.state().player.qi,.3);
walk(g,990,281);walk(g,1096,281,true);assert.equal(g.state().traversal.mode,'flying_sword');
toggle(g);walk(g,160,416);walk(g,420,416);walk(g,420,480);toggle(g);
for(let i=0;i<9;i++){cmd(g,'input',{dx:1,dy:0});g.tick(.1);}s=g.state();assert(s.player.x<=443.01&&s.player.x>420,'low flight cannot clip across actual river');cmd(g,'input',{dx:0,dy:0});
g=await open(file,JSON.stringify(g.save()));assert.equal(g.state().traversal.mode,'flying_sword');
wait(g,45);assert.equal(g.state().traversal.mode,'ground');assert(g.state().player.x<=443.01,'exhaustion lands without teleport');
const oldCount=g.state().player.inventory.flying_sword;cmd(g,'drop_item',{item_id:'flying_sword',quantity:1});assert.equal(g.state().traversal.selected,null);assert(!g.state().traversal.options[1].owned);
const drop=g.state().ground_loot.find(d=>d.payload.stacks.flying_sword===1);assert(drop);cmd(g,'pickup_loot',{drop_id:drop.id});assert.equal(g.state().player.inventory.flying_sword,oldCount);cmd(g,'pickup_loot',{drop_id:drop.id},false);
console.log('PASS actual four ore/realm2 craft, separate artifact, flight speed/Qi/seam, river and safe exhaustion, exact drop/recovery');
// Physical currency changes the purchase boundary: 8 stones pay 40g,
 // while the horse item is 20g. Actual final paid transaction relieves mass.
g=await open();walk(g,519,281);walk(g,936,280);walk(g,936,216);walk(g,959,180);
for(let i=0;i<7;i++){cmd(g,'interact');if(i!==6)wait(g,18.1);}
assert.equal(g.state().player.inventory.ore,7);assert.equal(g.state().storage.used_weight_grams,4810);
walk(g,936,216);walk(g,936,280);walk(g,952,281);walk(g,952,384);
cmd(g,'interact');assert.equal(g.state().storage.used_weight_grams,4910);wait(g,18.1);cmd(g,'interact',{},false);
walk(g,952,281);walk(g,519,281);walk(g,500,234);
cmd(g,'trade',{action:'sell_herb'});cmd(g,'trade',{action:'buy_pill'});
assert.equal(g.state().storage.used_weight_grams,4850);
walk(g,519,281);walk(g,952,281);walk(g,952,384);wait(g,18.1);cmd(g,'interact');
assert.equal(g.state().storage.used_weight_grams,4950);assert.equal(g.state().storage.weight_capacity_grams,5000);
walk(g,952,281);walk(g,519,281);walk(g,500,234);
const beforeHorse=g.state().player.spirit_stones;assert(beforeHorse>=8);
cmd(g,'trade',{action:'buy_horse'});assert.equal(g.state().player.spirit_stones,beforeHorse-8);assert.equal(g.state().storage.used_weight_grams,4930);assert.equal(g.state().player.inventory.mount_horse,1);
equip(g,'horse');cmd(g,'drop_storage');s=g.state();assert.equal(s.traversal.selected,null);assert(!s.traversal.options[0].owned);
const lostBag=s.ground_loot.find(d=>d.payload.containers.some(c=>c.contents.mount_horse===1));assert(lostBag);
cmd(g,'pickup_loot',{drop_id:lostBag.id});cmd(g,'pickup_loot',{drop_id:lostBag.id},false);assert.equal(g.state().player.inventory.mount_horse,1);
console.log('PASS full real mass limit rejects gather atomically; paid horse transaction releases 20g, bag transfer once');
if(old){g=await open(old);const prior=g.save();g=await open(file,JSON.stringify(prior));assert.deepEqual(g.state().player.inventory,prior.player.inventory);assert.equal(g.state().traversal.mode,'ground');assert.equal(g.state().traversal.selected,null);assert(!g.state().traversal.options.some(o=>o.owned));console.log('PASS old actual save migrates with no free mount or item');}
