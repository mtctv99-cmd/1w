import {legacySkillSave,awaitElder} from './legacy_skill_fixture.mjs';
/** Real WASM commands + prior binary migration; no mocked API or seeded inventory.
 * node tests/combat_wasm_e2e.mjs /path/to/alpha02/engine.wasm [new engine]
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const oldPath=process.argv[2];
const newPath=process.argv[3]||path.join(root,'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm');
assert(oldPath,'Provide original Alpha 0.2 engine binary; no fabricated save');
async function openEngine(file,prior=''){
  const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
  const e=instance.exports, enc=new TextEncoder(), dec=new TextDecoder();
  function read(n){return JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));}
  function call(fn,data=''){
    const bytes=enc.encode(data),p=bytes.length?e.web_alloc(bytes.length):0;
    try{if(bytes.length)new Uint8Array(e.memory.buffer,p,bytes.length).set(bytes);return read(fn(p,bytes.length));}
    finally{if(bytes.length)e.web_release(p,bytes.length);}
  }
  if(!prior&&file===newPath)prior=await legacySkillSave();
 call(e.web_init,prior);
  return {
    state:()=>read(e.web_state()),
    world:()=>read(e.web_world()),
    save:()=>read(e.web_save()),
    cmd(command,expected=true){
      const r=call(e.web_command,JSON.stringify(command));
      assert.equal(r.ok,expected,r.error??JSON.stringify(command));
      return r.state;
    },
    tick:dt=>e.web_tick(dt),
    wait(seconds){for(let i=0;i<Math.ceil(seconds*5);i++)e.web_tick(.2);},
    walk(x,y){
      for(let i=0;i<1500;i++){
        const p=this.state().player, dx=x-p.x,dy=y-p.y,d=Math.hypot(dx,dy);
        if(d<.2){this.cmd({type:'input',dx:0,dy:0});return;}
        this.cmd({type:'input',dx,dy});
        e.web_tick(Math.min(.1,d/(92+p.realm*7)));
      }
      throw Error(`cannot walk to (${x},${y}) from (${this.state().player.x},${this.state().player.y})`);
    }
  };
}
const old=await openEngine(oldPath);
assert.equal(old.world().id,'thanh_khe_thon');
assert(!('weapons' in old.state().player),'Provided engine must predate equipment foundation');
old.walk(519,281);
old.walk(730,281);
old.walk(730,335);
old.cmd({type:'skill',slot:'q',x:751,y:335});
old.cmd({type:'meditate',active:true});
old.wait(12);
old.cmd({type:'breakthrough'});
const actualOld=old.save();
assert(actualOld.player.sword_xp>0 && actualOld.player.realm>0);
let game=await openEngine(newPath,JSON.stringify(actualOld));
let p=game.state().player;
for(const k of ['name','x','y','realm','cultivation','sword_xp','spirit_stones','inventory','sword_rank'])assert.deepEqual(p[k],actualOld.player[k],`legacy ${k}`);
assert.equal(game.state().world_id,actualOld.world_id);
assert.equal(p.equipped_weapon,'sword');
assert.equal(p.weapons.sword,actualOld.player.sword_rank);
assert.equal(p.weapon_xp.sword,actualOld.player.sword_xp);
console.log('PASS real previous Alpha 0.2 WASM save migrates equipment and sword mastery');
// Starting fresh via same actual WASM engine, gather legitimate ore.
game=await openEngine(newPath);
game.cmd({type:'equip_weapon',weapon:'blade'},false);
game.cmd({type:'skill',slot:'r',x:519,y:359},false);
game.walk(519,440);game.walk(537,450);awaitElder(game);game.cmd({type:'learn_skill',skill:'r',source_id:'town_han_du'});
game.cmd({type:'learn_skill',skill:'r',source_id:'town_han_du'},false);
game.cmd({type:'learn_skill',skill:'x',source_id:'town_han_du'});game.walk(519,440);
assert.equal(game.state().player.spirit_stones,8);
game.walk(519,281);game.walk(900,281);game.walk(900,267);game.walk(908,247);game.walk(908,200);
game.cmd({type:"learn_profession",profession_id:"smithing",source_kind:"poi",source_id:"forge_npc"});game.cmd({type:"learn_profession",profession_id:"mining",source_kind:"poi",source_id:"forge_npc"});
game.walk(908,247);game.walk(900,267);game.walk(936,280);game.walk(936,216);game.walk(959,180);
for(let i=0;i<6;i++){
  game.cmd({type:'interact'});
  game.cmd({type:'interact'},false);
  game.wait(19);
}
assert.equal(game.state().player.inventory.ore,6);
assert.equal(game.state().player.profession_xp.mining,6);
game.walk(936,216);game.walk(936,280);game.walk(900,267);game.walk(908,247);game.walk(908,200);
for(const weapon of ['blade','fan','seal']){
  game.cmd({type:'craft',recipe:weapon});
  assert.equal(game.state().player.weapons[weapon],1);
}
assert.equal(game.state().player.inventory.ore,0);
assert.equal(game.state().player.profession_xp.smithing,9);
game.walk(908,247);game.walk(900,267);game.walk(900,281);game.walk(775,281);game.walk(775,360);
for(const [weapon,fx] of [['blade','blade_slash'],['fan','fan_wave'],['seal','seal_strike'],['sword','slash']]){
  game.cmd({type:'equip_weapon',weapon});
  game.cmd({type:'skill',slot:'q',x:796,y:360});
  const state=game.state();
  assert(state.effects.some(e=>e.kind===fx));
  assert.equal(state.player.weapon_xp[weapon],3);
  game.cmd({type:'skill',slot:'q',x:796,y:360},false);
  game.wait(6);
}
// Finish while actually equipped with fan and validate universal skills not class-locked.
game.cmd({type:'equip_weapon',weapon:'fan'});
game.cmd({type:'skill',slot:'r',x:600,y:360});
assert.equal(game.state().player.skill_mastery.r,3);
assert.equal(game.state().cooldowns.burst,6);
game.cmd({type:'skill',slot:'x',x:796,y:360});
assert.equal(game.state().player.skill_mastery.x,3);
assert.equal(game.state().player.cultivation,0);
const save=game.save();
game=await openEngine(newPath,JSON.stringify(save));
p=game.state().player;
assert.equal(p.equipped_weapon,'fan');
assert.deepEqual(p.weapons,save.player.weapons);
assert.deepEqual(p.skill_mastery,save.player.skill_mastery);
assert.deepEqual(p.profession_xp,save.player.profession_xp);
game.cmd({type:'skill',slot:'r',x:796,y:360},false);
game.cmd({type:'skill',slot:'x',x:796,y:360},false);
console.log('PASS real Rust WASM commands: 4 weapons, acquisition, equip validation, 2 learned skills, costs/cooldowns, mastery and save/reload');
