import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
const here=new URL('.',import.meta.url);
const disk=fs.readFileSync(new URL('../../web/local-atlas.json',here));
const data=JSON.parse(disk);
const page=fs.readFileSync(new URL('world-map.html',here),'utf8');
const script=page.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script);
const raw=fs.readFileSync(new URL('local-camera.js',here),'utf8');
assert(script.includes(raw),'actual camera source');
const meta=JSON.parse(script.match(/^const LOCAL_ATLAS_META=(.*);$/m)[1]);
assert.equal(meta.sha256,crypto.createHash('sha256').update(disk).digest('hex'));
assert.equal(meta.chunk_manifest_sha256,data.chunk_manifest_sha256);
const G=vm.runInNewContext(raw+';LOCAL_GEO;');
const b=data.bounds_px,points=[];
for(const z of data.zones){
  const origin=G.global(z,[0,0]);assert.deepEqual(Array.from(origin),z.origin_px);
  for(const cat of ['paths','buildings','pois','props']){
    for(const r of z.records[cat]||[]){
      const p=[r.x,r.y],world=G.global(z,p);assert(G.local(z,world).every((v,i)=>Math.abs(v-p[i])<1e-8));points.push(world);
      if(r.w!=null&&r.h!=null)points.push(G.global(z,[r.x+r.w,r.y+r.h]));
    }
  }
}
assert.equal(G.zoneAt(data.zones,[1023,281]).id,'thanh_khe_thon');
assert.equal(G.zoneAt(data.zones,[1024,281]).id,'thanh_khe_ngoai_vuc');
assert.equal(G.zoneAt(data.zones,[500,-10]),undefined,'unknown area is not playable');
if(data.zones.some(z=>z.id==='thanh_khe_tay_lo')){assert.equal(G.zoneAt(data.zones,[-1,281]).id,'thanh_khe_tay_lo');assert.equal(G.zoneAt(data.zones,[0,281]).id,'thanh_khe_thon');assert.deepEqual(data.bounds_px,data.zones.reduce((b,z)=>[Math.min(b[0],z.origin_px[0]),Math.min(b[1],z.origin_px[1]),Math.max(b[2],z.origin_px[0]+z.size_px[0]),Math.max(b[3],z.origin_px[1]+z.size_px[1])],[Infinity,Infinity,-Infinity,-Infinity]));}
assert.equal(G.zoneAt(data.zones,[-1281,89]).id,'thanh_khe_tay_bac_lo');assert.equal(G.zoneAt(data.zones,[-1280,89]).id,'thanh_khe_tay_lo');
let n=0;
const near=(a,b)=>Math.abs(a-b)<1e-8;
for(const [w,h] of [[360,300],[390,530],[820,480],[1280,720],[1800,900]]){
  for(const z of [1,1.5,3,6,12]){
    const camera=G.make(b,w,h,1152,284,z);
    for(const p of points){const q=G.unproject(G.project(p,camera),camera);assert(near(p[0],q[0])&&near(p[1],q[1]));n++}
    const anchor=[w*.53,h*.48],base=G.make(b,w,h,0,284,10),p=G.unproject(anchor,base);
    const zoomed=G.zoomAt(base,1.1,anchor),q=G.project(p,zoomed);
    assert(near(q[0],anchor[0])&&near(q[1],anchor[1]),'anchor stays fixed, not clamped');
    const moved=G.pan(zoomed,25,-15),q2=G.project(p,moved);
    assert(near(q2[0],anchor[0]+25)&&near(q2[1],anchor[1]-15));
    const resized=G.resize(moved,w+71,h+37);assert(near(resized.fit*resized.zoom,moved.fit*moved.zoom));
    const max=G.make(b,w,h,-1e6,1e6,1e9);assert(max.zoom===G.zoomLimit(max.fit));assert(max.fit*max.zoom>=2-1e-8);n+=4
  }
}
assert(page.includes('id="localAtlas"')&&page.includes('Xem địa đồ địa phương'));
assert(script.includes("fetch(u,{cache:'force-cache'})"));
console.log('PASS local atlas bundle SHA, exact source camera + '+n+' geometry/camera checks; no mock DOM. Browser input/render still untested.');
