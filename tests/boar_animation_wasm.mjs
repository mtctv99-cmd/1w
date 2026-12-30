import {legacySkillSave} from './legacy_skill_fixture.mjs';
// Real WASM movement/combat and actual generated PNGs; clock unit adversarial samples
// are separate from the real-state renderer acceptance. Canvas2D native, not browser.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const {BoarAnimationClock,drawBoarFrame}=await import('data:text/javascript;base64,'+fs.readFileSync(new URL('../web/boar-animation.js',import.meta.url)).toString('base64'));
const {createCanvas,loadImage}=createRequire(import.meta.url)('@napi-rs/canvas');
const file=process.argv[2];assert(file);const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{}),e=instance.exports,enc=new TextEncoder(),dec=new TextDecoder();
const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
function call(fn,s=''){const b=enc.encode(s),p=b.length?e.web_alloc(b.length):0;try{if(b.length)new Uint8Array(e.memory.buffer,p,b.length).set(b);return read(fn(p,b.length));}finally{if(b.length)e.web_release(p,b.length)}}
call(e.web_init,await legacySkillSave());const id='field_boar_river',state=()=>read(e.web_state()),mob=()=>state().mobs.find(m=>m.id===id);let now=0;
const cmd=c=>{const r=call(e.web_command,JSON.stringify(c));assert(r.ok,r.error);return r.state};
const clock=new BoarAnimationClock(),sheets={move:await loadImage('web/assets/monster-animations/boar-move.png'),combat:await loadImage('web/assets/monster-animations/boar-combat.png')};
let poses=new Set(),draws=0,walkFrames=new Set(),hitFrames=new Set(),whiffFrames=new Set(),hurtFrames=new Set();
function draw(p){if(!p)return;const cv=createCanvas(96,96),c=cv.getContext('2d');drawBoarFrame(c,sheets[p.sheet],p,48,64);const arr=c.getImageData(0,0,96,96).data;let count=0,bottom=-1;for(let y=0;y<96;y++)for(let x=0;x<96;x++)if(arr[(y*96+x)*4+3]>0){count++;bottom=Math.max(bottom,y)}assert(count>70&&bottom===63,'actual opaque cel and exact ground pivot');poses.add(p.action);draws++;if(p.action==='walk')walkFrames.add(p.column);if(p.action==='attack')(p.attackHit?hitFrames:whiffFrames).add(p.column);if(p.action==='hurt')hurtFrames.add(p.column);}
function sample(){const m=mob();if(!m)return; const p=clock.sample(id,m.visual,m.hp>0,true,now);if(m.hp<=0){assert.equal(p,null);return;}assert(p);if(p.action==='attack'){assert(m.visual.attack_seq===p.attackSeq);assert.equal(p.attackHit,m.visual.attack_hit);assert.equal(p.facing,m.visual.attack_facing);}if(p.action==='hurt'){assert(m.visual.hurt_seq===p.hurtSeq);assert.equal(p.facing,m.visual.hurt_facing);}draw(p);}
function tick(dt){e.web_tick(dt);now+=dt*1000;sample();}
function wait(t){while(t>.0001){let d=Math.min(.05,t);tick(d);t-=d}}
function walk(x,y,global=false){for(let i=0;i<1500;i++){const s=state(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);if(d<.2){cmd({type:'input',dx:0,dy:0});return;}cmd({type:'input',dx,dy});tick(Math.min(.1,d/(92+s.player.realm*7)));}assert.fail('actual path stuck');}
walk(519,281);walk(990,281);walk(1096,281,true);walk(660,416);
let m=mob();assert(m.hp>0&&m.visual);const oldHp=state().player.hp;
cmd({type:'dodge',dx:m.x-state().player.x,dy:m.y-state().player.y});tick(.05);assert.equal(state().player.hp,oldHp);assert(!mob().visual.attack_hit);wait(.4);wait(.85);assert(state().player.hp<oldHp);
m=mob();cmd({type:'skill',slot:'q',x:m.x,y:m.y});sample();assert(mob().hp<m.hp&&mob().hp>0);wait(.3);
assert(poses.has('idle')&&poses.has('walk')&&poses.has('attack')&&poses.has('hurt'));assert(walkFrames.size>=2);assert(whiffFrames.size>=2);assert(hitFrames.size>=1);assert(hurtFrames.has(3));
// Real current snapshot remains immutable while render deadlines advance.
const s=mob().visual,p0=clock.sample(id,s,true,true,now);const late=clock.sample(id,s,true,true,now+2000);assert(!['attack','hurt'].includes(late.action));
// Separate adversarial clock regression, not mock gameplay acceptance: newer
// generation after skipped dead/inactive state is accepted; old packet never replays.
const c=new BoarAnimationClock(),v={generation:4,facing:'right',moving:false,attack_seq:8,attack_facing:'left',attack_remaining:.35,attack_hit:true,hurt_seq:0,hurt_remaining:0};
assert.equal(c.sample('x',v,true,true,0).facing,'left');assert.equal(c.sample('x',{...v,facing:'up'},true,true,130).column,1);assert.equal(c.sample('x',v,true,true,500).action,'idle');
const fresh={...v,generation:5,attack_seq:1,attack_facing:'up',attack_hit:false};assert.equal(c.sample('x',fresh,true,true,510).action,'attack');assert.equal(c.sample('x',v,true,true,520).facing,'up');assert.equal(c.sample('x',fresh,true,true,900).action,'idle');
assert.equal(c.sample('x',{...fresh,attack_remaining:0},false,true,910),null);assert.equal(c.sample('x',fresh,true,true,920),null);
assert.equal(c.sample('x',{...fresh,generation:6},true,true,930).action,'attack');
console.log('PASS actual boar WASM movement/whiff/hit/nonlethal hurt, real Canvas2D draw and fixed pivot:',draws,'frame samples, walk',walkFrames.size,'hit',hitFrames.size,'whiff',whiffFrames.size,'hurt',hurtFrames.size,'; stale generation clock unit PASS');
