#!/usr/bin/env python3
"""Actual authored field geometry verification; independent collision-equivalent reachability.
Native/WASM tests remain separate, no mocked engine or claims of physical-device QA.
"""
import json,math
from collections import deque,Counter
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]

def read(p):return json.loads((ROOT/p).read_text())
def need(v,msg):
    if not v:raise ValueError(msg)
def inside(p,b):return b[0]<=p[0]<b[0]+b[2] and b[1]<=p[1]<b[1]+b[3]
def d(a,b):return math.hypot(a[0]-b[0],a[1]-b[1])
def rect_dist(x,y,r):return math.hypot(max(r['x']-x,0,x-r['x']-r['w']),max(r['y']-y,0,y-r['y']-r['h']))

def blocked(w,x,y):
    if x<5 or y<5 or x>w['width']-5 or y>w['height']-5:return True
    river=w['river']
    if x+5>river['x'] and x-5<river['x']+river['width'] and not any(y-5>a and y+5<b for a,b in river['bridges']):return True
    if any(x+5>b['x']+5 and x-5<b['x']+b['w']-5 and y+5>b['y']+20 and y-5<b['y']+b['h']+2 for b in w['buildings']):return True
    if any(d([x,y],[t[0],t[1]+9])<9 for t in w['trees']):return True
    for p in w['props']:
        if p.get('block_size'):
            if abs(x-p['x'])<p['block_size'][0]/2+5 and abs(y-p['y'])<p['block_size'][1]/2+5:return True
        elif p['radius']>0 and d([x,y],[p['x'],p['y']])<p['radius']+3:return True
    return False

