/** Revised village and collision migration against two actual compiled builds.
 * node tests/village_wasm_e2e.mjs <alpha-0.2.wasm> [new.wasm]
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const [previous, next = fileURLToPath(new URL("../wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm", import.meta.url))] = process.argv.slice(2);
assert(previous, "Pass actual deployed Alpha 0.2 WASM");

async function open(file, save = "") {
  const { instance } = await WebAssembly.instantiate(fs.readFileSync(file), {});
  const e = instance.exports, enc = new TextEncoder(), dec = new TextDecoder();
  const read = n => JSON.parse(dec.decode(new Uint8Array(e.memory.buffer, e.web_result_ptr(), n)));
  function invoke(fn, value) {
    const b = enc.encode(value), ptr = b.length ? e.web_alloc(b.length) : 0;
    try {
      if (b.length) new Uint8Array(e.memory.buffer, ptr, b.length).set(b);
      return read(fn(ptr, b.length));
    } finally {
      if (b.length) e.web_release(ptr, b.length);
    }
  }
  invoke(e.web_init, save);
  const api = {
    state: () => read(e.web_state()),
    world: () => read(e.web_world()),
    save: () => read(e.web_save()),
    cmd(command, ok = true) {
      const result = invoke(e.web_command, JSON.stringify(command));
      assert.equal(result.ok, ok, result.error);
      return result.state;
    },
    walk(x, y) {
      for (let i = 0; i < 500; i++) {
        const p = api.state().player, dx = x - p.x, dy = y - p.y, d = Math.hypot(dx, dy);
        if (d <= 1) {
          api.cmd({ type: "input", dx: 0, dy: 0 });
          return;
        }
        api.cmd({ type: "input", dx, dy });
        e.web_tick(Math.min(.1, d / (92 + p.realm * 7)));
      }
      const p = api.state().player;
      assert.fail(`Blocked at ${p.x},${p.y} going to ${x},${y}`);
    },
  };
  return api;
}

const old = await open(previous);
assert(old.state().mobs.some(mob => mob.kind === "boar"), "prior runtime has the retired town threat");
assert(!old.world().buildings.some(building => building.id === "home_c"));
old.walk(519,281); old.walk(252,281); old.walk(252,115);
old.cmd({type:"save"});
const actualSave = old.save();
assert(Math.hypot(actualSave.player.x - 252, actualSave.player.y - 115) < 2);
const current = await open(next, JSON.stringify(actualSave));
const world = current.world(), initial = current.state();
assert.equal(world.id, "thanh_khe_thon");
assert.deepEqual(world.macro_position, [6300,4100]);
assert.equal(world.buildings.length, 10);
assert.deepEqual(initial.mobs.map(mob => mob.kind), ["dummy"], "the saved harmful boar stays retired");
assert.deepEqual([initial.player.x, initial.player.y], world.spawn, "new home footprint safely relocates old position");
for (const key of ["hp", "realm", "cultivation", "inventory", "spirit_stones"]) {
  assert.deepEqual(initial.player[key], actualSave.player[key], `relocation preserves ${key}`);
}
console.log("PASS actual Alpha 0.2 village migration: retired boar removed, blocked old position relocated, possessions retained");

const westernHerb = world.pois.find(poi => poi.kind === "herb" && poi.x < world.river.x);
assert(westernHerb, "new west-bank herb available");
current.walk(519,281); current.walk(33,281); current.walk(33,464);
current.walk(westernHerb.x, westernHerb.y);
const gathered = current.cmd({type:"interact"});
assert.equal(gathered.player.inventory.herb, (initial.player.inventory.herb || 0)+1);
current.cmd({type:"interact"}, false);
assert.equal(gathered.player.hp, initial.player.hp);
console.log(`PASS village north bridge, safe west-bank harvesting and cooldown at ${westernHerb.x},${westernHerb.y}`);
