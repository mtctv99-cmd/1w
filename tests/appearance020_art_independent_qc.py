#!/usr/bin/env python3
"""Exact authored assets for all active body identities; no simulated actor data."""
import argparse,json,hashlib
from pathlib import Path
from PIL import Image
p=argparse.ArgumentParser();p.add_argument('--candidate',type=Path,required=True);p.add_argument('--previous',type=Path,required=True);p.add_argument('--provenance',type=Path,required=True);p.add_argument('--out',type=Path);a=p.parse_args()
r=a.candidate;old=a.previous;sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
cat=json.loads((r/'content/player_appearance.json').read_text());records=json.loads(a.provenance.read_text());seen={x['runtime_path'] for x in records['assets']}
ids={x['id']:x for x in cat};assert set(ids)=={'male_adult_van_du','female_adult_sage','male_elder_taoist','female_young_traveler'} and len(cat)==4
keys=['portrait','walk','strike','punch','kick','dodge','posture','horse','flying_sword']
expected={'walk':([32,40],[16,38],4),'posture':([32,40],[16,38],2),**{k:([64,64],[32,46],4) for k in ('strike','punch','kick','dodge')},**{k:([96,96],[48,76],4) for k in ('horse','flying_sword')}}
def dims(k,cols):
 if k=='portrait':return(96,112)
 wh,_,n=expected[k]
 return (wh[0]*(cols if k=='walk' else n),wh[1]*4)
legacy=ids['male_adult_van_du'];assert legacy['art']['walk_columns']==3
legacy_count=0
for k in keys:
 path='web/assets/'+legacy['art'][k];assert sha(r/path)==sha(old/path),path
 im=Image.open(r/path).convert('RGBA');assert im.size==dims(k,3),path
 if k!='portrait':
  (w,h),_,n=expected[k];n=3 if k=='walk' else n
  for row in range(4):
   for col in range(n):
    box=im.crop((col*w,row*h,(col+1)*w,(row+1)*h)).getchannel('A').getbbox();assert box
    legacy_count+=1
