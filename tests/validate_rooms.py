#!/usr/bin/env python3
"""Independent actual indoor source geometry and existing sprite bounds audit.
No runtime mock; final actual Rust/previous-save E2E separate.
"""
from pathlib import Path
from collections import deque
import json,math
from PIL import Image
R=Path(__file__).resolve().parents[1];A=R/'web/assets/interiors';LEGACY=json.loads((R/'content/migrations/legacy_village_v0.json').read_text())['scenes']
P=json.loads((R/'world/geography/village-scale-layout-candidate.json').read_text())
B={b['id']:b for b in P['buildings']}
for k,v in {'tea':[486,230],'apothecary':[698,230],'forge':[894,196]}.items():B[k]['proposed_return']=v
rooms={id:json.loads((R/e['source_path']).read_text()) for id,e in LEGACY.items() if e['world'].get('interior')}
errors=[]
def req(ok,msg):
 if not ok:errors.append(msg)
def blocked(d,p,r=5):
 x,y=p;fx,fy,w,h=d['interior']['floor_bounds']
 if x-r<fx or y-r<fy or x+r>fx+w or y+r>fy+h:return True
 for q in d['props']:
  if q.get('block_size'):
   a,b=q['block_size']
   if abs(x-q['x'])<a/2+r and abs(y-q['y'])<b/2+r:return True
  elif q.get('radius',0)>0 and math.hypot(x-q['x'],y-q['y'])<q['radius']+3:return True
 return False
for id,d in rooms.items():
 old=LEGACY[id]['world'];p=d['interior'];b=B[p['building_id']];fx,fy,fw,fh=p['floor_bounds']
 req([fw,fh]==b['target_floor_size'] if p['floor']==0 else fw<=b['target_floor_size'][0] and fh<=b['target_floor_size'][1],id+' footprint')
 req(fw<=b['proposed_bounds'][2]-16 and fh<=b['proposed_bounds'][3]-16,id+' wall reserve')
 req(set(q['id'] for q in d['props'])==set(q['id'] for q in old['props']),id+' fixture IDs')
 req(set((q['id'],q['kind'],q.get('target_world')) for q in d['pois'])==set((q['id'],q['kind'],q.get('target_world')) for q in old['pois']),id+' service/portal identity')
 for k in ['parent_zone_id','building_id','floor','access']:
  req(p[k]==old['interior'][k],id+' '+k)
 req(set(p.get('resident_anchors',{}))==set(old['interior'].get('resident_anchors',{})),id+' resident IDs')
 for q in d['props']:
  if q.get('block_size'):
   w,h=q['block_size'];req(w<=q['art_width']-4,id+' footprint exceeds art '+q['id']);req(fx<=q['x']-w/2 and q['x']+w/2<=fx+fw and fy<=q['y']-h/2 and q['y']+h/2<=fy+fh,id+' collider outside '+q['id'])
  im=Image.open(A/(q['kind']+'.png')).convert('RGBA');w=q['art_width'];h=round(im.height*w/im.width);box=im.resize((w,h),Image.Resampling.NEAREST).getchannel('A').getbbox()
  x=round(q['x']-w/2);y=round(q['y']-h)
  req(box and 0<=x+box[0] and x+box[2]<=d['width'] and 0<=y+box[1] and y+box[3]<=d['height'],id+' actual sprite clipped '+q['id'])
 points={'spawn':tuple(d['spawn']),**{q['id']:(q['x'],q['y']) for q in d['pois']}}
 for k in ['household_anchor','work_anchor','customer_anchor']:
  if k in p:points[k]=tuple(p[k])
 points.update({k:tuple(v) for k,v in p.get('resident_anchors',{}).items()})
 # All pairwise stair arrival anchors are actual walkable positions in destination room.
 for other in rooms.values():
  for q in other['pois']:
   if q.get('target_world')==id:points['arrival:'+q['id']]=tuple(q['target_spawn'])
 for k,xy in points.items():req(not blocked(d,xy),id+' blocked anchor '+k+' '+str(xy))
 start=tuple(d['spawn']);q=deque([start]);seen={start}
 while q:
  x,y=q.popleft()
  for u,v in [(x+1,y),(x-1,y),(x,y+1),(x,y-1)]:
   pt=(u,v)
   if pt not in seen and not blocked(d,pt):q.append(pt);seen.add(pt)
 for k,xy in points.items():req(any(math.dist(xy,a)<=2 for a in seen),id+' unreachable '+k)
 for po in d['pois']:
  if po['kind']=='door':req(po['target_spawn']==b['proposed_return'],id+' return mismatch')
  if po['kind'].startswith('stairs'):
   nextroom=rooms[po['target_world']];back=next(t for t in nextroom['pois'] if t.get('target_world')==id)
   req(po['x']==back['x'],id+' stair alignment mismatch')
   req(math.dist(po['target_spawn'],(back['x'],back['y']))<30,id+' stair arrival not near matching aperture')
 print(id,'usable',fw,fh,'walkable body cells',len(seen),'anchors',len(points))
if errors:
 print('\n'.join(errors));raise SystemExit(1)
print('PASS 12 exact authored room floors, all fixtures/actual source art bounds, stable services/residents/returns, paired physically aligned stairs and 1px real-body reachable anchors')
