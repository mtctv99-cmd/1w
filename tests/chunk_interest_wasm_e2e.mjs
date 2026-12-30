/** Actual Rust WASM player movement; verify authority AOI updates, chunk records and persistence.
 * Does not simulate a browser viewport or claim renderer/world unloading.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const file=process.argv[2]||path.join(root,'wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm');
const index=JSON.parse(fs.readFileSync(path.join(root,'web/chunks/index.json')));
async function engine(save=''){
  const {instance}=await WebAssembly.instantiate(fs.readFileSync(file),{});
  const e=instance.exports,dec=new TextDecoder(),enc=new TextEncoder();
  const read=n=>JSON.parse(dec.decode(new Uint8Array(e.memory.buffer,e.web_result_ptr(),n)));
  function invoke(fn,text=''){
    const bytes=enc.encode(text),p=bytes.length?e.web_alloc(bytes.length):0;
    try{
      if(bytes.length)new Uint8Array(e.memory.buffer,p,bytes.length).set(bytes);
      return read(fn(p,bytes.length));
    }finally{if(bytes.length)e.web_release(p,bytes.length);}
  }
  invoke(e.web_init,save);
  return {
    state:()=>read(e.web_state()),world:()=>read(e.web_world()),save:()=>read(e.web_save()),tick:dt=>e.web_tick(dt),
    cmd(command){const r=invoke(e.web_command,JSON.stringify(command));assert(r.ok,r.error);return r.state;}
  };
}
let game=await engine();
const history=new Set(), uniqueObserved=new Set();
let sawSubset=false;
function inspect(){
  const s=game.state(),w=game.world(),i=s.chunk_interest;
  assert.equal(i.zone_id,s.world_id);
  assert.equal(i.chunk_px,w.tile_size*index.tiles_per_chunk);
  assert.equal(index.collision_halo_px,192);
  assert.deepEqual(i.current,{cx:Math.floor(s.player.x/i.chunk_px),cy:Math.floor(s.player.y/i.chunk_px)});
  const zone=index.zones.find(z=>z.zone_id===i.zone_id);
  assert(zone);
  const key=c=>`${c.cx}_${c.cy}`;
  const authority=i.authority.map(key),prefetch=i.prefetch.map(key);
  assert(authority.includes(key(i.current)));
  assert(!prefetch.some(k=>authority.includes(k)));
  sawSubset||=authority.length<zone.chunks.length;
  history.add(`${s.world_id}:${key(i.current)}`);
  for(const c of [...i.authority,...i.prefetch]){
    const item=zone.chunks.find(x=>x.cx===c.cx&&x.cy===c.cy);
    assert(item,'selected chunk exists in actual manifest');
    const id=item.path;
    if(uniqueObserved.has(id))continue;
    const data=fs.readFileSync(path.join(root,'web/chunks',item.path));
    assert.equal(crypto.createHash('sha256').update(data).digest('hex'),item.sha256);
    const chunk=JSON.parse(data);
    assert.equal(chunk.zone_id,i.zone_id);
    assert.equal(chunk.source_revision,zone.source_revision);
    assert.deepEqual(chunk.bounds_px,item.bounds_px);
    uniqueObserved.add(id);
  }
  return s;
}
function walk(x,y,global=false){
  for(let j=0;j<500;j++){
    const s=inspect(),p=global?s.exterior.player_global:[s.player.x,s.player.y],dx=x-p[0],dy=y-p[1],d=Math.hypot(dx,dy);
    if(d<1){game.cmd({type:'input',dx:0,dy:0});return;}
    game.cmd({type:'input',dx,dy});game.tick(Math.min(.1,d/(92+s.player.realm*7)));
  }
  assert.fail(`blocked route ${x},${y}`);
}
inspect();
walk(519,281);walk(33,281);walk(33,464);inspect();
assert(history.has('thanh_khe_thon:1_0')&&history.has('thanh_khe_thon:0_0'),'real horizontal seam crossing');
walk(33,546);walk(210,546);
assert(history.has('thanh_khe_thon:0_1'),'real vertical seam crossing');
walk(33,546);walk(33,281);walk(990,281);
walk(1096,281,true);
let s=inspect();
assert.equal(s.world_id,'thanh_khe_ngoai_vuc');
assert.deepEqual(s.chunk_interest.current,{cx:0,cy:0});
walk(420,416);walk(620,416);
s=inspect();
assert.equal(s.chunk_interest.current.cx,1);
assert(history.has('thanh_khe_ngoai_vuc:1_0'),'actual bridge crosses chunk seam');
const saved=game.save();
game=await engine(JSON.stringify(saved));
assert.deepEqual(inspect().chunk_interest.current,s.chunk_interest.current);
assert.equal(inspect().world_id,s.world_id);
assert(sawSubset,'real interest covers only a subset of one current zone');
console.log('PASS actual WASM AOI: horizontal/vertical seams, continuous exterior crossing, partial interest subset, '+history.size+' real visited chunk keys, '+uniqueObserved.size+' manifest payload hashes checked, save/reload');
