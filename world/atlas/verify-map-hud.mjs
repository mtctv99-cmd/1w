import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const here=new URL('.',import.meta.url);
const data=JSON.parse(fs.readFileSync(new URL('../../web/local-atlas.json',here)));
const camera=fs.readFileSync(new URL('./local-camera.js',here),'utf8');
const ground=fs.readFileSync(new URL('./local-ground.js',here),'utf8');
const page=fs.readFileSync(new URL('world-map.html',here),'utf8');
assert(page.includes(camera)&&page.includes(ground),'runtime source geometry/selection exact');
const {G,T}=vm.runInNewContext(camera+ground+';({G:LOCAL_GEO,T:LOCAL_GROUND});');
const tiles=data.ground_tiles;assert.equal(tiles.length,10);
const owners=data.zones.flatMap(z=>z.chunks.map(q=>({zone_id:z.id,cx:q.cx,cy:q.cy,bounds_px:q.bounds_px.map((v,i)=>v+z.origin_px[i%2])})));
assert.equal(owners.length,10);
let checks=0,max=0;
for(const [w,h] of [[320,260],[390,650],[844,350],[1366,750],[1920,1080]]){
  const fit=G.make(data.bounds_px,w,h);
  assert.equal(T.wanted(tiles,fit).length,0,'no detail fetch at fit');
  for(const zoom of [2,3,6,12])for(const [x,y] of [[300,200],[1024,281],[1800,200],[2200,625]]){
    const cam=G.make(data.bounds_px,w,h,x,y,zoom),plan=T.plan(tiles,cam,owners),visible=plan.wanted;
    if(plan.reason==='detail')assert.equal(visible.length,plan.visible,'raster detail must cover every intersecting owner');
    if(plan.reason==='capacity')assert(visible.length===0&&plan.visible>6);
    if(plan.reason==='detail'&&visible.length){const missing=tiles.filter(e=>e!==visible[0]);const absent=T.plan(missing,cam,owners);assert.equal(absent.reason,'unavailable');assert.equal(absent.wanted.length,0)}
    assert(visible.length<=6);max=Math.max(max,visible.length);
    const [l,t]=G.unproject([0,0],cam),[r,b]=G.unproject([w,h],cam);
    for(const tile of visible){const [a,c,d,e]=tile.bounds_px;assert(a<r&&d>l&&c<b&&e>t)}
    if(cam.fit*cam.zoom<.55)assert.equal(visible.length,0);
    checks++;
  }
}
// Exact same viewport reopen must keep off-center town position. Resize
// previously built an initial zoom-1 camera which silently clamped to midpoint
// before restoring zoom. Actual constrained center must be retained when valid.
const town=G.make(data.bounds_px,1366,750,519,281,2.62);
assert.equal(town.cx,519);assert.equal(town.cy,281);
for(let i=0;i<3;i++){const same=G.resize(town,town.width,town.height);assert.equal(same.cx,town.cx);assert.equal(same.cy,town.cy);assert(Math.abs(same.zoom-town.zoom)<1e-9);checks++}
const resized=G.resize(town,1280,620),reopened=G.resize(resized,town.width,town.height);
assert.equal(resized.cx,town.cx);assert.equal(reopened.cx,town.cx);assert.equal(reopened.cy,town.cy);checks++;
// Search actual owner geometries for a visible over-cap detail viewport.
let overCap=false;
for(const [w,h] of [[1366,750],[1920,1080],[1200,800]])for(const zoom of [1.8,1.87,2])for(const x of [900,1024,1300,1700]){
 const plan=T.plan(tiles,G.make(data.bounds_px,w,h,x,281,zoom),owners);
 if(plan.visible>6){overCap=true;assert.equal(plan.reason,'capacity');assert.equal(plan.wanted.length,0);checks++}
}
assert(overCap,'actual owner geometry has over-cap viewport');
const raw=fs.readFileSync(new URL('../../web/game.js',here),'utf8');
const src=raw.match(/function miniTransform\(\) \{[\s\S]*?\n\}/)[0];
const ctx=vm.createContext({});
const run=(bounds,width,height)=>{ctx.stream={bounds};ctx.mini={width,height};return vm.runInContext(src+';miniTransform()',ctx)};
for(const bounds of [data.bounds_px,[0,0,1024,704],[0,0,256,384],[-48,-25,300,70]])for(const [w,h] of [[144,99],[110,82],[200,75]]){
  const t=run(bounds,w,h);assert.equal(t.sx,t.sy);
  const [a,b,c,d]=bounds,x=(a-t.l)*t.sx,y=(b-t.t)*t.sy,x2=(c-t.l)*t.sx,y2=(d-t.t)*t.sy;
  assert(x>=-1e-8&&y>=-1e-8&&x2<=w+1e-8&&y2<=h+1e-8);
  assert(Math.abs(x+x2-w)<1e-8&&Math.abs(y+y2-h)<1e-8);
  checks++;
}
assert(page.includes('Địa đồ Thanh Khê')&&page.includes('position:fixed;inset:0;z-index:60'));
console.log('PASS '+checks+' actual viewport/minimap transforms; max wanted '+max+', zero at fit; no DOM mock. Browser requests/gesture require QA.');
