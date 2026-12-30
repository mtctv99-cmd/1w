// Deterministic tests of the exact embedded runtime camera math. No DOM or browser mocks.
// The translated-data case is a mathematical input only, never a proposal to move the world.
import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const html=fs.readFileSync(new URL('./world-map.html',import.meta.url),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const core=script.match(/\/\/ GEOMETRY_START\n([\s\S]+?)\/\/ GEOMETRY_END/)[1];
assert.equal(core,fs.readFileSync(new URL('./atlas-geometry.js',import.meta.url),'utf8'));
const source=JSON.parse(script.match(/^\s*const WORLD=(.*);$/m)[1]);
const catalogSource=JSON.parse(script.match(/^\s*const CATALOG=(.*);$/m)[1]);
const makeApi=(world,catalog)=>new vm.Script('const WORLD='+JSON.stringify(world)+';const CATALOG='+JSON.stringify(catalog)+';'+core+';GEO;').runInNewContext();
let checks=0;
function near(a,b,msg='precision'){assert(Math.abs(a-b)<1e-7,msg+': '+a+' vs '+b);checks++}
function pair(a,b,msg){near(a[0],b[0],msg);near(a[1],b[1],msg)}
function check(v,msg){assert(v,msg);checks++}
const viewports=[[280,500],[360,530],[390,844],[844,390],[768,1024],[1366,768],[1920,1080]];
function run(G,label){
 const B=G.bounds,C=G.worldCenter;
 function legal(cam){
  const v=G.cameraView(cam), [x1,y1,x2,y2]=G.viewBounds(v);
  if(x2-x1>=G.dimensions.width)near(cam.cx,C[0],label+' letterbox x');
  else check(x1>=B[0]-1e-7&&x2<=B[2]+1e-7,label+' pan bounds x');
  if(y2-y1>=G.dimensions.height)near(cam.cy,C[1],label+' letterbox y');
  else check(y1>=B[1]-1e-7&&y2<=B[3]+1e-7,label+' pan bounds y');
  check(cam.zoom>=1&&cam.zoom<=G.MAX_ZOOM,'zoom within bounds');
 }
 for(const [width,height] of viewports){
   let fit=G.makeCamera(width,height);legal(fit);
   pair([fit.cx,fit.cy],C,'fit center');
   const vv=G.cameraView(fit);
   for(const p of G.locations.map(l=>l.world_position)){
      pair(G.unproject(G.project(p,vv),vv),p,'world/screen roundtrip');
      pair(G.fromMini(G.toMini(p,180,120),180,120),p,'minimap roundtrip');
   }
   pair(G.toMini(B.slice(0,2),180,120),[0,0],'nonzero min bounds mini');
   pair(G.toMini(B.slice(2,4),180,120),[180,120],'nonzero max bounds mini');
   let cam=G.focusCamera(fit,C,8),v=G.cameraView(cam);
   const p=[width*.62,height*.58],old=G.unproject(p,v);
   for(let i=0;i<50;i++){
      cam=G.zoomCamera(cam,G.wheelFactor(-100,0,height),p);
      pair(G.unproject(p,G.cameraView(cam)),old,'wheel anchor');
      cam=G.zoomCamera(cam,G.wheelFactor(100,0,height),p);
      pair(G.unproject(p,G.cameraView(cam)),old,'wheel inverse anchor');
   }
   near(cam.zoom,8,'inverse wheel cycle');
   near(G.wheelFactor(-2,1,height),G.wheelFactor(-32,0,height),'line vs pixel wheel');
   near(G.wheelFactor(-1,2,height),G.wheelFactor(-height,0,height),'page vs pixel wheel');
   // Mixed pinch pan and zoom anchored at moving midpoint.
   const q=[p[0]+18,p[1]-7];
   cam=G.zoomCamera(cam,1.5,q,p);
   pair(G.unproject(q,G.cameraView(cam)),old,'translated pinch anchor');
   const start=[cam.cx,cam.cy],s=G.cameraView(cam).scale;
   cam=G.panCamera(cam,20,-12);
   pair([cam.cx,cam.cy],[start[0]-20/s,start[1]+12/s],'drag camera');
   legal(G.panCamera(cam,1e8,1e8));legal(G.panCamera(cam,-1e8,-1e8));
   legal(G.zoomCamera(cam,1e8,p));legal(G.zoomCamera(cam,1e-8,p));
   assert.equal(G.zoomCamera(cam,NaN,p),cam);checks++;
   const wide=G.resizeCamera(G.makeCamera(width,height),height,width);
   near(wide.zoom,1,'fit persists across resize');pair([wide.cx,wide.cy],C,'fit centered after resize');legal(wide);
   // Scale preservation if new ratio is within allowed zoom range; center preservation
   // unless bounds clamp; test only a 15% resize to guarantee unconstrained result.
   cam=G.focusCamera(fit,C,8);const resized=G.resizeCamera(cam,width*1.15,height*1.15);
   pair([resized.cx,resized.cy],C,'resize center');near(G.cameraView(cam).scale,G.cameraView(resized).scale,'resize absolute scale');
   assert.equal(G.resizeCamera(cam,0,0),cam);checks++;
   // Two actual anchors just 60 world units apart. Focus each in both directions.
   for(const [selected,neighbor] of [[G.active[0],G.active[1]],[G.active[1],G.active[0]]]){
     const focused=G.focusClosePair(fit,selected.world_position,neighbor.world_position);
     legal(focused);
     const a=G.project(selected.world_position,G.cameraView(focused)),b=G.project(neighbor.world_position,G.cameraView(focused));
     pair(a,[width/2,height/2],'selected focus at center');
     check(Math.hypot(a[0]-b[0],a[1]-b[1])>=36-1e-7,'close locations ≥36 CSS px');
   }
 }
}
run(makeApi(source,catalogSource),'canonical');
const dx=-4321,dy=2100;
const translate=p=>[p[0]+dx,p[1]+dy];
const shifted=structuredClone(source);
const b=shifted.coordinate_system.bounds;shifted.coordinate_system.bounds=[b[0]+dx,b[1]+dy,b[2]+dx,b[3]+dy];
for(const l of shifted.locations)l.world_position=translate(l.world_position);
shifted.continent.coastline=shifted.continent.coastline.map(translate);
for(const r of shifted.regions){r.polygon=r.polygon.map(translate);r.center=translate(r.center)}
for(const i of shifted.islands)i.polygon=i.polygon.map(translate);
for(const g of [...shifted.rivers,...shifted.mountain_ranges])g.points=g.points.map(translate);
const shiftedCatalog=structuredClone(catalogSource);
for(const z of shiftedCatalog.zones)z.macro_position=translate(z.macro_position);
for(const l of shiftedCatalog.locations)l.world_position=translate(l.world_position);
run(makeApi(shifted,shiftedCatalog),'translated bounds');
console.log('PASS: '+checks+' runtime camera assertions across 7 desktop/mobile viewport sizes, canonical and translated bounds. Browser input and rendering NOT tested here.');
