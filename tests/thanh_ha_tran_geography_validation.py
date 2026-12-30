#!/usr/bin/env python3
"""Independent static proof over real geography and optionally integrated scene.
Actual movement/physics/save/render acceptance is performed separately.
"""
from pathlib import Path
import argparse,json,math
from tay_bac_lo_geography_validation import read,sha,canonical_sha,interp,line_distance,road_points,geometry_collision
ROOT=Path(__file__).resolve().parents[1]
BASE_MACRO='956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169'
BASE_NW='0e9dd54332d7fd7b73154a3b56f2856e779ddb7a928b01ce90cddc93ae670697'
BASE_NW_HEIGHT='991e49f9c82d9ab126ea12d741deab566d9e0c0e0b83f7e1432a2a48649b7a4b'

def main():
    p=argparse.ArgumentParser()
    p.add_argument('--require-runtime',action='store_true')
    a=p.parse_args()
    D=read('world/geography/thanh_ha_tran-elevation-design.json')
    E=read('world/geography/thanh_ha_tran-elevation.json')
    O=read('content/tay_bac_lo.json')
    M=read('world/world-layout.json')
    assert sha('world/world-layout.json')==BASE_MACRO and len(M['regions'])==6 and len(M['locations'])==19
    assert next(l for l in M['locations'] if l['id']=='thanh_ha')['world_position']==D['macro_position']==[6100,3940]
    assert D['macro_to_local_scale'] is None
    S=D['east_seam']
    assert D['origin_px']==[-3328,-135] and D['size_px']==[1024,832]
    assert D['origin_px'][0]+D['size_px'][0]==S['global_seam_x']==-2304
    assert [D['origin_px'][1]+y for y in S['local_corridor_y']]==S['global_corridor_y']==[-54,-24]
    assert all(D['future_boundary'][i]=='closed' for i in ('west','north','south'))
    assert O['paths'].pop()==dict(zip(('x','y','w','h'),S['old_road_extension']),kind='dirt')
    assert O['landscape']['trail_graph'].pop()=={'id':'tay_bac_west_extension','kind':'dirt','width':30,'points':[[64,96],[0,96]]}
    G=O['pois'].pop()
    assert G['id']==S['old_gate'] and [G['x'],G['y']]==S['old_gate_px'] and G['target_world']==D['zone_id'] and G['target_spawn']==S['new_target_spawn_px']
    assert canonical_sha(O)==BASE_NW and canonical_sha(O['elevation'])==BASE_NW_HEIGHT
    assert O['elevation']['datum']==E['datum']==D['datum']=='sea_level_v1'
    assert E['water']==[] and D['water']['macro_basin_ref'] is None
    n,m,s=E['columns'],E['rows'],E['spacing_px'];H=E['heights_px'];OE=O['elevation']
    assert (n,m,s)==(33,27,32) and len(H)==n*m and all(math.isfinite(z) and -128<=z<=256 for z in H)
    assert [H[j*n+n-1] for j in range(m)]==[OE['heights_px'][j*OE['columns']] for j in range(m)]
    assert all(abs(interp(E,1024,y/2)[0]-interp(OE,0,y/2)[0])<1e-11 for y in range(1665))
    assert max(abs(H[j*n+i]-H[j*n+i+1]) for j in range(m) for i in range(n-1))<=48
    assert max(abs(H[j*n+i]-H[(j+1)*n+i]) for j in range(m-1) for i in range(n))<=48
    cells=0;max_analytic=0.;samples=0;max_sample=0.
    for j in range(m-1):
        for i in range(n-1):
            if not any(line_distance(((i+.5)*s,(j+.5)*s),r['points'])<=r['width_px']/2+5+math.hypot(s/2,s/2) for r in D['roads']):continue
            z00,z10,z01,z11=H[j*n+i],H[j*n+i+1],H[(j+1)*n+i],H[(j+1)*n+i+1]
            max_analytic=max(max_analytic,max(math.hypot(gx,gy)/s for gx in (z10-z00,z11-z01) for gy in (z01-z00,z11-z10)));cells+=1
    assert max_analytic<=.35+1e-9
    for r in D['roads']:
        for x,y in road_points(r,body_radius=5):
            if 0<=x<=1024 and 0<=y<=832:
                max_sample=max(max_sample,interp(E,x,y)[1]);samples+=1
    assert max_sample<=.35+1e-9
    old_samples=0;old_max=0.
    for x in range(70):
        for y in range(76,117):
            old_max=max(old_max,interp(OE,x,y)[1]);old_samples+=1
            assert geometry_collision(O,x,y) is None
    assert old_max<=.35
    tx,ty,tw,th=D['town_terrace']['flat_bounds'];z=D['town_terrace']['height_px'];pad=0
    for x in range(tx,tx+tw+1,2):
        for y in range(ty,ty+th+1,2):assert abs(interp(E,x,y)[0]-z)<1e-9;pad+=1
    print(f'PASS canonical unchanged, prior NW content exact after 3 append records; 27 vertices + 1665 edge samples exact; {cells} full-width analytic cells max {max_analytic:.6f}; {samples} shoulder samples max {max_sample:.6f}; {old_samples} old corridor geometry samples max {old_max:.6f}; {pad} flat z{z} samples; dry range {min(H):.3f}..{max(H):.3f}')
    if not a.require_runtime:
        print('Geography-only evidence: not a runtime acceptance or a release claim')
        return
    W=read('content/thanh_ha_tran.json')
    assert W['id']==D['zone_id'] and [W['width'],W['height']]==D['size_px'] and W['elevation']==E
    assert W['river']['width']==0 and W['river']['bridges']==[]
    roads={r['id']:r for r in W['landscape']['trail_graph']}
    count=0
    for r in D['roads']:
        R=roads[r['id']];assert R['width']==r['width_px'] and R['points']==r['points']
        for x,y in road_points(r):
            if 0<=x<=1024 and 0<=y<=832:
                assert geometry_collision(W,x,y) is None,(r['id'],x,y,geometry_collision(W,x,y));count+=1
    for b in W['buildings']:
        assert tx<=b['x']<b['x']+b['w']<=tx+tw and ty<=b['y']<b['y']+b['h']<=ty+th,(b['id'],'outside flat terrace')
    cat=read('content/world-catalog.json')
    zone=next(v for v in cat['zones'] if v['id']==D['zone_id'])
    assert zone['exterior_origin_px']==D['origin_px'] and zone['space_id']==D['space_id']
    link=next(l for l in cat['links'] if l['id']==S['id'])
    assert link['travel_mode']=='walk_seam' and link['global_seam_x']==S['global_seam_x'] and link['corridor_y']==S['global_corridor_y']
    assert {k['zone_id']:k['poi_id'] for k in link['ends']}=={D['zone_id']:S['new_gate'],S['east_zone_id']:S['old_gate']}
    assert all(l['id']==S['id'] or l.get('travel_mode')!='walk_seam' or all(e['zone_id']!=D['zone_id'] for e in l['ends']) for l in cat['links'])
    print(f'PASS ACTUAL authored roads, {count} geometry/body collision samples, flat building footprints, bound west/east seam only')
if __name__=='__main__':main()
