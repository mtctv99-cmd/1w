"""Real source-art, placement and geometry invariant checks for visual-only pass.
Door centers below were manually measured from the rendered/generated native
sprites, not inferred from portal coordinates. See docs/ASSET_PLACEMENT_AUDIT.md.
"""
from pathlib import Path
from PIL import Image
import hashlib,json,math,sys
R=Path(__file__).resolve().parents[1]
A=R/'web/assets'
SP=R/'art/source/placement-audit'
M=json.loads((SP/'manifest.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for e in M['entries']:
 p=A/e['file'];s=SP/e['source'];actual=Image.open(p)
 assert actual.size==(e['width'],e['height']) and actual.mode=='RGBA'
 assert sha(p)==e['sha256'] and sha(s)==e['source_sha256']
 raw=Image.open(s).convert('RGBA').crop(tuple(e['sourceCrop']))
 alpha=raw.getchannel('A').point(lambda a:0 if a<96 else 255)
 raw.putalpha(alpha)
 expected=raw.crop(alpha.getbbox()).resize(actual.size,Image.Resampling.NEAREST)
 assert expected.tobytes()==actual.tobytes(),e['file']
 assert actual.getchannel('A').getextrema()==(0,255),e['file']
d=json.loads((R/'content/town.json').read_text())
doors={p['id']:p for p in d['pois'] if p['kind']=='door'}
assert len(doors)==10
# The original placement-audit art above remains provenance-verified. 0.19
# deliberately selects a different native facade by art_key; verify that actual
# draw transform and measured opaque doorway, never the unrelated legacy art.
manifest=json.loads((A/'village-proportional-architecture-manifest.json').read_text())
src=R/'art/source/village-proportional'
for name,digest in manifest['sources'].items():assert sha(src/name)==digest
assets={e['art_key']:e for e in manifest['entries']}
assert len(assets)==6
for e in assets.values():
 a=Image.open(R/e['file']); source=src/e['source']
 assert a.mode=='RGBA' and list(a.size)==e['native']
 assert sha(R/e['file'])==e['sha256'] and sha(source)==e['source_sha256']
 expected=Image.open(source).convert('RGBA').crop(e['crop']).resize(a.size,Image.Resampling.NEAREST)
 assert a.tobytes()==expected.tobytes(),e['art_key']
 l,t,r,bot=e['door'];door=a.crop((l,t,r,bot))
 assert door.getchannel('A').getextrema()[0]>=170 and max(max(px[:3]) for px in door.get_flattened_data())<120
 assert a.getchannel('A').getextrema()[0]==0
seen=set()
for b in d['buildings']:
 e=assets[b['art_key']];assert b['id'] in e['building_ids'];seen.add(b['id'])
 a=Image.open(R/e['file']);l,t,r,bot=e['door']
 assert [b['w'],b['h']]==e['footprint'] and a.width==b['w']+4
 p=doors[b['id']+'_entrance']
 # Client draw uses native width w+4 and actual bottom y+h+2.
 visual_x=b['x']-2+(l+r)/2
 portal_dx=abs(visual_x-p['x'])
 portal_dy=p['y']-(b['y']+b['h']+2)
 minw,minh=(20,30) if b['kind']=='home' else (24,32)
 assert r-l>=minw and bot-t>=minh
 assert portal_dx<=4 and 0<=portal_dy<=20,(b['id'],portal_dx,portal_dy)
 assert b['y']+b['h']-a.height+2>=0
 ground=json.loads((R/'content'/f"{p['target_world']}.json").read_text())
 assert ground['interior']['floor_bounds'][2:]==e['floor']
 assert b['w']>=e['floor'][0]+16 and b['h']>=e['floor'][1]+16
 assert p['target_spawn']==ground['spawn']
 print(f'{b["id"]}: actual {e["art_key"]} doorway {r-l}×{bot-t}, x {visual_x:.1f}, portal x {p["x"]}, lateral error {portal_dx:.1f}px, clear approach {portal_dy}px')
assert seen=={bid for e in assets.values() for bid in e['building_ids']}==set(b['id'] for b in d['buildings'])
# Existing geographic anchors, water and both outdoor gates are immutable.
old=json.loads((R/'world/layout_sources/town-v08-source.json').read_text())
for key in ('id','width','height','macro_position','river','spawn','tile_size'):
 assert d[key]==old[key],key
for p in old['pois']:
 if p['kind'] in ('gate','herb','ore'):assert p==next(q for q in d['pois'] if q['id']==p['id']),p['id']
if len(sys.argv)>1:
 B=Path(sys.argv[1])
 for p in (R/'content').glob('*.json'):
  assert p.read_bytes()==(B/'content'/p.name).read_bytes(),p.name
 assert sha(R/'web/chunks/index.json')==sha(B/'web/chunks/index.json')
 for p in (R/'web/chunks').rglob('*.json'):
  assert sha(p)==sha(B/p.relative_to(R)),p
 assert sha(R/'world/atlas/world-layout.json')==sha(B/'world/atlas/world-layout.json')
 print('All actual content, chunk geometry and atlas macro layout bit-identical to original release.')
entries=json.load(open(R/'web/ground/index.json'))['entries']
index=json.load(open(R/'web/chunks/index.json'))
assert len([e for e in entries if e['zone_id'] in ('thanh_khe_thon','thanh_khe_ngoai_vuc')])==10
assert len(entries)==sum(len(z['chunks']) for z in index['zones'] if z.get('space_id') and not z.get('interior')), 'all actual exterior raster derivatives'
print('PASS new measured facade door anchor tolerances, both original/new source crop pixel identities and alpha, fixed town bridge/gates/resources and ten original raster entries, plus exact current exterior raster coverage.')
