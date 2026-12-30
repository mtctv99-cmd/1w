import fs from 'node:fs';
import assert from 'node:assert/strict';
import {dedupRecords,orderedRequests} from '../web/chunk-stream.js';
const m=JSON.parse(fs.readFileSync('web/chunks/index.json'));
const catalog=JSON.parse(fs.readFileSync('content/world-catalog.json'));
let checks=0;
for(const z of m.zones){
 const source=catalog.zones.find(p=>p.id===z.zone_id);assert(source);
 const w=JSON.parse(fs.readFileSync('content/'+source.content_file));
 const chunks=new Map(z.chunks.map(e=>[e.cx+','+e.cy,JSON.parse(fs.readFileSync('web/chunks/'+e.path))]));
 for(const [width,height] of [[240,170],[360,250],[560,320],[900,540]]){
  for(let y=0;y<=w.height;y+=32)for(let x=0;x<=w.width;x+=32){
   const sx=Math.max(0,Math.min(w.width-width,x-width/2)),sy=Math.max(0,Math.min(w.height-height,y-height/2));
   const view=[sx,sy,sx+width,sy+height];
   const visible=orderedRequests(z,view,m.collision_halo_px).visible.map(e=>chunks.get(e.cx+','+e.cy));
   const recs=dedupRecords(visible);
   const point=(x,y)=>x>=sx-100&&x<=sx+width+100&&y>=sy-100&&y<=sy+height+100;
   const predicate={
    buildings:b=>b.x+b.w>=sx-100&&b.x<=sx+width+100&&b.y+b.h>=sy-100&&b.y<=sy+height+100,
    trees:p=>point(p[0],p[1]+9),
    props:p=>point(p.x,p.y),
    pois:p=>point(p.x,p.y)
   };
   // Natural terrain masks sample up to 64px past the visible extent.
   // Verify both actual polygon categories are resident/deduplicated there.
   const overlaps=h=>{const [l,t,ww,hh]=h.bounds;return l<=sx+width+64&&l+ww>=sx-64&&t<=sy+height+64&&t+hh>=sy-64};
   for(const [category,authored] of [['field_habitats',w.landscape?.habitats],['ground_patches',w.design?.ground_patches]]){
     if(!authored?.length)continue;
     const expected=authored.filter(overlaps).map(h=>h.id).sort();
     const seen=recs.filter(r=>r.category===category&&overlaps(r.data)).map(r=>r.data.id).sort();
     assert.deepEqual(seen,expected,'exact padded visible authored '+category+' masks');checks++;
   }
   for(const category of Object.keys(predicate)){
     const old=w[category].map((p,i)=>({p,i})).filter(({p})=>predicate[category](p)).map(({i})=>i);
     const streamed=recs.filter(r=>r.category===category&&predicate[category](r.data)).map(r=>r.source_ordinal);
     assert.deepEqual(streamed,old,z.zone_id+' '+category+' halo visibility, dedup ordinal order');checks++;
   }
  }
 }
}
console.log('PASS '+checks+' actual world visual-layer/halo equivalence checks, no duplicate static objects or changed tree ordinals. Browser rendering untested.');
