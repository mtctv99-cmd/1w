"""Reauthor approved village lot plan, preserving identities and exact exterior seams.
Only writes isolated content from pinned prior authoring source; no world scaling."""
from pathlib import Path
import json,math,copy,hashlib,argparse
ROOT=Path(__file__).resolve().parent.parent
def read(p):return json.loads((ROOT/p).read_text())
BASE=read('world/layout_sources/town-v08-source.json')
NPC=read('world/layout_sources/npcs-v08-source.json')
PLAN=read('world/geography/village-scale-layout-candidate.json')
WIDTH,HEIGHT=BASE['width'],BASE['height'];R=5
def segdist(x,y,a,b):
 dx=b[0]-a[0];dy=b[1]-a[1];s=dx*dx+dy*dy;t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/s)) if s else 0
 return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)
def bbox(v):x,y,w,h=v;return x,y,x+w,y+h
def boxhit(a,b):return a[0]<b[2] and a[2]>b[0] and a[1]<b[3] and a[3]>b[1]
def strip_box_overlap(a,b,half,x,y,ex,ey):
 dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
 if not length:return False
 ux,uy=dx/length,dy/length;vx,vy=-uy,ux
 cx=(a[0]+b[0])/2;cy=(a[1]+b[1])/2
 for tx,ty in ((1,0),(0,1),(ux,uy),(vx,vy)):
  center=abs((x-cx)*tx+(y-cy)*ty)
  radius=length/2*abs(ux*tx+uy*ty)+half*abs(vx*tx+vy*ty)+ex*abs(tx)+ey*abs(ty)
  if center>=radius:return False
 return True
