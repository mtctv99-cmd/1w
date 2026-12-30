import {legacySkillSave} from './legacy_skill_fixture.mjs';
/**
 * End-to-end integration on the shipped engines, not mock APIs or injected player state.
 * Usage:
 *   node tests/zone_e2e.mjs native [target/debug/tu-tien-sandbox]
 *   node tests/zone_e2e.mjs wasm [wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm]
 * Every command uses the same real Rust command interface used by the browser.
 * Native mode launches an isolated Axum process, waits for real HTTP, stops and
 * restarts the same process against its disposable save. WASM mode reloads the
 * actual compiled WebAssembly module using its serialized save bytes.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { spawn } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mode = process.argv[2] || 'native';
const enginePath = path.resolve(process.argv[3] || path.join(ROOT, mode === 'native' ? 'target/debug/tu-tien-sandbox' : 'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm'));
const TOWN = 'thanh_khe_thon', FIELD = 'thanh_khe_ngoai_vuc';
const distance = (a, b) => Math.hypot(a.x-b.x, a.y-b.y);
const point = (x,y) => ({x,y});
const approx = (actual, expected, threshold, label) => assert(distance(actual, expected) < threshold, `${label}: (${actual.x},${actual.y}) not near (${expected.x},${expected.y})`);

class NativeEngine {
  async init() {
    this.temp = fs.mkdtempSync(path.join(os.tmpdir(), '1w-zone-e2e-'));
    this.savePath = path.join(this.temp, 'save.json');
    fs.writeFileSync(this.savePath,await legacySkillSave());
    const listener = net.createServer();
    await new Promise((resolve,reject) => {listener.once('error',reject);listener.listen(0,'127.0.0.1',resolve);});
    this.port = listener.address().port;
    await new Promise(resolve => listener.close(resolve));
    this.base = `http://127.0.0.1:${this.port}`;
    await this.start();
  }
  async start() {
    this.child = spawn(enginePath, ['--port',String(this.port)], {cwd:ROOT,env:{...process.env,GAME_SAVE_PATH:this.savePath},stdio:['ignore','pipe','pipe']});
    this.output = '';
    this.child.stdout.on('data', d => this.output += d);
    this.child.stderr.on('data', d => this.output += d);
    this.child.on('error', e => this.output += e.toString());
    const until = Date.now()+8000;
    while (Date.now()<until) {
      if (this.child.exitCode !== null) throw Error(`Axum quit: ${this.output}`);
      try {if ((await fetch(this.base+'/api/health')).ok) return;} catch {}
      await sleep(80);
    }
    throw Error(`Axum did not listen: ${this.output}`);
  }
  async stop() {
    if(this.child && this.child.exitCode===null) {
      const stopped = new Promise(resolve => this.child.once('exit',resolve));
      this.child.kill('SIGTERM');
      await stopped;
    }
  }
  async get(p) {
    const r = await fetch(this.base+p,{signal:AbortSignal.timeout(5000)});
    assert(r.ok,`${p}: HTTP ${r.status}`);
    return await r.json();
  }
  state(){return this.get('/api/state');}
  world(){return this.get('/api/world');}
  async cmd(c){
    const r=await fetch(this.base+'/api/command',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(c),signal:AbortSignal.timeout(5000)});
    const body=await r.json();
    assert.equal(r.status,body.ok?200:422,'HTTP status agrees with domain reply');
    return body;
  }
  async tick(seconds){await sleep(Math.max(0,Math.round(seconds*1000)));}
  async reload(){assert(fs.existsSync(this.savePath),'explicit Save must produce a real JSON file');await this.stop();await this.start();return this.state();}
  async close(){await this.stop();if(this.temp)fs.rmSync(this.temp,{recursive:true,force:true});}
}
class WasmEngine {
  async init(saved='') {
    const {instance}=await WebAssembly.instantiate(fs.readFileSync(enginePath),{});
    this.e=instance.exports;
    if(!saved)saved=await legacySkillSave();
    this.call(this.e.web_init,saved);
  }
  read(n){return JSON.parse(new TextDecoder().decode(new Uint8Array(this.e.memory.buffer,this.e.web_result_ptr(),n)));}
  call(fn,data=''){
    const bytes=new TextEncoder().encode(data),ptr=bytes.length?this.e.web_alloc(bytes.length):0;
    try {
      if(bytes.length)new Uint8Array(this.e.memory.buffer,ptr,bytes.length).set(bytes);
      return this.read(fn(ptr,bytes.length));
    } finally {if(bytes.length)this.e.web_release(ptr,bytes.length);}
  }
  async state(){return this.read(this.e.web_state());}
  async world(){return this.read(this.e.web_world());}
  async cmd(c){return this.call(this.e.web_command,JSON.stringify(c));}
  async tick(seconds){while(seconds>1e-6){const dt=Math.min(seconds,.05);this.e.web_tick(dt);seconds-=dt;}}
  async reload(){const realSave=JSON.stringify(this.read(this.e.web_save()));await this.init(realSave);return this.state();}
  async close(){}
}
const engine=mode==='native'?new NativeEngine():mode==='wasm'?new WasmEngine():null;
assert(engine,`Unknown mode: ${mode}`);
const ok=async c=>{const reply=await engine.cmd(c);assert(reply.ok,`${JSON.stringify(c)} rejected: ${reply.error}`);return reply.state;};
const stop=()=>ok({type:'input',dx:0,dy:0});

// Navigate with movement input only, in closed loop on real returned coordinates.
// The 0.1s input cadence matches the game's input timeout and prevents teleporting.
async function moveTo(target,tolerance=12){
  let state=await engine.state();
  let best=Infinity,stuck=0;
  for(let attempt=0; attempt<220 && distance(state.player,target)>tolerance; attempt++){
    const d=distance(state.player,target);
    if(d<best-1){best=d;stuck=0;}else if(++stuck>25)throw Error(`Movement blocked near (${state.player.x},${state.player.y}) toward (${target.x},${target.y})`);
    await ok({type:'input',dx:(target.x-state.player.x)/d,dy:(target.y-state.player.y)/d});
    await engine.tick(.1);
    state=await engine.state();
  }
  await stop();
  state=await engine.state();
  approx(state.player,target,tolerance+6,'movement goal');
  return state;
}
async function route(waypoints){for(const p of waypoints)await moveTo(point(...p));}
async function worldState(id){
  const [world,state]=await Promise.all([engine.world(),engine.state()]);
  assert.equal(world.id,id,'active world endpoint');assert.equal(state.world_id,id,'state world identity');
  assert(state.player.alive,'player should be alive');
  return {world,state};
}
const report=(label, details='')=>console.log(`PASS ${mode} ${label}${details?' — '+details:''}`);

async function moveGlobal(target,tolerance=6){
  let state=await engine.state(),best=Infinity,stuck=0;
  for(let attempt=0;attempt<300;attempt++){
    const [x,y]=state.exterior.player_global,d=Math.hypot(target.x-x,target.y-y);
    if(d<=tolerance)break;
    if(d<best-1){best=d;stuck=0;}else if(++stuck>30)throw Error("seam movement blocked");
    await ok({type:"input",dx:(target.x-x)/d,dy:(target.y-y)/d});
    await engine.tick(.1);
    const next=await engine.state();
    assert(Math.hypot(next.exterior.player_global[0]-x,next.exterior.player_global[1]-y)<35,"no teleport crossing outdoor map");
    state=next;
  }
  await stop();state=await engine.state();
  approx(point(...state.exterior.player_global),target,tolerance+6,"global exterior target");
  return state;
}

async function scenario(){
  let {world,state}=await worldState(TOWN);
  approx(state.player,point(...world.spawn),2,'fresh character spawn');
  assert.equal(state.player.cultivation,0);
  // Existing real town route: plaza -> western side of east path -> cổng đông.
  let invalid=await engine.cmd({type:'interact'});
  assert(!invalid.ok,'cannot use gate from a distance');
  assert.equal((await engine.world()).id,TOWN);
  report('remote interaction rejected');
  await route([[519,281],[700,281],[910,281],[985,281]]);
  assert(!(await engine.cmd({type:'interact'})).ok,"gate F disallowed for continuous outdoors");
  const enter=await moveGlobal(point(1096,281),6);
  assert.equal(enter.world_id,FIELD);
  ({world,state}=await worldState(FIELD));
  approx(state.player,point(72,416),8,'walk reached field position');
  report('real zone travel',`${TOWN} → ${FIELD} (${world.width}×${world.height})`);
  const herb=world.pois.find(p=>p.kind==='herb' && p.x<300);
  assert(herb,'field has western herb resource');
  await route([[160,416]]);
  await moveTo(herb,20);
  const herbBefore=(await engine.state()).player.inventory.herb||0;
  state=await ok({type:'interact'});
  assert.equal(state.player.inventory.herb,herbBefore+1);
  assert((state.resource_timers[herb.id]||0)>0,'harvesting sets real cooldown');
  assert(!(await engine.cmd({type:'interact'})).ok,'harvest during cooldown rejected');
  report('resource gathering and cooldown',`${herb.name}, inventory ${herbBefore} → ${state.player.inventory.herb}`);
  const harvestPosition=point(state.player.x,state.player.y);
  await ok({type:'save'});
  state=await engine.reload();
  assert.equal(state.world_id,FIELD);approx(state.player,harvestPosition,5,'persisted field coordinates');
  assert.equal(state.player.inventory.herb,herbBefore+1);
  assert((state.resource_timers[herb.id]||0)>0,'reload retains resource cooldown rather than enabling infinite farming');
  assert(!(await engine.cmd({type:'interact'})).ok);
  report('save and reload actual engine',`field position (${state.player.x.toFixed(1)},${state.player.y.toFixed(1)}), herb retained`);
  // Leave and immediately re-enter; short western loop should not exhaust an 18s cooldown.
  await route([[160,416],[72,416],[43,416]]);
  await moveGlobal(point(985,281));({state}=await worldState(TOWN));
  await moveGlobal(point(1096,281));({state}=await worldState(FIELD));
  await route([[160,416]]);
  await moveTo(herb,20);
  state=await engine.state();
  assert((state.resource_timers[herb.id]||0)>0,'resource timer remains after crossing zones');
  assert(!(await engine.cmd({type:'interact'})).ok,'cannot harvest by hopping maps');
  report('anti-reset zone travel',`cooldown ${(state.resource_timers[herb.id]).toFixed(1)}s left`);
  // Move to safe altar before crossing the river.
  await route([[160,416],[224,336]]);
  state=await ok({type:'meditate',active:true});
  const cult0=state.player.cultivation;
  await engine.tick(1.2);
  state=await ok({type:'meditate',active:false});
  assert(state.player.cultivation>cult0,'meditation grants cultivation');
  const cult=state.player.cultivation;
  report('meditation in real field',`${cult0.toFixed(2)} → ${cult.toFixed(2)} tu vi`);
  // Path over northern bridge and approach the first boar on the east bank.
  await route([[224,416],[420,416],[560,416],[620,416]]);
  state=await engine.state();
  assert(state.player.x>world.river.x+world.river.width,'player physically crossed bridge');
  let mob=state.mobs.filter(m=>m.kind==='boar').sort((a,b)=>distance(a,state.player)-distance(b,state.player))[0];
  assert(mob && mob.hp>0 && distance(mob,state.player)<135,'living boar within sword qi range');
  const targetId=mob.id,xp=state.player.sword_xp,ore0=state.player.inventory.ore||0,wallet0=state.player.spirit_stones;
  for(let i=0;i<6;i++){
    state=await engine.state();mob=state.mobs.find(m=>m.id===targetId);
    if(mob.hp<=0)break;
    const r=await engine.cmd({type:'skill',slot:'q',x:mob.x,y:mob.y});
    assert(r.ok,`Q failed: ${r.error}`);state=r.state;
    if(state.mobs.find(m=>m.id===targetId).hp<=0)break;
    await engine.tick(1.5);
  }
  state=await engine.state();
  assert.equal(state.mobs.find(m=>m.id===targetId).hp,0,'actual boar defeated');
  assert(state.player.sword_xp>xp,'combat increases skill mastery');
  assert.equal(state.player.cultivation,cult,'combat never grants cultivation');
  assert.equal(state.player.inventory.ore,ore0,'kill never grants fictitious ore');
  const corpse=state.corpses.find(c=>c.mob_id===targetId);assert(corpse&&!corpse.harvested);
  const drop=state.ground_loot.find(d=>d.payload.stacks.spirit_stone);
  if(drop){await moveTo(drop,20);state=await ok({type:'pickup_loot',drop_id:drop.id});assert.equal(state.player.spirit_stones,wallet0+1);}
  await moveTo(corpse,20);state=await ok({type:'harvest_corpse',corpse_id:corpse.id});assert.equal(state.player.inventory.boar_meat,2);
  assert(!(await engine.cmd({type:'harvest_corpse',corpse_id:corpse.id})).ok,'corpse harvested once');

  report('real boar combat and loot',`sword XP ${xp} → ${state.player.sword_xp}; tu vi ${cult.toFixed(2)} unchanged`);
  const progress={herb:state.player.inventory.herb,ore:state.player.inventory.ore,xp:state.player.sword_xp,cult};
  await route([[560,416],[420,416],[224,416],[72,416],[43,416]]);
  await moveGlobal(point(955,281));({state}=await worldState(TOWN));
  approx(state.player,point(955,281),8,'walk return');
  assert.deepEqual({herb:state.player.inventory.herb,ore:state.player.inventory.ore,xp:state.player.sword_xp,cult:state.player.cultivation},progress,'zone transfer persists progression');
  report('return to village with progression retained');
}
try {await engine.init();await scenario();console.log(`PASS ALL ${mode.toUpperCase()} REAL ZONE E2E`);} finally {await engine.close();}
