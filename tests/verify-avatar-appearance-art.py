#!/usr/bin/env python3
"""Verify exact authored pixel crops, native anchors and manifest coverage. No gameplay claims."""
import hashlib,json
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
ART=ROOT/'art/source/player-customization'
m=json.loads((ROOT/'web/assets/player-customization/appearance-manifest.json').read_text())
sha=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
assert all(sha(ART/n)==h for n,h in m['sources'].items())
assert m['status'].startswith('asset_coverage_candidate')
rows=['down','left','right','up']
expected={'walk':([32,40],[16,38],4),'posture':([32,40],[16,38],2),
 **{k:([64,64],[32,46],4) for k in ('strike','punch','kick','dodge')},
 **{k:([96,96],[48,76],4) for k in ('horse','flying-sword')}}
assert set(a['id'].removeprefix('female-sage-') for a in m['assets'])==set(expected)
total=0
for a in m['assets']:
 k=a['id'].removeprefix('female-sage-');cell,anchor,cols=expected[k];w,h=cell
 assert (a['cell'],a['anchor'],a['columns'],a['rows'])==(cell,anchor,cols,rows)
 p=ROOT/a['file'];assert sha(p)==a['sha256']
 actual=Image.open(p).convert('RGBA');assert actual.size==(cols*w,4*h)
 reconstructed=Image.new('RGBA',actual.size);keys=set()
 for f in a['frames']:
  r,c=f['row'],f['column']; assert (r,c) not in keys and 0<=r<4 and 0<=c<cols and f['facing']==rows[r]
  keys.add((r,c));im=Image.open(ART/f['source']).convert('RGBA')
  crop=f['source_crop'];assert 0<=crop[0]<crop[2]<=im.width and 0<=crop[1]<crop[3]<=im.height
  raw=im.crop(crop);dw,dh=f['scaled_size'];ox,oy=f['offset']
  assert 0<=ox and 0<=oy and ox+dw<=w and oy+dh<=h
  assert (dw,dh)==(round(raw.width*f['scale']),round(raw.height*f['scale']))
  sprite=raw.resize((dw,dh),Image.Resampling.NEAREST)
  reconstructed.paste(sprite,(c*w+ox,r*h+oy))
  alpha=sprite.getchannel('A').point(lambda x:255 if x>64 else 0)
  box=alpha.getbbox();assert box
  bottom=box[3]+oy
  if k=='flying-sword':
   assert a['platform_anchor']==[48,60] and a['art_altitude_px']==16 and 64<=bottom<=69
   assert f['source']==('female-sage-flying-fb-source.png' if r in (0,3) else 'female-sage-flying-source.png')
  else:
   assert abs(bottom-anchor[1])<=1,(k,r,c,bottom)
 assert len(keys)==cols*4 and reconstructed.tobytes()==actual.tobytes()
 for r in range(4):
  poses=[actual.crop((c*w,r*h,(c+1)*w,(r+1)*h)).tobytes() for c in range(cols)]
  assert len(set(poses))==cols,(k,r,'duplicate poses')
 total+=len(keys)
 print(k,actual.size,len(keys),'source-exact distinct poses')
assert total==120
p=m['portrait'];actual=Image.open(ROOT/p['file']).convert('RGBA')
assert actual.size==(96,112) and sha(ROOT/p['file'])==p['sha256']
raw=Image.open(ART/p['source']).convert('RGBA').crop(p['source_crop'])
reconstructed=Image.new('RGBA',actual.size);reconstructed.paste(raw.resize(tuple(p['scaled_size']),Image.Resampling.NEAREST),tuple(p['offset']))
assert reconstructed.tobytes()==actual.tobytes()
assert m['preset']['stats_effect']=='none' and m['legacy_default']['preserve_existing_assets']
print('PASS: 120 genuine source-exact cels, 1 identity portrait, 8 source hashes. Asset coverage only; no runtime activation.')
