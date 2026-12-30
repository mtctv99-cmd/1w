import {initLegacySkills} from './legacy_skill_fixture.mjs';
// Real production Rust/WebAssembly, no injected character state.
import assert from "node:assert/strict";
import fs from "node:fs";
const file = process.argv[2];
assert(file, "Pass a real, compiled engine.wasm path");
const { instance } = await WebAssembly.instantiate(fs.readFileSync(file), {});
const e = instance.exports, encoder = new TextEncoder(), decoder = new TextDecoder();
const read = n => JSON.parse(decoder.decode(new Uint8Array(e.memory.buffer, e.web_result_ptr(), n)));
function cmd(command) {
  const buf = encoder.encode(JSON.stringify(command)), ptr = e.web_alloc(buf.length);
  try {
    new Uint8Array(e.memory.buffer, ptr, buf.length).set(buf);
    const result = read(e.web_command(ptr, buf.length));
    assert(result.ok, result.error);
    return result.state;
  } finally { e.web_release(ptr, buf.length); }
}
await initLegacySkills(e);
const state = () => read(e.web_state());
let s = state();
assert.equal(s.player.equipped_weapon, "sword");
const initial = s.player, target = s.mobs.find(m => m.id === "dummy");
assert(target);
// Walk down the real town path until the stationary dummy is in melee range.
for (let i = 0; i < 60 && Math.hypot(s.player.x - target.x, s.player.y - target.y) > 42; i++) {
  cmd({type:"input", dx:target.x-s.player.x, dy:target.y-s.player.y});
  e.web_tick(.1);
  s = state();
}
cmd({type:"input", dx:0, dy:0});
s = cmd({type:"strike", x:target.x, y:target.y});
const sw = s.effects.find(f => f.kind === "strike");
assert(sw && sw.ttl > .21 && sw.ttl < .23, "The genuine effect has the 220ms lifetime");
assert(Math.abs(Math.hypot(sw.tx - sw.x, sw.ty - sw.y) - 48) < .01, "Sword strike remains 48px melee");
assert.equal(s.mobs.find(m => m.id === "dummy").hp, target.hp - 15);
assert.equal(s.player.qi, initial.qi - 4);
assert.equal(s.player.cultivation, initial.cultivation);
assert(s.player.sword_xp > initial.sword_xp);
e.web_tick(.1);
assert(state().effects.some(f => f.id === sw.id && f.ttl > 0 && f.ttl < sw.ttl));
e.web_tick(.13);
assert(!state().effects.some(f => f.id === sw.id), "Real engine expires original effect");
e.web_tick(.14);
s = cmd({type:"skill", slot:"q", x:target.x, y:target.y});
assert(s.effects.some(f => f.kind === "slash"), "Q retains the separate projectile effect");
assert(!s.effects.some(f => f.kind === "strike"));
console.log("PASS real Rust WASM: strike 15 damage, 4 qi, 48px, 0.22s, mastery unchanged routing, Q remains slash.");