print('PASS unchanged released male identity:',legacy_count,'actual nonempty native cels and portrait unchanged exact SHA')
art=r/'art/source/player-customization';total=0
for name,pid,prefix in [('appearance-manifest.json','female_adult_sage','female-sage-'),('elder-appearance-manifest.json','male_elder_taoist','elder-'),('young-appearance-manifest.json','female_young_traveler','young-')]:
 m=json.loads((r/'web/assets/player-customization'/name).read_text());p=ids[pid]
 assert m['preset']['id']==pid and m['preset']['stats_effect']=='none' and m['preset']['body_id']==p['body_id'] and m['preset']['apparent_age']==p['age_style'] and m['preset']['sex']==p['sex']
 assert m['preset']['hair_id']==p['hair_id'] and m['preset']['outfit_id']==p['outfit_id']
 assert all(sha(art/f)==h for f,h in m['sources'].items())
 by={entry['id'].removeprefix(prefix).replace('-','_'):entry for entry in m['assets']};assert set(by)==set(keys)-{'portrait'}
 count=0
 for k,e in by.items():
  path='web/assets/'+p['art'][k];assert path==e['file']
  (w,h),anchor,cols=expected[k];assert (e['cell'],e['anchor'],e['columns'],e['rows'])==([w,h],anchor,cols,['down','left','right','up'])
  atlas=Image.open(r/path).convert('RGBA');assert atlas.size==dims(k,4) and sha(r/path)==e['sha256']
  rebuilt=Image.new('RGBA',atlas.size);used=set();sources=set()
  for f in e['frames']:
   row,col=f['row'],f['column'];assert (row,col) not in used and 0<=row<4 and 0<=col<cols;used.add((row,col))
   assert f['facing']==e['rows'][row];sources.add(f['source'])
   im=Image.open(art/f['source']).convert('RGBA');x0,y0,x1,y1=f['source_crop'];assert 0<=x0<x1<=im.width and 0<=y0<y1<=im.height
   raw=im.crop((x0,y0,x1,y1));dw,dh=f['scaled_size'];ox,oy=f['offset']
   assert (dw,dh)==(round(raw.width*f['scale']),round(raw.height*f['scale'])) and 0<=ox<=w-dw and 0<=oy<=h-dh
   sprite=raw.resize((dw,dh),Image.Resampling.NEAREST);rebuilt.paste(sprite,(col*w+ox,row*h+oy))
   bbox=sprite.getchannel('A').point(lambda v:255 if v>64 else 0).getbbox();assert bbox
   bottom=oy+bbox[3]
   if k=='flying_sword':
    # Check the actual authored rider feet anchor, not the former female-only
    # blade thickness range: elder side blade is one pixel thinner (bottom63).
    feet=f['source_feet'];px=(feet[0]-x0)*f['scale']+ox;py=(feet[1]-y0)*f['scale']+oy
    assert e['platform_anchor']==[48,60] and e['art_altitude_px']==16 and abs(px-48)<=1.5 and abs(py-60)<=1.5 and 62<=bottom<=69,(pid,row,col,px,py,bottom)
   else:assert abs(bottom-anchor[1])<=1,(pid,k,row,col,bottom)
  assert len(used)==4*cols and rebuilt.tobytes()==atlas.tobytes()
  for row in range(4):
   assert len({atlas.crop((c*w,row*h,(c+1)*w,(row+1)*h)).tobytes() for c in range(cols)})==cols,(pid,k,row)
  src=sorted(sources)[0];assert path not in seen;seen.add(path)
  records['assets'].append({'runtime_path':path,'runtime_sha256':e['sha256'],'source_path':'art/source/player-customization/'+src,'source_sha256':m['sources'][src],'additional_sources':{'art/source/player-customization/'+s:m['sources'][s] for s in sorted(sources)},'review_scope':'independent exact per-frame raw crop/nearest reconstruction, facing rows, pivot, distinct cels incl posture/horse/flying sword and visible identity','placement_visual_status':'pending_actual_browser_review'})
  count+=len(used)
 e=m['portrait'];path='web/assets/'+p['art']['portrait'];assert path==e['file'];im=Image.open(r/path).convert('RGBA');rebuilt=Image.new('RGBA',(96,112));raw=Image.open(art/e['source']).convert('RGBA').crop(e['source_crop']);rebuilt.paste(raw.resize(tuple(e['scaled_size']),Image.Resampling.NEAREST),tuple(e['offset']))
 assert im.size==(96,112) and sha(r/path)==e['sha256'] and im.tobytes()==rebuilt.tobytes()
 records['assets'].append({'runtime_path':path,'runtime_sha256':e['sha256'],'source_path':'art/source/player-customization/'+e['source'],'source_sha256':m['sources'][e['source']],'review_scope':'actual generated portrait raw crop/nearest exact pixels and independently inspected corresponding native character identity','placement_visual_status':'pending_actual_browser_review'})
 assert count==120;total+=count
 print('PASS',pid,count,'actual distinct cels, portrait and',len(m['sources']),'source hashes')
m=json.loads((r/'web/assets/blink-ripple-manifest.json').read_text());src=r/m['source'];out=r/m['file'];assert sha(src)==m['source_sha256'] and sha(out)==m['sha256'];im=Image.open(src).convert('RGBA');atlas=Image.open(out).convert('RGBA');assert atlas.size==(256,64) and m['pivot']==[32,32]
poses=[]
for f in m['frames']:
 c=im.crop(f['crop']);c.putalpha(c.getchannel('A').point(lambda a:a if a>=64 else 0));x=f['frame']*64;actual=atlas.crop((x,0,x+64,64));assert c.resize((64,64),Image.Resampling.NEAREST).tobytes()==actual.tobytes();assert list(actual.getchannel('A').getbbox())==f['alpha_bbox'];poses.append(actual.tobytes())
assert len(set(poses))==4
records['assets'].append({'runtime_path':m['file'],'runtime_sha256':m['sha256'],'source_path':m['source'],'source_sha256':m['source_sha256'],'review_scope':'independent exact four original source alpha-cleaned crop/nearest ripple cels fixed pivot','placement_visual_status':'pending_actual_browser_review'})
records['result']='INDEPENDENT_ACTIVE_APPEARANCE_ART_SOURCE_PASS_BROWSER_PENDING'
if a.out:a.out.write_text(json.dumps(records,indent=2)+'\n')
print('PASS',legacy_count+total,'all four identity action/walk/posture/rider frames, four portraits, four exact ripple cels and',len(records['assets']),'cumulative provenance records. Managed browser still required.')
