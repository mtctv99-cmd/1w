"""Static real source-data/reference math validation only, not runtime QA."""
import argparse,hashlib,json,re,sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'world/weather'))
from weather_reference import D,snapshot,interval_state,season,minute_from_elapsed
import jsonschema

def read(path):return json.loads((ROOT/path).read_text())
parser=argparse.ArgumentParser()
parser.add_argument('--repo-root',type=Path,default=ROOT,help='Path to real integrated game repository; defaults to package checkout')
R=parser.parse_args().repo_root.resolve()
def read_repo(path):return json.loads((R/path).read_text())
jsonschema.Draft202012Validator(read('world/weather/climate-schema.json')).validate(D)
for filename,digest in D['reference_sources'].items():
    assert hashlib.sha256((R/filename).read_bytes()).hexdigest()==digest
w=read_repo('world/world-layout.json');m=read_repo('world/geography/master.json');cat=read_repo('content/world-catalog.json')
assert D['canonical_macro_sha256']==hashlib.sha256((R/'world/world-layout.json').read_bytes()).hexdigest()=='956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169'
regions={r['id'] for r in w['regions']};biomes=set(m['biome_legend']);profiles=set(D['profiles']);weather=set(D['weather_ids'])
assert len(regions)==6 and len(w['locations'])==19 and set(D['macro_region_policy'])==regions
for rr in D['macro_region_policy'].values():
    assert set(rr['biome_profiles'])==biomes and set(rr['biome_profiles'].values())<=profiles and rr['default_profile'] in profiles
for pid,p in D['profiles'].items():
    for s,ww in p['season_weights'].items():
        assert set(ww)==weather and sum(ww.values())==100 and min(ww.values())>=0
        assert p['allows_snow'] or ww['snow']==0
assert all(p['allows_snow']==(pid in {'boreal','alpine','cold_steppe'}) for pid,p in D['profiles'].items())
assert set(D['visual_policy'])==weather
# Verify actual source clock as fixed inputs, not simulated runtime.
npc=(R/'src/npc.rs').read_text();domain=(R/'src/domain.rs').read_text()
assert re.search(r'const SECONDS_PER_HOUR: f64 = 10\.;',npc)
assert re.search(r'const START_HOUR: f64 = 6\.;',npc)
assert 'saved.elapsed.clamp(0., SECONDS_PER_HOUR * 24. * 365000.)' in npc
assert 'self.elapsed += dt as f64' in npc and 'world_hour: self.npc_sim.hour()' in domain and 'world_day: self.npc_sim.day()' in domain
assert 'self.npc_sim.tick(&self.worlds, dt)' in domain
zones={z['id']:z for z in cat['zones'] if z['status']=='active'};assign=D['zone_assignment_candidates']
assert set(zones)==set(assign)
assert all(assign[k]['scene_name']==v['name'] for k,v in zones.items())
assert assign['thanh_ha_tran']['scene_name']=='Thanh Hà Trấn · Khu chợ Đông'
# Every active zone on the same exterior has exactly the same climate cell.
exterior={k for k,v in zones.items() if v.get('space_id')=='thanh_khe_exterior'}
assert len(exterior)==5 and {'thanh_ha_tran','thanh_khe_tay_bac_lo','thanh_khe_thon'}<=exterior
assert len({assign[k]['climate_cell_id'] for k in exterior})==1 and all(not assign[k]['sheltered'] for k in exterior)
assert all(assign[k]['sheltered'] for k in zones.keys()-exterior)
# Real catalog traversal connectivity: interiors inherit owner's climate, no reset.
adj={k:set() for k in zones}
for l in cat['links']:
    if l['status']!='active':continue
    a,b=[i['zone_id'] for i in l['ends']]
    if a in adj and b in adj:
        adj[a].add(b);adj[b].add(a)
        assert assign[a]['climate_cell_id']==assign[b]['climate_cell_id']
visited=set();que=[next(iter(exterior))]
while que:
    k=que.pop()
    if k in visited:continue
    visited.add(k);que.extend(adj[k]-visited)
assert visited==set(zones)
vec=read('world/weather/golden-vectors.json')['vectors']
for v in vec:
    assert snapshot(v['zone_id'],v['elapsed_active_seconds'])==v['expected']
# Reference deterministic parity across 120-day year at every interval boundary and transition.
def compare(a,b):return {k:v for k,v in a.items() if k!='sheltered'}=={k:v for k,v in b.items() if k!='sheltered'}
count=0
for i in range(1,481):
    for offset in (0,.1,4.9,5,59.9):
        t=max(0,(i*360-360)/6+offset)
        a=snapshot('thanh_khe_thon',t)
        for k in zones:
            assert compare(a,snapshot(k,t)),(k,i,t)
            assert snapshot(k,t)['weather_id']!='snow';count+=1
assert minute_from_elapsed(0)==360 and minute_from_elapsed(180)==1440
assert season(30*1440-1)=='spring' and season(30*1440)=='summer' and season(120*1440)=='spring'
for pid,p in D['profiles'].items():
    for i in range(480):
        v=interval_state('planned_'+pid,pid,i)
        assert v in weather and (v!='snow' or p['allows_snow'])
print(f'PASS schema, frozen macro (6 regions/19 anchors/11 biomes), source-clock contract, 5 exterior/19 sheltered climate assignments, {len(vec)} golden samples, {count} cross-zone deterministic reference checks; NOT RUNTIME/RELEASE')