def validate():
 w=read('content/field.json');lock=read('world/field_layout_lock.json');cat=read('content/world-catalog.json');g=read('world/world-layout.json')
 for k in lock:
    if k=='mobs':
        # Loot metadata is additive; preserve authored geometry/stat/identity fields.
        need([{a:b for a,b in m.items() if a!='loot'} for m in w[k]]==lock[k],'existing field mob identity/geometry moved')
        for m in w[k]:
            p=m.get('loot',{})
            need(p.get('species_id')=='boar' and p.get('classification')=='beast' and p.get('cultivation_rank')==0,'actual ordinary boar profile')
    elif k!='props':
        need(w[k]==lock[k],'existing field identity/geometry moved: '+k)
 for p in lock['props']:need(p in w['props'],'legacy prop removed or moved '+p['id'])
 need(w['macro_position']==[6360,4100] and w['spawn']==[72,416],'field macro/spawn drift')
 z=next(z for z in cat['zones'] if z['id']==w['id']);edge=next(l for l in cat['links'] if l['id']=='thanh_khe_east')
 need(z['exterior_origin_px']==[1024,-135] and edge['global_seam_x']==1024 and edge['corridor_y']==[266,296] and edge['travel_mode']=='walk_seam','actual seamless east link drift')
 need(w['id'] not in [p['id'] for p in g['locations']],'new macro marker incorrectly added')
 landscape=w['landscape'];need(landscape['river']=={'flow':'south','macro_basin_ref':None,'grade_status':'unknown'},'invented basin/height')
 hs={h['id']:h for h in landscape['habitats']};need(len(hs)==16,'habitat IDs/count')
 area=0
 for id,h in hs.items():
    x,y,ww,hh=h['bounds'];need(0<=x<x+ww<=w['width'] and 0<=y<y+hh<=w['height'],'habitat outside field '+id);area+=ww*hh
    for a in h.get('surface_outline',[]):need(x<=a[0]<=x+ww and y<=a[1]<=y+hh,'outline out of bounds '+id)
    for j,h2 in hs.items():
        if id>=j:continue
        a,b,c,e=h2['bounds'];need(min(x+ww,a+c)<=max(x,a) or min(y+hh,b+e)<=max(y,b),'habitat overlap '+id+'/'+j)
 need(area==w['width']*w['height'],'unassigned habitat land')
 need(not w['trees'],'generic random tree list retained')
 ids=Counter(p['id'] for p in w['props']);need(all(n==1 for n in ids.values()),'duplicate prop ID')
 vegetation={'tree','pine','bamboo','cherry'};deco={'meadow-clump','meadow-flower-patch','forest-mushrooms','forest-root-edge','forest-rock-cluster'}
 for p in w['props']:
    if not p['id'].startswith('field_biome_'):continue
    point=[p['x'],p['y']];owners=[h for h in hs.values() if inside(point,h['bounds'])];need(len(owners)==1,'plant outside unique habitat')
    h=owners[0];need(p['id'].startswith('field_biome_'+h['id']+'_'),'prop habitat stable ID mismatch')
    need(h['kind']!='river_channel' and not any(rect_dist(*point,r)<(13 if p['radius'] else 8) for r in w['paths']),'authored plant/deco blocks route')
    if p['kind'] in deco:need(p['radius']==0 and p.get('block_size') is None and p['id'] not in {q['id'] for q in w['pois']},'decorative prop fake resource/collider')
    else:need(p['kind'] in vegetation and p['radius']>0,'invalid tree species')
    if p.get('art_width'):need((ROOT/'web/assets'/('prop-'+p['kind']+'.png')).is_file(),'missing actual sized asset '+p['kind'])
 resources={p['id']:p for p in w['pois'] if p['kind'] in ('herb','ore')};mobs={m['id']:m for m in w['mobs']}
 need({a['poi_id'] for a in landscape['resource_habitats']}==set(resources) and len(landscape['resource_habitats'])==len(resources),'resource ownership mismatch')
 for a in landscape['resource_habitats']:
    p=resources[a['poi_id']];h=hs[a['habitat_id']];pt=[p['x'],p['y']]
    need(inside(pt,h['bounds']) and not blocked(w,*pt),'blocked resource/outside habitat '+p['id'])
    if p['kind']=='ore':need(h['kind']=='rocky_edge' and any(q['kind']=='rock' and inside([q['x'],q['y']],h['bounds']) and d(pt,[q['x'],q['y']])<48 for q in w['props']),'ore without actual rocky habitat '+p['id'])
    else:
        needs_tree=h['kind']=='forest'
        need(h['kind'] in ('forest','riverbank'),'herb habitat invalid '+p['id'])
        if needs_tree:need(any(q['kind'] in vegetation and inside([q['x'],q['y']],h['bounds']) and d(pt,[q['x'],q['y']])<56 for q in w['props']),'woodland herb lacks shade tree '+p['id'])
        else:need(pt[0]>=w['river']['x']+w['river']['width'],'riparian herb in water')
 need({a['mob_id'] for a in landscape['mob_habitats']}==set(mobs) and len(landscape['mob_habitats'])==len(mobs),'mob ownership mismatch')
 for a in landscape['mob_habitats']:
    m=mobs[a['mob_id']];h=hs[a['habitat_id']];need(inside([m['x'],m['y']],h['bounds']) and not blocked(w,m['x'],m['y']),'actual spawn invalid')
 # Actual path access from spawn on collision-equivalent grid, continuous
 # segment midpoint checks. The Rust runtime is validated separately.
 step=8;start=tuple(round(v/step)*step for v in w['spawn']);need(not blocked(w,*start),'spawn blocked')
 seen={start};queue=deque([start])
 while queue:
    x,y=queue.popleft()
    for dx,dy in ((step,0),(-step,0),(0,step),(0,-step)):
        q=(x+dx,y+dy)
        if q in seen or blocked(w,*q) or any(blocked(w,x+dx*t,y+dy*t) for t in (.25,.5,.75)):continue
        seen.add(q);queue.append(q)
 for p in list(w['pois'])+list(w['mobs']):
    need(any(d(q,[p['x'],p['y']])<=16 for q in seen),'authored point unreachable '+p['id'])
 for lo,hi in w['river']['bridges']:
    y=(lo+hi)/2
    need(all(not blocked(w,x,y) for x in range(w['river']['x']-8,w['river']['x']+w['river']['width']+9,2)),'bridge obstructed')
 need(all(not blocked(w,x,416) for x in range(5,81,2)),'field-side east seam approach blocked')
 # Real field NPC role targets referenced by current authored source remain close
 # to reachable space, without requiring original exact target if navigation adjusts.
 npcs=read('content/npcs.json');n=0
 ids={p['id']:p for p in w['pois']};bids={b['id']:b for b in w['buildings']}
 for npc in [a for a in npcs if a['world_id']==w['id']]:
    for key in ('home','work','market','rest'):
        target=npc.get(key) or {};p=ids.get(target.get('poi')) or bids.get(target.get('building'))
        if not p:continue
        ox,oy=target.get('offset',[0,0]);x=p['x']+p.get('w',0)/2+ox;y=p['y']+p.get('h',0)+oy
        need(any(d(q,[x,y])<=40 for q in seen),'NPC destination inaccessible '+npc['id']+':'+key);n+=1
 print(f'PASS actual field: {len(hs)} partition habitats, {len(w["props"])} typed props, {len(resources)} resources, {len(mobs)} mobs, {len(seen)} reachable 8px grid cells, {n} real NPC anchor neighborhoods, 2 bridge corridors and seamless entrance preserved')
if __name__=='__main__':validate()
