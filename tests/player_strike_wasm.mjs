import {initLegacySkills} from './legacy_skill_fixture.mjs';
// Real compiled Rust WASM, actual commands and returned effect snapshots.
// The renderer clock is evaluated at explicit RAF timestamps for deterministic cel verification.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {SwordStrikeClock, DrawnStrikeDiagnostics, STRIKE_CELL, STRIKE_FEET} from '../web/player-strike-animation.js';
const file=process.argv[2];
assert(file,'Pass a compiled production engine.wasm');
const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
const e=instance.exports, enc=new TextEncoder(), dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
const state=()=>read(e.web_state());
const cmd=command=>{
 const buf=enc.encode(JSON.stringify(command)), ptr=e.web_alloc(buf.length);
 try{new Uint8Array(e.memory.buffer,ptr,buf.length).set(buf);return read(e.web_command(ptr,buf.length));}
 finally{e.web_release(ptr,buf.length);}
};
await initLegacySkills(e);
let s=state();
assert.equal(s.player.equipped_weapon,'sword');
const originalCultivation=s.player.cultivation;
let time=1000;
const clock=new SwordStrikeClock();
const diagnostics=new DrawnStrikeDiagnostics();
assert.deepEqual(diagnostics.latest(),{id:null,facing:null,frameCount:0});
// Only poses selected from actual successful Rust effect snapshots are
// recorded as drawn; no ad hoc mock strike events are constructed.
function drawSample(effects,time){
 const pose=clock.sample(effects,time);
 if(pose)diagnostics.record(pose);
 return pose;
}
assert.equal(clock.sample(s.effects,time),null);
for(const [dx,dy,facing,row] of [[0,48,'down',0],[-48,0,'left',1],[48,0,'right',2],[0,-48,'up',3],[48,48,'down_right',0],[-48,48,'down_left',1],[48,-48,'up_right',2],[-48,-48,'up_left',3]]){
 const prevQi=s.player.qi;
 const pass=cmd({type:'strike',x:s.player.x+dx,y:s.player.y+dy});
 assert(pass.ok, pass.error);
 s=pass.state;
 const strike=s.effects.find(f=>f.kind==='strike');
 assert(strike);
 assert.equal(s.player.facing,facing);assert.equal(strike.facing,facing);
 assert.equal(s.player.qi,prevQi-4);
 assert.equal(s.player.cultivation,originalCultivation);
 assert(Math.abs(strike.ttl-.22)<.0001);
 assert(Math.abs(Math.hypot(strike.tx-strike.x,strike.ty-strike.y)-48)<.0001);
 const p=drawSample(s.effects,time);
 assert.equal(p.id,strike.id); assert.equal(p.facing,facing); assert.equal(p.row,row); assert.equal(p.frame,0);
 assert.deepEqual(diagnostics.latest(),{id:strike.id,facing,frameCount:1});
 // A real cooldown denial cannot create another event or reset body frame.
 const denied=cmd({type:'strike',x:s.player.x-dx,y:s.player.y-dy});
 assert(!denied.ok);
 const deniedState=denied.state??state();
 assert.equal(deniedState.effects.filter(f=>f.kind==='strike').length,1);
 assert.equal(drawSample(deniedState.effects,time+55).id,strike.id);
 assert.equal(drawSample(deniedState.effects,time+55).frame,1);
 assert.deepEqual(diagnostics.latest(),{id:strike.id,facing,frameCount:2},
   'repeated draw of the same frame does not increase the count; rejected attack preserves last ID');
 // Actual Rust advances; repeated returned event id does not rewind animation.
 e.web_tick(.1);
 s=state();
 assert(s.effects.some(f=>f.kind==='strike'&&f.id===strike.id));
 assert.equal(drawSample(s.effects,time+100).frame,2);
 assert.equal(drawSample(s.effects,time+175).frame,3);
 assert.equal(drawSample(s.effects,time+221),null);
 assert.deepEqual(diagnostics.latest(),{id:strike.id,facing,frameCount:4},
   'draw diagnostics persist after expiration without extending the attack');
 e.web_tick(.1); e.web_tick(.1); e.web_tick(.1); e.web_tick(.1);
 s=state();
 assert(!s.effects.some(f=>f.kind==='strike'));
 assert.equal(drawSample(s.effects,time+500),null);
 assert.deepEqual(diagnostics.latest(),{id:strike.id,facing,frameCount:4});
 time+=500;
}
const lastBeforeQ=diagnostics.latest();
const q=cmd({type:'skill',slot:'q',x:s.player.x+100,y:s.player.y});
assert(q.ok,q.error);
assert(q.state.effects.some(f=>f.kind==='slash'));
assert.equal(drawSample(q.state.effects,time),null,'Q cannot start basic sword body animation');
assert.deepEqual(diagnostics.latest(),lastBeforeQ);
assert.equal(q.state.player.cultivation,originalCultivation);
assert.equal(STRIKE_CELL,64); assert.deepEqual(STRIKE_FEET,[32,46]);
console.log('PASS real Rust WASM: all eight directions, 4 chronological body frames, no rewind, cooldown denial no new attack, game data unchanged, Q isolated; last actually drawn ID/facing/unique cel count persist without changing duration.');
