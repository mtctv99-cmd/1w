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

// Currency physical quota transaction: pay quest reward only if complete
// final candidate fits, with real NPC pathing and actual earned items.
const herb='moc_nhi_thanh_linh_thao';
approachGiver(herb);cmd('accept_quest',herb);
const merchant=game.world().pois.find(p=>p.kind==='trader');approach(merchant);
for(let i=0;i<7;i++)game.command({type:'buy_gear',item_id:'copper_ring'});
assert.equal(state().player.spirit_stones,5);assert.equal(state().storage.used_slots,9);
gather('herb_a','herb');for(let times=0;times<2;times++){for(let i=0;i<191;i++)game.tick(.1);gather('herb_a','herb');}
assert.equal(state().player.inventory.herb,3);assert.equal(state().storage.used_slots,10);
game.command({type:'drop_item',item_id:'spirit_stone',quantity:5});assert.equal(state().storage.used_slots,9);
gather('ore_a','ore');assert.equal(state().storage.used_slots,10);assert.equal(state().player.spirit_stones,0);
for(let i=0;i<260;i++){
 const npc=state().npcs.find(n=>n.id===quest(herb).npc_id);
 if(!npc){for(let j=0;j<100;j++)game.tick(.05);continue;}
 if(distance(state().player,npc)<25)break;approach(npc,15);
}
assert.equal(quest(herb).can_turn_in,false);
const old=game.save();const before=state().player;
cmd('turn_in_quest',herb,false,/Hết ô hành trang/);
assert.deepEqual(game.save(),old);assert.deepEqual(state().player,before);
const ring=state().player.equipment_instances.find(x=>x.item_id==='copper_ring');
game.command({type:'equip_gear',slot:'left_ring_1',instance_id:ring.id});
assert.equal(state().storage.used_slots,9);approachGiver(herb,'can_turn_in');
const priorMass=state().storage.used_weight_grams;
cmd('turn_in_quest',herb);assert.equal(state().player.inventory.herb,1);assert.equal(state().player.spirit_stones,8);assert.equal(state().storage.used_slots,10);assert.equal(state().storage.used_weight_grams,priorMass-160);assert.equal(quest(herb).status,'completed');
await reload();cmd('turn_in_quest',herb,false,/đã hoàn thành/);assert.equal(state().player.spirit_stones,8);
console.log('PASS actual live NPC quest atomic payout denial at full10 and exact reward after free ring cell; state/quest/progression unchanged until success');
