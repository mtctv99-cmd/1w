/**
 * Run through the actual player-command path. No fabricated save, inventory, or NPC state.
 * node tests/npc_quests_wasm_e2e.mjs [new engine.wasm] [pre-quest engine.wasm for migration]
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const next = process.argv[2] || fileURLToPath(new URL("../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm", import.meta.url));
const prior = process.argv[3];
const distance = (a,b) => Math.hypot(a.x-b.x, a.y-b.y);

async function engine(path, save = "") {
  const {instance} = await WebAssembly.instantiate(fs.readFileSync(path), {});
  const e = instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  const json = len => JSON.parse(dec.decode(new Uint8Array(e.memory.buffer, e.web_result_ptr(), len)));
  const call = (fn, data = "") => {
    const bytes = enc.encode(data), ptr = bytes.length ? e.web_alloc(bytes.length) : 0;
    try {
      if (bytes.length) new Uint8Array(e.memory.buffer, ptr, bytes.length).set(bytes);
      return json(fn(ptr, bytes.length));
    } finally {
      if (bytes.length) e.web_release(ptr, bytes.length);
    }
  };
  call(e.web_init, save);
  return {
    state: () => json(e.web_state()),
    world: () => json(e.web_world()),
    save: () => json(e.web_save()),
    tick: dt => e.web_tick(dt),
    command(cmd, expected = true, error) {
      const reply = call(e.web_command, JSON.stringify(cmd));
      assert.equal(reply.ok, expected, `${JSON.stringify(cmd)}: ${reply.error}`);
      if (error) assert.match(reply.error, error);
      return reply.state;
    },
  };
}

// Route only for the test's movement inputs; actual game collision remains authoritative.
function route(world, start, goal, toward) {
  const step = 8, cols = Math.ceil(world.width / step), rows = Math.ceil(world.height / step);
  const point = i => ({x:(i % cols) * step+4, y:Math.floor(i / cols) * step+4});
  const index = ({x, y}) => Math.floor(y / step) * cols + Math.floor(x / step);
  const blocked = ({x,y}) => {
    const r = 5, river = world.river;
    return x < r || y < r || x > world.width-r || y > world.height-r
      || (x+r > river.x && x-r < river.x+river.width
          && !river.bridges.some(b => y-r > b[0] && y+r < b[1]))
      || world.buildings.some(b => x+r > b.x+5 && x-r < b.x+b.w-5
          && y+r > b.y+20 && y-r < b.y+b.h+2)
      || world.trees.some(t => Math.hypot(x-t[0],y-t[1]-9) < 9)
      || world.props.some(p => p.block_size
          ? (Math.abs(x-p.x)<p.block_size[0]/2+r && Math.abs(y-p.y)<p.block_size[1]/2+r)
          : p.radius > 0 && distance({x,y},p) < p.radius+3);
  };
  const clear = (a,b) => {
    const n = Math.max(1, Math.ceil(distance(a,b)));
    for (let i=1; i<=n; ++i) {
      if (blocked({x:a.x+(b.x-a.x)*i/n,y:a.y+(b.y-a.y)*i/n})) return false;
    }
    return true;
  };
  const seen = new Map([[index(start), null]]), queue = [index(start)];
  let end;
  for (let head=0; head<queue.length; ++head) {
    const id = queue[head], p = id === queue[0] ? start : point(id);
    if (distance(p, goal) <= toward) { end = id; break; }
    for (const [dx,dy] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]) {
      const i = id % cols + dx, j = Math.floor(id / cols) + dy;
      if (i<0 || i>=cols || j<0 || j>=rows) continue;
      const candidate = j*cols+i;
      if (seen.has(candidate) || !clear(p, point(candidate))) continue;
      seen.set(candidate,id);
      queue.push(candidate);
    }
  }
  assert.notEqual(end, undefined, `No map route from ${start.x},${start.y} to ${goal.x},${goal.y}`);
  const chain = [];
  for (let i=end; seen.get(i)!==null; i=seen.get(i)) chain.push(point(i));
  chain.reverse();
  const waypoints = [];
  let last = start;
  for (let i=0; i<chain.length;) {
    let k = i;
    while (k+1<chain.length && clear(last,chain[k+1])) k++;
    waypoints.push(chain[k]);
    last = chain[k];
    i=k+1;
  }
  return waypoints;
}

let game = await engine(next);
const state = () => game.state();
const quest = id => state().npc_quests.find(q => q.id === id);
const cmd = (type, quest_id, ok, error) => game.command({type, quest_id}, ok, error);
const reload = async () => { game = await engine(next, JSON.stringify(game.save())); };
function walk(goal) {
  for (let i=0; i<350; ++i) {
    const p = state().player, d = distance(p, goal);
    if (d <= .35) {
      game.command({type:"input",dx:0,dy:0});
      return;
    }
    game.command({type:"input",dx:goal.x-p.x,dy:goal.y-p.y});
    game.tick(Math.min(.1, d/(92+p.realm*7)));
  }
  assert.fail(`Walk blocked at ${state().player.x},${state().player.y} toward ${goal.x},${goal.y}`);
}
function approach(goal, radius=15) {
  for (const p of route(game.world(), state().player, goal, radius)) walk(p);
}
function crossExterior(x,y) {
  for(let k=0;k<500;k++){
    const s=state(),[px,py]=s.exterior.player_global,dx=x-px,dy=y-py,d=Math.hypot(dx,dy);
    if(d<.5){game.command({type:"input",dx:0,dy:0});return}
    game.command({type:"input",dx,dy});
    game.tick(Math.min(.1,d/(92+s.player.realm*7)));
    const a=state().exterior.player_global;
    assert(Math.hypot(a[0]-px,a[1]-py)<12,"continuous movement not a teleport");
  }
  assert.fail("blocked exterior connector");
}

function approachGiver(id, canDo = "can_accept") {
  for (let i=0; i<260 && !quest(id)[canDo]; ++i) {
    const npc = state().npcs.find(n => n.id === quest(id).npc_id);
    if(!npc){for(let j=0;j<100;j++)game.tick(.05);continue;} // actual NPC may be resting/working behind real door; wait world clock
    assert.equal(npc.name, quest(id).npc_name);
    approach(npc, 15);
  }
  assert(quest(id)[canDo], `could not approach live giver for ${id}`);
}
function gather(id, item) {
  const before = state().player.inventory[item] || 0;
  const poi = game.world().pois.find(p=>p.id===id);
  assert.equal(poi?.kind, item);
  approach(poi);
  game.command({type:"interact"});
  assert.equal(state().player.inventory[item], before+1);
}
function historyCount(prefix) {
  return state().logs.filter(log => log.kind === "quest" && log.text.startsWith(prefix)).length;
}

if (prior) {
  const old = await engine(prior);
  old.command({type:"input",dx:1,dy:0});
  old.tick(.1);
  old.command({type:"input",dx:0,dy:0});
  old.command({type:"save"});
  const actualOldSave = old.save();
  assert(!("quest_progress" in actualOldSave), "provide a real pre-quest WASM build");
  const updated = await engine(next, JSON.stringify(actualOldSave));
  assert.deepEqual(updated.state().player.inventory, actualOldSave.player.inventory);
  assert.equal(updated.state().player.spirit_stones, actualOldSave.player.spirit_stones);
  assert.deepEqual(updated.state().npc_quests.map(q=>q.status), ["available", "available"]);
  console.log("PASS real pre-quest WASM save migration");
}

const herb = "moc_nhi_thanh_linh_thao", ore = "chau_son_linh_thiet";
if (process.argv[4]) {
  // Real pre-layout quest state including an accepted quest, actual gathered item,
  // resource cooldown, and the player's old position. New game must not reset it.
  game = await engine(process.argv[4]);
  approachGiver(herb);
  cmd("accept_quest",herb);
  gather("herb_a","herb");
  const actual = game.save();
  assert.equal(quest(herb).status,"accepted");
  const previousProgress = state().npc_quests;
  const previousTimers = state().resource_timers;
  game = await engine(next,JSON.stringify(actual));
  assert.deepEqual(state().player.inventory,actual.player.inventory);
  assert.equal(state().player.spirit_stones,actual.player.spirit_stones);
  assert.equal(quest(herb).status,"accepted");
  assert.equal(quest(herb).inventory_count,previousProgress.find(q=>q.id===herb).inventory_count);
  assert.deepEqual(state().resource_timers,previousTimers);
  assert.deepEqual(state().mobs.find(m=>m.id==="dummy").x,game.world().mobs.find(m=>m.id==="dummy").x);
  console.log("PASS real previous-layout accepted NPC quest, inventory, harvest cooldown and static dummy placement migrated");

  // Complete one old-engine quest, accept the other, then travel to the
  // unchanged field and gather a fresh resource. All progress and active
  // field position/cooldown must survive the new layout + chunk-interest build.
  game = await engine(process.argv[4],JSON.stringify(actual));
  gather("herb_b","herb");
  approachGiver(herb,"can_turn_in");
  cmd("turn_in_quest",herb);
  approachGiver(ore);
  cmd("accept_quest",ore);
  approach(game.world().pois.find(p=>p.id==="world_gate"));
  if(state().exterior) crossExterior(1096,281);
  else game.command({type:"interact"});
  assert.equal(state().world_id,"thanh_khe_ngoai_vuc");
  gather("field_herb_west","herb");
  const oldFieldSave=game.save();
  const oldFieldState=state();
  game=await engine(next,JSON.stringify(oldFieldSave));
  const newFieldState=state();
  assert.equal(newFieldState.world_id,oldFieldState.world_id);
  for(const k of ["x","y","hp","qi","realm","cultivation","spirit_stones","inventory","profession_xp"]) {
    assert.deepEqual(newFieldState.player[k],oldFieldState.player[k],`actual field player ${k} preserved`);
  }
  assert.deepEqual(newFieldState.resource_timers,oldFieldState.resource_timers);
  assert.equal(quest(herb).status,"completed");
  assert.equal(quest(ore).status,"accepted");
  assert.deepEqual(newFieldState.chunk_interest.current,{cx:Math.floor(newFieldState.player.x/512),cy:Math.floor(newFieldState.player.y/512)});
  assert.equal(newFieldState.chunk_interest.zone_id,newFieldState.world_id);
  console.log("PASS actual Alpha0.5.0 field save: completed/accepted quests, inventory, rewards, gathering timers, exact position and chunk interest preserved");
  game = await engine(next);
}
const stones = state().player.spirit_stones;
assert.equal(state().npc_quests.length, 2);
assert.equal(quest(herb).status, "available");
assert.equal(quest(herb).can_accept, false);
cmd("accept_quest", "invalid", false, /Không có việc/);
cmd("accept_quest", herb, false, /đến gần/);
approachGiver(herb);
cmd("turn_in_quest", herb, false, /chưa nhận/);
cmd("accept_quest", herb);
cmd("accept_quest", herb, false, /đã nhận/);
cmd("turn_in_quest", herb, false, /Chưa đủ/);
assert.equal(historyCount("Đã nhận việc"), 1);
await reload();
assert.equal(quest(herb).status, "accepted");

const gate = game.world().pois.find(p => p.id === "world_gate");
approach(gate);
crossExterior(1096,281);
assert.equal(state().world_id, "thanh_khe_ngoai_vuc");
assert.equal(quest(herb).status, "accepted");
assert.equal(quest(ore).can_accept, false);
cmd("accept_quest", ore, false, /không ở khu vực/);
cmd("turn_in_quest", herb, false, /không ở khu vực/);
gather("field_herb_west", "herb");
await reload();
assert.equal(state().world_id, "thanh_khe_ngoai_vuc");
assert.equal(quest(herb).status, "accepted");
assert.equal(quest(herb).inventory_count, 1);
approach(game.world().pois.find(p => p.id === "field_west_gate"));
crossExterior(955,281);
assert.equal(state().world_id, "thanh_khe_thon");

gather("herb_b", "herb");
assert.equal(quest(herb).inventory_count, 2);
approachGiver(herb, "can_turn_in");
cmd("turn_in_quest", herb);
assert.equal(state().player.inventory.herb, 0);
assert.equal(state().player.spirit_stones, stones+8);
assert.equal(quest(herb).status, "completed");
assert.equal(historyCount("Hoàn thành"), 1);
await reload();
cmd("accept_quest", herb, false, /đã hoàn thành/);
cmd("turn_in_quest", herb, false, /đã hoàn thành/);
assert.equal(state().player.spirit_stones, stones+8);

approachGiver(ore);
cmd("accept_quest", ore);
gather("ore_a", "ore");
gather("ore_b", "ore");
assert.equal(quest(ore).inventory_count, 2);
approachGiver(ore, "can_turn_in");
cmd("turn_in_quest", ore);
assert.equal(state().player.inventory.ore, 0);
assert.equal(state().player.spirit_stones, stones+18);
assert.equal(historyCount("Hoàn thành"), 2);
await reload();
assert.equal(quest(herb).status, "completed");
assert.equal(quest(ore).status, "completed");
cmd("turn_in_quest", ore, false, /đã hoàn thành/);
assert.equal(state().player.spirit_stones, stones+18);
assert.equal(state().player.cultivation, 0, "errands do not award cultivation");
console.log("PASS real NPC quests: live range checks, actual cross-zone gathering, two one-time turn-ins/rewards, history and save/reload");
assert(process.env.MIGRATION_QUEST_BASE,"set output MIGRATION_QUEST_BASE");
fs.writeFileSync(process.env.MIGRATION_QUEST_BASE,JSON.stringify(game.save()));
