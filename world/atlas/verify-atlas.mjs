import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const here=path.dirname(new URL(import.meta.url).pathname);
const html=fs.readFileSync(path.join(here,'world-map.html'),'utf8');
const script=html.match(/<script>([\s\S]*?)<\/script>/)[1];
new vm.Script(script); // browser script compiles, not a fake DOM.
const worldJSON=script.match(/^\s*const WORLD=(.*);$/m)[1];
const catalogJSON=script.match(/^\s*const CATALOG=(.*);$/m)[1];
const catalogSource=JSON.parse(fs.readFileSync(path.resolve(here,"../../content/world-catalog.json"),"utf8"));
const source=JSON.parse(fs.readFileSync(path.resolve(here,'../../content/world-layout.json'),'utf8'));
const fieldSource=JSON.parse(fs.readFileSync(path.resolve(here,'../../content/field.json'),'utf8'));
assert.deepEqual(JSON.parse(worldJSON),source,'embedded canonical geography must equal actual game JSON');
assert.deepEqual(JSON.parse(catalogJSON),catalogSource);
const core=script.match(/\/\/ GEOMETRY_START\n([\s\S]+?)\/\/ GEOMETRY_END/)[1];
// Exercise the actual runtime geometry function source, without substituting
// implementations, injecting state into browser, or simulating its Canvas.
const context=vm.createContext({});
const api=new vm.Script('const WORLD='+worldJSON+';const CATALOG='+catalogJSON+';'+core+'; GEO;').runInContext(context);
assert.deepEqual(JSON.parse(JSON.stringify(api.canonicalLand)),[source.continent.coastline,...source.islands.map(i=>i.polygon)]);
assert.equal(api.canonicalLand.length,11);
assert.equal(api.locations.length,20);
assert.equal(api.active.length,2+(catalogSource.zones.some(z=>z.id==='thanh_ha_tran'&&z.status==='active')?1:0));
assert.equal(api.playableZones.length,catalogSource.zones.filter(z=>z.kind!=="interior"&&z.floor==null&&z.status==="active").length);
assert(!api.locations.some(l=>l.id==="thanh_khe_tay_lo"),"parent-only local exterior never adds macro landmark");
for(const z of catalogSource.zones.filter(z=>z.kind==="interior"||z.interior||z.floor!=null)){
  assert(!api.locations.some(l=>l.id===z.id),"interior never becomes macro marker");
  assert(!api.active.some(l=>l.id===z.id),"interior never counted as macro playable zone");
}
const activeLocations=api.active.map(l=>[l.id,l.world_position]);
assert(activeLocations.some(([id,p])=>id==='thanh_khe_thon'&&String(p)==='6300,4100'));
assert(activeLocations.some(([id,p])=>id==='thanh_khe_ngoai_vuc'&&String(p)==='6360,4100'));
const townZone=catalogSource.zones.find(z=>z.id==='thanh_ha_tran'&&z.status==='active');
assert.equal(activeLocations.some(([id,p])=>id==='thanh_ha'&&String(p)==='6100,3940'),!!townZone);
const allCoords=[...source.continent.coastline,...source.islands.flatMap(i=>i.polygon),...source.mountain_ranges.flatMap(r=>r.points),...source.rivers.flatMap(r=>r.points),...source.locations.map(l=>l.world_position),fieldSource.macro_position];
let transforms=0;
for (const [width,height] of [[360,530],[390,700],[1024,768],[1800,900]]) {
  for (const zoom of [1,1.4,2.7,5,12]) {
    const scale=Math.min(width/12000,height/8000)*.98*zoom;
    for(const center of [[6000,4000],[6300,4100],[4000,1900]]) {
      const view={width,height,cx:center[0],cy:center[1],scale};
      for(const c of allCoords) {
        const projected=api.project(c,view),r=api.unproject(projected,view);
        assert(Math.abs(r[0]-c[0])<1e-8&&Math.abs(r[1]-c[1])<1e-8,'projection round trip');
        const mini=api.fromMini(api.toMini(c,180,120),180,120);
        assert(Math.abs(mini[0]-c[0])<1e-8&&Math.abs(mini[1]-c[1])<1e-8,'mini projection round trip');
        transforms++;
      }
    }
  }
}
for(const i of source.islands){const center=i.polygon.reduce((a,v)=>[a[0]+v[0]/i.polygon.length,a[1]+v[1]/i.polygon.length],[0,0]);assert(api.landContains(center),`island ${i.id} must render as land`)}
assert.equal(api.landContains([0,0]),false);
assert.equal(api.landContains([12000,8000]),false);
assert.equal(api.landContains([6300,4100]),true);
assert.equal(api.regionAt([6300,4100]).id,'trung_chau');
assert.equal(api.regionAt([6360,4100]).id,'trung_chau');
for(const route of source.proposed_trade_routes)for(const id of route)assert(source.locations.some(l=>l.id===id),'trade route IDs are canonical');
assert.equal(source.mountain_ranges.length,4);
assert.equal(source.rivers.length,4);
assert(!script.includes('fromLogical')&&!script.includes('toLogical'),'no reconstructed affine art displacement');
console.log('PASS: exact canonical map, 11 land polygons, 4 mountain paths, 4 rivers, 19 original locations + verified playable field; '+transforms+' coordinate/minimap round trips.');
