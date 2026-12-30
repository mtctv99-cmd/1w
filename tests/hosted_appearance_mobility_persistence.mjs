// Actual release WASM and actual production bridge source. Inject only a
// Storage write exception (fault test); controlled clock exercises the exact
// 50ms bridge callback rather than waiting wall-clock. No fake game/state.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const wasm=process.argv[2];assert(wasm);
const raw=fs.readFileSync(wasm),bridge=fs.readFileSync(new URL('../web-hosted/local-engine.js',import.meta.url),'utf8');
const key='1w-rust-alpha-save-v1',store=new Map();
let timer,clock=0,writes=0,failNext=false;
const localStorage={getItem:k=>store.get(k)??null,setItem(k,v){if(failNext){failNext=false;throw new Error('Injected quota write failure')}writes++;store.set(k,String(v));}};
const document={hidden:false,addEventListener(){}},window={addEventListener(){},fetch:async path=>{assert.equal(path,'/engine.wasm?v=0.22.2');return new Response(raw);}};
const ctx=vm.createContext({window,document,performance:{now:()=>clock},location:{href:'https://example.test/',origin:'https://example.test'},localStorage,TextEncoder,TextDecoder,WebAssembly,Uint8Array,Response,URL,console,setInterval:fn=>{timer=fn;return 1}});
vm.runInContext(bridge,ctx);
const call=async (path,body)=>{const r=await window.fetch(path,body===undefined?undefined:{body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
const cmd=(type,args={})=>call('/api/command',{type,...args});
const state=async()=>(await call('/api/state')).data;
function advance(ms){for(let t=0;t<ms;t+=50){clock+=50;timer()}}
const initial=await state();assert.equal(initial.player.appearance.preset_id,'male_adult_van_du');
let r=await cmd('save');assert(r.data.ok);const old=store.get(key);assert(old);
failNext=true;r=await cmd('set_appearance',{preset_id:'female_adult_sage',expected_preset_id:'male_adult_van_du'});
assert.equal(r.status,422);assert.equal(r.data.ok,false);assert.match(r.data.error,/giữ nguyên/);
assert.equal(r.data.state.player.appearance.preset_id,'male_adult_van_du');
assert.equal((await state()).player.appearance.preset_id,'male_adult_van_du');assert.equal(store.get(key),old);
r=await cmd('set_appearance',{preset_id:'female_adult_sage',expected_preset_id:'male_adult_van_du'});
assert.equal(r.status,200);assert.equal(JSON.parse(store.get(key)).player.appearance.preset_id,'female_adult_sage');
const before=await state(),x=before.player.x;
const tap=async()=>{assert((await cmd('dodge_gesture_begin',{dx:1,dy:0})).data.ok);return cmd('dodge_gesture_release',{dx:1,dy:0})};
let count=writes;r=await tap();assert(r.data.state.dodge_charge.pending_tap);assert.equal(writes,count);
advance(150);assert.equal((await state()).player.x,x);assert.equal(writes,count);
advance(50);const landed=await state();assert(Math.abs(landed.player.x-x-60)<.2);assert.equal(writes,count+1);assert(Math.abs(JSON.parse(store.get(key)).player.x-landed.player.x)<.01);
await state();assert.equal(writes,count+1,'same event persists once');
advance(1500);count=writes;const pre=await state();r=await tap();assert(r.data.state.dodge_charge.pending_tap);advance(50);r=await tap();assert(r.data.ok);assert.equal(r.data.state.effects.filter(e=>e.kind==='blink').length,1);assert(Math.abs(r.data.state.player.x-pre.player.x-100)<.2);assert.equal(writes,count+1);assert.equal(JSON.parse(store.get(key)).player.appearance.preset_id,'female_adult_sage');
advance(1500);count=writes;const immediate=await state();r=await cmd('dodge',{dx:-1,dy:0});assert(r.data.ok);
assert.equal(r.data.state.effects.filter(e=>e.kind==='dodge').length,1);
assert(Math.abs(r.data.state.player.x-immediate.player.x+60)<.2);
assert(!r.data.state.dodge_charge.charging&&!r.data.state.dodge_charge.pending_tap);
// Legacy direct dodge is also in the existing generic action-save list.
// The two identical storage writes are not two commands or two stamina costs.
assert.equal(writes,count+2,'immediate event and existing generic save path run before reply');
const durable=JSON.parse(store.get(key));assert.equal(durable.player.x,r.data.state.player.x);assert.equal(durable.player.stamina,r.data.state.player.stamina);
const denied=await cmd('dodge',{dx:-1,dy:0});assert(!denied.data.ok);assert.equal(writes,count+2);
await state();assert.equal(writes,count+2,'same event poll introduces no additional writes');
console.log('PASS exact production-adapter + actual release WASM: injected storage exception rolls cosmetic CAS back; durable successful selection, pending not saved, actual immediate event saved and existing generic action save retained, delayed single and blink saved once each');
