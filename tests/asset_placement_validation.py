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
assets={'tea':('tea',58),'apothecary':('herb',53),'forge':('forge',52),'sect_shrine':('shrine',51),
 'home_a':('home_a',58),'home_b':('home_b',61),'home_c':('home_a',58),'home_d':('home_b',61),'home_e':('home_b',61),'home_f':('home_a',58)}
for b in d['buildings']:
 assert b['id'] in assets
 n,door_x=assets[b['id']]
 a=Image.open(A/f'building-{n}.png')
 p=doors[b['id']+'_entrance']
 # Exact client draw: x-2 + sprite-relative coordinate scaled by drawn width.
 visual_x=b['x']-2+door_x*(b['w']+4)/a.width
 portal_dx=abs(visual_x-p['x'])
 portal_dy=p['y']-(b['y']+b['h']+2)
 assert portal_dx<=13 and 0<=portal_dy<=20,(b['id'],portal_dx,portal_dy)
 print(f'{b["id"]}: visible doorway x {visual_x:.1f}, portal x {p["x"]}, lateral error {portal_dx:.1f}px, clear approach below threshold {portal_dy}px')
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
print('PASS measured visual door anchor tolerances, source crop pixel identity + alpha, old door geometry and ten original raster entries, plus exact current exterior raster coverage.')
