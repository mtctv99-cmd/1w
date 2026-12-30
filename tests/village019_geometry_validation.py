"""Exact authored candidate source geometry tests, not replacing native/WASM/browser QA."""
import json,math,sys,unittest,collections,hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text())
W=read('content/town.json');OLD=read('world/layout_sources/town-v08-source.json');N=read('content/npcs.json');PLAN=read('world/geography/village-scale-layout-candidate.json')
B={x['id']:x for x in W['buildings']};POI={p['id']:p for p in W['pois']};R=5
def blocked(x,y):
    if not 5<=x<=W['width']-5 or not 5<=y<=W['height']-5:return True
    rv=W['river']
    if x+R>rv['x'] and x-R<rv['x']+rv['width'] and not any(y-R>lo and y+R<hi for lo,hi in rv['bridges']):return True
    for b in W['buildings']:
        if x+R>b['x']+5 and x-R<b['x']+b['w']-5 and y+R>b['y']+20 and y-R<b['y']+b['h']+2:return True
    for p in W['props']:
        if size:=p.get('block_size'):
            if abs(x-p['x'])<size[0]/2+R and abs(y-p['y'])<size[1]/2+R:return True
        elif p['radius']>0 and math.hypot(x-p['x'],y-p['y'])<p['radius']+3:return True
    return False
def anchor(n):
    if 'poi'in n:p=POI[n['poi']];x,y=p['x'],p['y']
    elif 'building'in n:b=B[n['building']];x,y=b['x']+b['w']/2,b['y']+b['h']
    else:x,y=n['point']
    dx,dy=n.get('offset',[0,0]);return (x+dx,y+dy)
def samples(road):
    for a,b in zip(road['points'],road['points'][1:]):
        L=math.dist(a,b);dx=(b[0]-a[0])/L;dy=(b[1]-a[1])/L
        for step in range(math.ceil(L/2)+1):
            s=min(L,step*2)
            for off in range(-int(road['width']/2-R),int(road['width']/2-R)+1,2):
                yield a[0]+dx*s-dy*off,a[1]+dy*s+dx*off
class Town(unittest.TestCase):
    def test_stable_source_ids_and_fixed_geometry(self):
        for key in ('id','macro_position','width','height','tile_size','spawn','river','mobs','trees'):self.assertEqual(W[key],OLD[key],key)
        for key in ('buildings','pois','props'):self.assertEqual({p['id'] for p in W[key]},{p['id'] for p in OLD[key]})
        for p in OLD['pois']:
            if p['kind'] in ('herb','ore','gate'):self.assertEqual(p,POI[p['id']],p['id'])
        self.assertEqual({p['id'] for p in W['design']['lots']},{p['id'] for p in OLD['design']['lots']})
        self.assertEqual({p['id'] for p in W['design']['ground_patches']},{p['id'] for p in OLD['design']['ground_patches']})
        self.assertEqual(W['design']['road_graph'][0]['points'],OLD['design']['road_graph'][0]['points'])
    def test_building_door_and_room_pair(self):
        for b in PLAN['buildings']:
            actual=B[b['id']];self.assertEqual([actual[k] for k in ('x','y','w','h')],b['proposed_bounds'])
            door=POI[b['id']+'_entrance'];self.assertEqual([door['x'],door['y']],b['proposed_door'])
            self.assertFalse(blocked(door['x'],door['y']),door['id'])
            room=read('content/'+door['target_world']+'.json')
            self.assertEqual(room['interior']['building_id'],b['id']);self.assertEqual(room['interior']['floor_bounds'][2:],b['target_floor_size'])
            self.assertEqual(room['spawn'],door['target_spawn'])
            exit=next(p for p in room['pois'] if p.get('target_world')==W['id'])
            self.assertEqual(exit['target_spawn'],b['proposed_return'])
            self.assertFalse(blocked(*exit['target_spawn']),exit['id'])
            self.assertLessEqual(math.dist(exit['target_spawn'],[door['x'],door['y']]),34)
    def test_full_usable_road_and_actor_anchors(self):
        num=0
        for road in W['design']['road_graph']:
            for x,y in samples(road):
                self.assertFalse(blocked(x,y),(road['id'],x,y));num+=1
        print('actual usable-width road samples',num)
        for n in N:
            if n['world_id']!=W['id']:continue
            for k in ('home','work','market','rest','food'):self.assertFalse(blocked(*anchor(n[k])),(n['id'],k,anchor(n[k])))
        for p in W['pois']:
            if p['kind']!='gate':self.assertFalse(blocked(p['x'],p['y']),p['id'])
    def test_grid_connected_and_reviewed_migration_anchors(self):
        step=4
        goals=[(p['x'],p['y']) for p in W['pois'] if p['kind']!='gate']
        goals += [anchor(n[k])for n in N if n['world_id']==W['id']for k in ('home','work','market','rest','food')]
        goals += [tuple(b['proposed_return'])for b in PLAN['buildings']]
        # Reviewed same-bank fallback points, never arbitrary cross-river warp.
        safe=[(36,281),(36,544),(204,281),(519,359)]
        goals+=safe
        for x,y in safe:self.assertFalse(blocked(x,y))
        grid={(x,y)for y in range(8,697,step)for x in range(8,1017,step)if not blocked(x,y)}
        spawn=min(grid,key=lambda p:math.dist(p,W['spawn']))
        seen={spawn};q=collections.deque([spawn])
        while q:
            x,y=q.popleft()
            for nx,ny in ((x+step,y),(x-step,y),(x,y+step),(x,y-step)):
                p=(nx,ny)
                if p in grid and p not in seen and not blocked((x+nx)/2,(y+ny)/2):seen.add(p);q.append(p)
        for g in goals:self.assertTrue(any(math.dist(g,p)<=step*1.8 and not blocked((g[0]+p[0])/2,(g[1]+p[1])/2) for p in seen if abs(p[0]-g[0])<=step*1.8 and abs(p[1]-g[1])<=step*1.8),('unreachable',g))
        print('grid reached',len(seen),'of',len(grid),'dry safe cells; anchors',len(goals))
if __name__=='__main__':unittest.main()
