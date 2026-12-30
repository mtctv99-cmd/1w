import assert from 'node:assert/strict';
import fs from 'node:fs';
import {minimapProjection,miniPoint,inMiniView,minimapArrow,MINI_SPAN_PX,visibleMiniSeams} from '../web/minimap.js';
import {planeZones,planeBounds,originOf} from '../web/chunk-stream.js';
const manifest=JSON.parse(fs.readFileSync(new URL('../web/chunks/index.json',import.meta.url)));
const exterior=planeZones(manifest,'thanh_khe_thon'),bounds=planeBounds(exterior);
assert.deepEqual(bounds,exterior.reduce((b,z)=>{const [x,y]=originOf(z);return [Math.min(b[0],x),Math.min(b[1],y),Math.max(b[2],x+z.width_px),Math.max(b[3],y+z.height_px)]},[Infinity,Infinity,-Infinity,-Infinity]));assert.equal(MINI_SPAN_PX,680);
let checks=0,maxStep=0;
for(const [w,h] of [[192,128],[144,99],[104,70],[66,44]]){
  for(const y of [5,203,266,281,296,600,690]){
    let prev;
    for(let x=bounds[0]+5;x<bounds[2]-5;x+=2){
      const p=minimapProjection(exterior,bounds,[x,y],w,h),q=miniPoint([x,y],p);
      assert(p.sx===p.sy&&Math.abs((p.r-p.l)*p.sx-w)<1e-7&&Math.abs((p.b-p.t)*p.sy-h)<1e-7);
      assert(q[0]>=-1e-7&&q[0]<=w+1e-7&&q[1]>=-1e-7&&q[1]<=h+1e-7,'actual actor in view');
      if(prev){maxStep=Math.max(maxStep,Math.abs(p.t-prev.t));assert(Math.abs(p.t-prev.t)<=3,'continuous seam viewport')}
      prev=p;checks++;
    }
  }
  const town=minimapProjection(exterior,bounds,[519,359],w,h);
  assert(town.r-town.l<=680+1e-7&&town.l>0&&town.t>0);
  assert(inMiniView([500,300,550,350],town));
  assert(!inMiniView([1600,300,1700,350],town));
  const seam=minimapProjection(exterior,bounds,[1024,281],w,h);
  assert(seam.l<1024&&seam.r>1024&&seam.t>=0&&seam.b<=697+1e-7);
  const nw=minimapProjection(exterior,bounds,[-1280,89],w,h);assert(nw.l<-1280&&nw.r>-1280);
  for(const l of manifest.links.filter(l=>l.travel_mode==='walk_seam'&&l.status==='active')){
    const x=l.global_seam_x,y=(l.corridor_y[0]+l.corridor_y[1])/2;
    const p=minimapProjection(exterior,bounds,[x,y],w,h);
    assert(visibleMiniSeams(manifest.links,exterior,p).some(s=>s.id===l.id));
    assert(!visibleMiniSeams(manifest.links,exterior.filter(z=>z.zone_id!==l.ends[0].zone_id),p).some(s=>s.id===l.id));
  }
  const west=minimapProjection(exterior,bounds,[0,281],w,h);
  assert(west.l<0&&west.r>0&&west.t>=0&&west.b<=697+1e-7);
  for(const zone of manifest.zones.filter(z=>z.interior)){
    const [x,y]=originOf(zone),b=[x,y,x+zone.width_px,y+zone.height_px],p=minimapProjection([zone],b,[x+zone.width_px/2,y+zone.height_px/2],w,h);
    assert(p.l>=b[0]-1e-7&&p.r<=b[2]+1e-7&&p.t>=b[1]-1e-7&&p.b<=b[3]+1e-7);
    assert(p.sx===p.sy);checks++;
  }
}
assert.deepEqual(['up','right','down','left'].map(minimapArrow),[0,Math.PI/2,Math.PI,-Math.PI/2]);
for(const [f,a] of [['up_right',Math.PI/4],['down_right',Math.PI*3/4],['down_left',-Math.PI*3/4],['up_left',-Math.PI/4]])assert(Math.abs(minimapArrow(f)-a)<1e-8);
console.log('PASS '+checks+' actual manifest minimap projection tests, max seam step '+maxStep.toFixed(3)+' px, all interior planes, fixed 680 span, no browser mocks');
