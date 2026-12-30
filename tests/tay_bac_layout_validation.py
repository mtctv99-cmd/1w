"""Independent-style, literal authored geometry preflight; native integration
must additionally execute actual Rust/WASM movement, actions and save tests."""
from __future__ import annotations
import argparse, hashlib, json, math
from collections import deque
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads(p.read_text(encoding='utf8'))
def hashfile(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def point_poly(p,outline):
    x,y=p; inside=False
    for a,b in zip(outline,outline[1:]+outline[:1]):
        ax,ay=a;bx,by=b
        cross=(x-ax)*(by-ay)-(y-ay)*(bx-ax)
        if abs(cross)<1e-8 and min(ax,bx)<=x<=max(ax,bx) and min(ay,by)<=y<=max(ay,by):return True
        if (ay>y)!=(by>y) and x<(bx-ax)*(y-ay)/(by-ay)+ax:inside=not inside
    return inside
def at(h,x,y):
    n=h["columns"];s=h["spacing_px"];u=max(0,min(n-1,x/s));v=max(0,min(h["rows"]-1,y/s))
    i=min(math.floor(u),n-2);j=min(math.floor(v),h["rows"]-2);u-=i;v-=j
    a,b,c,d=(h["heights_px"][j*n+i],h["heights_px"][j*n+i+1],h["heights_px"][(j+1)*n+i],h["heights_px"][(j+1)*n+i+1])
    return (a*(1-u)+b*u)*(1-v)+(c*(1-u)+d*u)*v,math.hypot(((b-a)*(1-v)+(d-c)*v)/s,((c-a)*(1-u)+(d-b)*u)/s)
def blocked(w,x,y,grade=.6,seam=False,with_reason=False):
    reasons=[]
    if min(x,y,w['width']-x,w['height']-y)<5 and not (seam and x>=w['width']-5 and 214<=y<=234):reasons.append('edge')
    if w.get('interior'):
        a,b,d,e=w['interior']['floor_bounds']
        if x-5<a or x+5>a+d or y-5<b or y+5>b+e:reasons.append('floor')
    if w.get('elevation') and any(at(w['elevation'],x+dx,y+dy)[1]>grade+.001 for dx,dy in [[0,0],[-5,0],[5,0],[0,-5],[0,5]]):reasons.append('slope')
    for b in w['buildings']:
        if b['x']<x<b['x']+b['w'] and b['y']+15<y<b['y']+b['h']+7:
            reasons.append(b['id'])
    for p in w['props']:
        if 'block_size' in p:
            a,b=p['block_size']
            if abs(p['x']-x)<a/2+5 and abs(p['y']-y)<b/2+5:reasons.append(p['id'])
        elif p['radius']>0 and math.hypot(p['x']-x,p['y']-y)<p['radius']+3:reasons.append(p['id'])
    return reasons if with_reason else bool(reasons)
def line(a,b,step=1):
    n=max(1,math.ceil(math.dist(a,b)/step));return [[a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n] for i in range(n+1)]
def road_samples(r):
    radius=int(r["width"]/2)
    for x,y in r["points"]:
        for dx in range(-radius,radius+1):
            for dy in range(-radius,radius+1):
                if dx*dx+dy*dy<=radius*radius:yield x+dx,y+dy
    for a,b in zip(r['points'],r['points'][1:]):
        d=math.dist(a,b); nx=-(b[1]-a[1])/d;ny=(b[0]-a[0])/d
        for x,y in line(a,b,1):
            for t in range(-int(r['width']/2),int(r['width']/2)+1,1):
                yield x+nx*t,y+ny*t

def conn(w,start,points,step=4):
    # 4px 8-neighbor reachability with actual 0.5px-style segment sampling;
    # tests don't assume center lines are the whole world.
    W,H=w['width'],w['height']
    def nearby(p):
        x,y=p; return min(((nx,ny) for nx in range(round(x/step)*step-2*step,round(x/step)*step+3*step,step)
                  for ny in range(round(y/step)*step-2*step,round(y/step)*step+3*step,step)
                  if not blocked(w,nx,ny) and all(not blocked(w,sx,sy) for sx,sy in line(p,(nx,ny),1))),key=lambda a:math.dist(a,p))
    start=nearby(start)
    targets={nearby(p):name for name,p in points}
    found=set();q=deque([start]);vis={start}
    while q and len(found)<len(targets):
        a=q.popleft()
        if a in targets:found.add(a)
        for dx,dy in [(step,0),(-step,0),(0,step),(0,-step)]:
            b=a[0]+dx,a[1]+dy
            if b in vis or blocked(w,*b):continue
            if blocked(w,(a[0]+b[0])/2,(a[1]+b[1])/2):continue
            vis.add(b);q.append(b)
    missing=[name for p,name in targets.items() if p not in found]
    return len(vis),missing

def main():
    ap=argparse.ArgumentParser();ap.add_argument('--geo',type=Path,required=True);ap.add_argument('--baseline',type=Path,required=True)
    a=ap.parse_args(); w=read(ROOT/'content/tay_bac_lo.json');room=read(ROOT/'content/thanh_khe_tay_bac_lo_guest_ground.json');old=read(a.baseline/'content/tay_lo.json')
    geo=read(a.geo/'tay_bac_lo-elevation-design.json');grid=read(a.geo/'tay_bac_lo-elevation.json')
    assert w['elevation']==grid
    assert [grid['heights_px'][i*grid['columns']+grid['columns']-1] for i in range(grid['rows'])]==[old['elevation']['heights_px'][i*old['elevation']['columns']] for i in range(old['elevation']['rows'])]
    assert w['river']['width']==0 and grid['water']==[]
    assert w['macro_position']==old['macro_position']==[6300,4100]
    assert w['landscape']['trail_graph']==[{'id':x['id'],'kind':x['kind'],'width':x['width_px'],'points':x['points']} for x in geo['roads']]
    ids=[];bad=[]
    for k in ['props','buildings','pois','mobs']:
        for v in w[k]:
            ids.append(v['id'])
            if k=='buildings':p=(v['x']+v['w']/2,v['y']+v['h']/2)
            else:p=(v['x'],v['y'])
            if k in ('pois','mobs'):
                reasons=blocked(w,*p,with_reason=True)
                if reasons:bad.append((v['id'],p,reasons))
    assert len(set(ids))==len(ids)
    if bad:print('BLOCKED anchors',bad)
    # Terrain keeps all service footprints at exact z=50. Room scales −16
    # to exterior. No fake interior or target outside active authored room.
    b=w['buildings'][0];fx,fy,fw,fh=room['interior']['floor_bounds']
    assert (fw,fh)==(b['w']-16,b['h']-16) and room['interior']['building_id']==b['id']
    for x in range(b['x'],b['x']+b['w']+1,4):
        for y in range(b['y'],b['y']+b['h']+1,4):
            assert abs(at(grid,x,y)[0]-50)<1e-5
    door=next(p for p in w['pois'] if p['kind']=='door');exit=next(p for p in room['pois'] if p['kind']=='door')
    assert door['x']==b['x']+b['w']/2 and door['y']==b['y']+b['h']+15
    assert door['target_world']==room['id'] and exit['target_world']==w['id']
    assert math.dist(exit['target_spawn'],[door['x'],door['y']])<=34
    assert door['target_spawn']==room['spawn']
    for p in room['pois']:
        assert not blocked(room,p['x'],p['y']),p
    for p in room['interior']['resident_anchors'].values():assert not blocked(room,*p)
    assert not blocked(w,*exit['target_spawn'])
    n=0;blocked_road=[]
    for r in w['landscape']['trail_graph']:
        for x,y in road_samples(r):
            # actual seam body overlap belongs to reciprocal old zone; actual
            # corridor is 30px and center body range is [214,234]. Full road
            # width is scenery at the exact boundary, not 30px of body centers.
            if x>1024 or x>1019 and not 214<=y<=234:continue
            n+=1
            why=blocked(w,x,y,grade=.35,seam=True,with_reason=True)
            if why:blocked_road.append((r['id'],round(x,1),round(y,1),why))
    print('road-width samples',n,'blocked',len(blocked_road),blocked_road[:12])
    hab={h['id']:h for h in w['landscape']['habitats']};pois={p['id']:p for p in w['pois']};mobs={m['id']:m for m in w['mobs']}
    for refs, ents, key in [(w['landscape']['resource_habitats'],pois,'poi_id'),(w['landscape']['mob_habitats'],mobs,'mob_id')]:
        for ref in refs:
            entity=ents[ref[key]];hh=hab[ref['habitat_id']];p=[entity['x'],entity['y']]
            if not point_poly(p,hh['surface_outline']):bad.append((entity['id'],'outside actual polygon',p))
            if entity.get('kind') in ('ore','herb'):
                allowed={'rock','forest-rock-cluster'} if entity['kind']=='ore' else {'forest-pine','forest-broadleaf','tree','pine','forest-pine-cluster','forest-tree-cluster'}
                distance=48 if entity['kind']=='ore' else 56
                if not any(d['kind'] in allowed and point_poly([d['x'],d['y']],hh['surface_outline']) and math.dist(p,[d['x'],d['y']])<distance for d in w['props']):
                    bad.append((entity['id'],'missing nearby matching habitat prop'))
    ns=read(ROOT/'content/npcs.json');hs=read(ROOT/'content/households.json')
    ns0=read(a.baseline/'content/npcs.json');hs0=read(a.baseline/'content/households.json')
    assert ns[:-1]==ns0 and hs[:-1]==hs0 and hs[-1]['initial_meals']==0
    guard=ns[-1];assert guard['world_id']==w['id'] and guard['home']['building']==b['id']
    anchor=[b['x']+b['w']/2+guard['home']['offset'][0],b['y']+b['h']+guard['home']['offset'][1]]
    goals=[(name,guard[name]['point']) for name in ('work','market','rest','food')]+[('home',anchor)]
    for name,p in goals:
        if blocked(w,*p):bad.append((name,'guard anchor blocked',p,blocked(w,*p,with_reason=True)))
    if bad or blocked_road:
        print('PRECHECK failures',bad);raise SystemExit(1)
    points=[(p['id'],[p['x'],p['y']]) for p in w['pois']]+[(m['id'],[m['x'],m['y']]) for m in w['mobs']]+goals+[('terminal',[64,96])]
    v,missing=conn(w,w['spawn'],points);assert not missing,missing
    r,missing=conn(room,room['spawn'],[(p['id'],[p['x'],p['y']]) for p in room['pois']]);assert not missing,missing
    print('PASS exact authored terrain/door/road/habitat and guard points, connected',v,'world grid cells',r,'room cells','road',n,'samples')
if __name__=='__main__':main()