def rect(x,y,w,h,k):return {'x':round(x,2),'y':round(y,2),'w':round(w,2),'h':round(h,2),'kind':k}
def build():
 t=copy.deepcopy(BASE);npcs=copy.deepcopy(NPC);p={b['id']:b for b in PLAN['buildings']}
 # Keep semantic kinds until the approved generated facade art_key manifest
 # arrives; renderer should use independent art_key, not alter world role.
 for b in t['buildings']:
  b.update(zip(('x','y','w','h'),p[b['id']]['proposed_bounds']))
  b['art_key']='village-'+(('home-family-proportional' if b['id'] in ('home_b','home_e') else 'home-modest-proportional') if b['kind']=='home' else b['kind']+'-proportional')
 poi={q['id']:q for q in t['pois']}
 for bid,b in p.items():
  q=poi[bid+'_entrance'];q['x'],q['y']=b['proposed_door'];q['target_spawn']=b['target_ground_spawn_candidate']
 for name,point in PLAN['poi_relocation'].items():poi[name]['x'],poi[name]['y']=point
 for n in npcs:
  if n['world_id']!=t['id']:continue
  for k,v in PLAN['npc_direct_anchor_remap'].get(n['id'],{}).items():n[k]={'point':v}
  for k,v in PLAN['npc_anchor_offset_remap'].get(n['id'],{}).items():n[k]=v
 old_roads={r['id']:r for r in t['design']['road_graph']}
 roads=[]
 for r in PLAN['road_graph']:
  roads.append({**r,'kind':old_roads.get(r['id'],{}).get('kind','dirt')})
 t['design']['road_graph']=roads
 t['design']['retired_road_remap']=PLAN['retired_road_remap']
 paths=[]
 for r in roads:
  w=r['width'];k=r['kind']
  for a,b in zip(r['points'],r['points'][1:]):
   n=math.ceil(math.dist(a,b)/8) if a[0]!=b[0] and a[1]!=b[1] else 1
   for i in range(n):
    f,g=i/n,(i+1)/n;ax,ay=a[0]+(b[0]-a[0])*f,a[1]+(b[1]-a[1])*f;bx,by=a[0]+(b[0]-a[0])*g,a[1]+(b[1]-a[1])*g
    x=max(0,min(ax,bx)-w/2);y=max(0,min(ay,by)-w/2)
    paths.append(rect(x,y,min(WIDTH,max(ax,bx)+w/2)-x,min(HEIGHT,max(ay,by)+w/2)-y,k))
 t['paths']=paths
 d=t['design'];d['layout_revision']='0.19-proportional-village-candidate';d['status']='authored_candidate_pending_independent_runtime_QA'
 lots={q['id']:q for q in d['lots']}
 for k,v in PLAN['lot_relocation'].items():lots[k]['bounds']=v
 lots['north_shared_yard']['bounds']=[216,136,144,36];lots['south_shared_yard']['bounds']=[208,526,176,34]
 lots['east_meadow'].update(bounds=[640,378,358,318],kind='residential_district')
 district={
 'north_homes':[206,10,176,244],'north_market':[390,8,418,252],'forge_quarter':[810,8,204,252],
 'west_farms':[200,374,260,310],'shrine_grove':[448,448,164,244],'training_yard':[724,303,154,78],
 'southeast_meadow':[640,378,358,318]
 }
 for q in d['districts']:
  if q['id'] in district:q['bounds']=district[q['id']]
  if q['id']=='southeast_meadow':q['name']='Xóm Đông'
 # Existing organic terrain patch IDs retained; reauthor meaningful patches
 # in new courtyards/residual groves rather than old roofs/current house lots.
 boxes={
 'north_wood_verge':[362,8,28,126],'north_wood_floor':[366,20,20,100],
 'east_hill_meadow':[612,378,38,156],'east_hill_grove':[616,392,30,130],
 'ore_upper_outcrop':[940,176,68,46],'ore_lower_outcrop':[964,596,44,84],
 'east_herb_grove':[920,336,64,64],'east_meadow':[636,378,384,318],
 'east_meadow_grove_n':[612,378,38,126],'east_meadow_grove_s':[612,542,38,142],
 'shrine_west_floor':[448,470,16,174],'shrine_east_floor':[612,470,32,204],
 'north_rear_court':[216,136,144,38],'north_front_court':[212,220,176,29],
 'tea_worn_stones':[396,198,208,58],'herb_worn_stones':[624,198,176,58],
 'forge_worn_yard':[820,199,176,48],'training_worn_ground':[736,310,136,68],
 'south_front_court':[208,526,176,34],'north_rear_steps':[664,656,128,32],
 'north_rear_steps_e':[862,526,124,32],
 }
 for q in d['ground_patches']:
  if q['id'] not in boxes:continue
  x,y,w,h=boxes[q['id']]
  # Small irregular corner cuts, still exact authored terrain mask.
  pts=[[x,y+h*.13],[x+w*.18,y],[x+w*.85,y+2],[x+w,y+h*.22],[x+w-2,y+h*.79],[x+w*.80,y+h],[x+w*.14,y+h-2],[x,y+h*.76]]
  q['surface_outline']=[[round(a,2),round(b,2)]for a,b in pts];q['bounds']=[x,y,w,h]
 # Functional anchor resolution uses same Rust rule.
 buildings={b['id']:b for b in t['buildings']}
 def resolve(a):
  if 'poi'in a:q=poi[a['poi']];x,y=q['x'],q['y']
  elif 'building'in a:b=buildings[a['building']];x,y=b['x']+b['w']/2,b['y']+b['h']
  else:x,y=a['point']
  ox,oy=a.get('offset',[0,0]);return x+ox,y+oy
 anchors=[tuple(t['spawn'])]+[(q['x'],q['y']) for q in t['pois']]+[tuple(b['proposed_return'])for b in p.values()]+[(m['x'],m['y'])for m in t['mobs']]
 anchors += [resolve(n[k])for n in npcs if n['world_id']==t['id'] for k in ('home','work','market','rest','food')]
 # Explicit domain-meaningful relocations of fences, supplies and rock clusters.
 desired={
 'farm_baskets':[402,469],'forge_logs':[842,208],'forge_stones':[984,230],
 'home_a_fence_l':[244,171],'home_a_fence_r':[332,171],
 'home_d_fence_l':[848,675],'home_d_fence_r':[944,681],
 'south_yard_fence_l':[240,530],'south_yard_fence_r':[356,530],'south_yard_fence_b':[704,521],
 'ridge_rock_0':[980,190],'ridge_rock_1':[1002,184],'ridge_rock_2':[988,214],
 'ridge_rock_3':[986,654],'ridge_rock_4':[986,674],'ridge_rock_5':[954,218],'ridge_rock_6':[982,600],
 'lantern_north_lane':[378,238],'lantern_south_lane':[438,554],
 }
 regions={
  'river':[(8,8,88,696),(182,8,42,690)],
  'north':[(366,4,28,220),(198,6,14,248),(8,8,88,244)],
  'ridge':[(938,170,70,62),(964,574,44,110),(8,8,88,250)],
  'east':[(610,376,42,310),(996,378,20,308),(654,302,342,76),(8,310,88,200)],
  'shrine':[(612,430,32,256),(448,418,20,268),(8,578,88,112)],
  'south':[(204,550,240,144),(8,578,88,112),(384,386,64,130)],
  'market':[(418,300,250,110),(374,210,40,170)],
 }
 # Keep exact prop IDs. Acceptance tests require actual collision clearance;
 # vegetation can move only to purposeful residual grove/lot/yard regions.
 def pref(pr):
  id=pr['id']
  if 'ridge_rock' in id or 'outcrop_rock' in id:return [(940,170,68,62)] if old[id][1]<400 else [(964,574,44,110)]
  if id=='market_stall_w':return [(438,307,56,30)]
  if id=='market_stall_e':return [(576,306,60,30)]
  if 'orchard' in id:return [(354,588,90,82)]
  if 'river' in id or 'bridge' in id:return regions['river']
  if 'ridge'in id or 'ore' in id:return regions['ridge']
  if 'east'in id or 'home_f'in id:return regions['east']
  if 'shrine'in id:return regions['shrine']
  if any(q in id for q in ('south','farm','orchard','home_e','home_b')):return regions['south']
  if 'market' in id or 'well'in id:return regions['market']
  return regions['north']
 allregions=sum(regions.values(),[])
 active=[]
 def collision_extent(pr):
  if pr.get('block_size'):
   w,h=pr['block_size'];return w/2+R,h/2+R
  r=pr.get('radius',0)
  return ((r+3,r+3) if r else (0,0))
 def clear(pr,x,y):
  ex,ey=collision_extent(pr);px=max(ex,4);py=max(ey,4)
  if not(px+3<=x<=WIDTH-px-3 and py+3<=y<=HEIGHT-py-3):return False
  rv=t['river']
  if x+px>rv['x'] and x-px<rv['x']+rv['width']:return False
  for b in t['buildings']:
   if boxhit((x-px-1,y-py-1,x+px+1,y+py+1),bbox([b['x'],b['y'],b['w'],b['h']])):return False
  # Engine body-expanded AABB against exact oriented usable road strips;
  # round obstacles use true center distance, not fence bounding circles.
  r=max(ex,ey)
  for road in roads:
   half=max(0,road['width']/2-R)
   if pr.get('block_size'):
    if any(strip_box_overlap(a,b,half,x,y,ex+1,ey+1) for a,b in zip(road['points'],road['points'][1:])):return False
   elif min(segdist(x,y,a,b) for a,b in zip(road['points'],road['points'][1:]))<half+r+1:return False
  for ax,ay in anchors:
   if pr.get('block_size'):
    if abs(x-ax)<ex+3 and abs(y-ay)<ey+3:return False
   elif math.hypot(x-ax,y-ay)<max(7,r+4):return False
  if pr['kind'] in ('tree','pine','bamboo','cherry','rock','forest-rock-cluster'):
   # Trees/rocks don't occupy authored crop or market lots except orchard,
   # ridge rocks and the old orchard tree cluster.
   for lot in lots.values():
    lx,ly,lw,lh=lot['bounds']
    if lx<=x<=lx+lw and ly<=y<=ly+lh and lot['kind'] in ('crop','herb_garden','reserved_shop','market_food') and not ('orchard'in pr['id']):return False
  for q in active:
   qx,qy=collision_extent(q)
   if (ex or ey) and (qx or qy):
    if abs(x-q['x'])<max(5,(ex+qx)*.72) and abs(y-q['y'])<max(5,(ey+qy)*.72):return False
   elif math.hypot(x-q['x'],y-q['y'])<5:return False
  return True
 old={p['id']:(p['x'],p['y']) for p in t['props']}
 # First reserve functional fixtures and non-blocking riverbank landmarks;
 # then fill foliage clusters (deco last) to avoid crowding routes.
 priority=lambda p:0 if p['kind'] in ('well','village-stall','village-fence-h','village-baskets','village-logs','village-stones','lantern') else (1 if 'ridge_rock' in p['id'] or 'outcrop_rock' in p['id'] or 'orchard' in p['id'] else (2 if p.get('radius',0)>0 else 3))
 for pr in sorted(t['props'],key=lambda q:(priority(q),q['id'])):
  x,y=desired.get(pr['id'],old[pr['id']])
  if not clear(pr,x,y):
   choices=[]
   locked=any(k in pr['id'] for k in ('ridge_rock','outcrop_rock','market_stall','orchard'))
   passes=(pref(pr),) if locked else (pref(pr),allregions,[(8,8,1008,688)])
   for group,rs in enumerate(passes):
    candidates=set()
    for xx,yy,w,h in rs:
     for a in range(xx,xx+w+1,8):
      for b in range(yy,yy+h+1,8):candidates.add((a,b))
    for a,b in sorted(candidates,key=lambda q:(math.dist(q,(x,y)),q)):
     if clear(pr,a,b):choices=[a,b];break
    if choices:break
   if not choices:raise ValueError('No clear authored prop location: '+pr['id'])
   x,y=choices
  pr['x'],pr['y']=x,y;active.append(pr)
 assert {q['id'] for q in t['props']}==set(old)
 return t,npcs
if __name__=='__main__':
 parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');a=parser.parse_args()
 for file,doc in zip(('town.json','npcs.json'),build()):
  out=ROOT/'content'/file;s=json.dumps(doc,ensure_ascii=False,indent=2)+'\n'
  if a.check:assert out.read_text()==s
  else:out.write_text(s)
 print('actual proportional candidate authored from fixed source; independent runtime QA pending')
