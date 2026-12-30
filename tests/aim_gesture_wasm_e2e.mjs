import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real Rust WASM and actual client-side gesture/preview state machine; browser pointer capture separately verified.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const engine=process.argv[2]||'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm';
const previous=process.argv[3];
async function open(path=engine,save=''){
 const {instance}=await WebAssembly.instantiate(fs.readFileSync(path),{});
 const e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
 const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
 function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length))}finally{if(b.length)e.web_release(p,b.length)}}
 if(!save&&path===engine)save=await legacySkillSave();
 call(e.web_init,save);
 return {state:()=>read(e.web_state()),save:()=>read(e.web_save()),cmd:c=>call(e.web_command,JSON.stringify(c)),tick:d=>e.web_tick(d)};
}
function cmd(g,c,ok=true){const r=g.cmd(c);assert.equal(r.ok,ok,r.error);return r.state;}
function wait(g,s){while(s>0.0001){const dt=Math.min(.1,s);g.tick(dt);s-=dt;}}
function walk(g,x,y,global=false){
 for(let i=0;i<1500;i++){const s=g.state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){cmd(g,{type:'input',dx:0,dy:0});return}cmd(g,{type:'input',dx,dy});g.tick(Math.min(.1,d/(92+s.player.realm*7)));}
 assert.fail('real walk blocked '+x+','+y);
}
const cast=(g,slot,aim,ok=true)=>cmd(g,{type:'cast',slot,...(aim?{aim}:{})},ok);
const dummy=g=>g.state().mobs.find(m=>m.id==='dummy');

const ui=await import('data:text/javascript;base64,'+
 fs.readFileSync(new URL('../web/combat-aim.js',import.meta.url)).toString('base64'));
const {AimGesture,previewGeometry,autoAim,castAimMode,nearestSelectable,eligibleIds}=ui;
const g=await open(),gesture=new AimGesture();
let s=g.state();
const initial=s.player;
assert(gesture.start(12,'strike',s.world_id,100,100,true));
assert(!gesture.start(13,'kick',s.world_id,200,200,true),'no second casting pointer while skill active');
assert.equal(gesture.release(99,105,105,s.world_id),undefined,'movement pointer release does not cast');
assert(gesture.cancel(12));assert.equal(gesture.release(12,110,110,s.world_id),undefined);
assert.equal(g.state().player.qi,initial.qi);assert(!g.state().cooldowns.strike);
assert(gesture.start(12,'strike',s.world_id,100,100,true));
let release=gesture.release(12,104,100,s.world_id);
assert(release.tap);assert.deepEqual(release.aim,{mode:'auto'});
cast(g,'strike',autoAim(release.slot,null,s.cast_targets),false);
assert.equal(g.state().player.qi,initial.qi);assert(!g.state().cooldowns.strike);
assert.equal(gesture.release(12,104,100,s.world_id),undefined,'same release cannot cast twice');
walk(g,519,281);walk(g,775,281);walk(g,775,360);
s=g.state();
const row=s.techniques.find(t=>t.id==='weapon:sword:strike'),geo=previewGeometry(row);
assert.equal(geo.shape,'cone');assert.equal(geo.radius,row.range+row.hit_padding);
assert(Math.abs(geo.halfAngle-Math.acos(row.arc_cos))<1e-7);assert.equal(geo.nearRadius,row.omni_radius);
assert.equal(previewGeometry(s.techniques.find(t=>t.id==='skill:r')).shape,'circle');
assert.equal(previewGeometry(s.techniques.find(t=>t.id==='skill:e')).shape,'self');
const target=nearestSelectable(dummy(g),s.mobs,s.cast_targets);assert.equal(target.id,'dummy');
assert(!nearestSelectable({x:0,y:0},s.mobs,s.cast_targets));
const old=s.player,hp=dummy(g).hp;
cmd(g,{type:'input',dx:-1,dy:0});
assert(gesture.start(31,'strike',s.world_id,180,300,true));
gesture.move(31,228,300);
release=gesture.release(31,228,300,s.world_id);
assert(!release.tap);assert.deepEqual(release.aim,{mode:'direction',dx:1,dy:0});
cast(g,release.slot,release.aim);
assert(dummy(g).hp<hp);assert(g.state().player.qi<old.qi);
g.tick(.1);assert(g.state().player.x<old.x-8,'movement remains active while casting');
assert.equal(gesture.release(31,228,300,s.world_id),undefined);
cmd(g,{type:'input',dx:0,dy:0});wait(g,.4);
s=g.state();const resources=[s.player.qi,s.player.stamina];
assert(gesture.start(32,'q',s.world_id,180,300,true));
gesture.move(32,250,250);
release=gesture.release(32,250,250,s.world_id,{left:240,right:260,top:240,bottom:260});
assert.equal(release.aim,null,'cancel-zone release sends no cast');
assert(gesture.start(32,'q',s.world_id,180,300,true));
gesture.move(32,230,300);release=gesture.release(32,182,300,s.world_id);
assert.equal(release.aim,null,'return to origin cancels');
assert(gesture.start(32,'q',s.world_id,180,300,true));
release=gesture.release(32,230,300,'other_zone');
assert.equal(release.aim,null,'old zone gesture canceled');
assert.deepEqual([g.state().player.qi,g.state().player.stamina],resources);
assert(!g.state().cooldowns.slash);
s=g.state();assert(gesture.start(33,'q',s.world_id,180,300,true));
release=gesture.release(33,182,301,s.world_id);
assert.deepEqual(autoAim('q','dummy',s.cast_targets),{mode:'auto',target_id:'dummy'});
const away={x:s.player.x-90,y:s.player.y};
assert.deepEqual(castAimMode('q','pointer',true,away,'dummy',s.cast_targets),{mode:'pointer',...away},"manual pointer never redirects even when keyboardAuto enabled");
assert.deepEqual(castAimMode('q','keyboard',false,away,'dummy',s.cast_targets),{mode:'pointer',...away},"default keyboard quickcast never redirects to lock");
assert.deepEqual(castAimMode('q','keyboard',true,away,'dummy',s.cast_targets),{mode:'auto',target_id:'dummy'});
assert.deepEqual(castAimMode('q','auto',false,away,'dummy',s.cast_targets),{mode:'auto',target_id:'dummy'});

// Fork genuine saved state, not edited gameplay values, to prove a valid
// lock cannot silently redirect a manual cast using the production helper.
const manual=await open(engine,JSON.stringify(g.save()));
const manualHP=dummy(manual).hp;
const manualQi=manual.state().player.qi;
cast(manual,'q',castAimMode('q','keyboard',false,away,'dummy',manual.state().cast_targets));
assert.equal(dummy(manual).hp,manualHP,'actual manual cast with eligible lock misses deliberately');
assert(manual.state().player.qi<manualQi&&manual.state().cooldowns.slash>0);
const beforeQ=dummy(g).hp;
cast(g,release.slot,autoAim(release.slot,'dummy',s.cast_targets));
assert(dummy(g).hp<beforeQ);assert(g.state().cooldowns.slash>0);
assert(!gesture.release(33,182,301,s.world_id));
console.log('PASS actual client aiming gesture IDs, tap/direction/target lock, precise authority geometry, canceled and duplicate release no cast/resources, real moving cast');
