#!/usr/bin/env python3
"""Alpha .21 NW approach static geometry gate, with optional real scene/registry.
This independently evaluates the authored bilinear cells (not the builder's
output labels). Real WASM/native browser traversal remains a separate gate.
"""
from pathlib import Path
import argparse,hashlib,json,math
ROOT=Path(__file__).resolve().parents[1]
EXPECTED_MACRO='956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169'
PREVIOUS_WEST='6e5ef35de3deac27c3bc5360df4cfb11372f1f0a9a901cdcd0dd2c357f18ec3e'
PREVIOUS_WEST_HEIGHT='d19020fefb56256e16371ad1ec62834a9821d66d611231b0943a211266fe12db'
def read(p):return json.loads((ROOT/p).read_text())
def sha(p):return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
def canonical_sha(d):return hashlib.sha256(json.dumps(d,sort_keys=True,separators=(',',':'),ensure_ascii=False).encode()).hexdigest()
def interp(e,x,y):
    n=e['columns'];m=e['rows'];s=e['spacing_px'];H=e['heights_px']
    i=min(n-2,max(0,int(x/s)));j=min(m-2,max(0,int(y/s)))
    u=min(1.,max(0.,x/s-i));v=min(1.,max(0.,y/s-j))
    a,b,c,d=H[j*n+i],H[j*n+i+1],H[(j+1)*n+i],H[(j+1)*n+i+1]
    f=((1-u)*a+u*b)*(1-v)+((1-u)*c+u*d)*v
    g=math.hypot(((b-a)*(1-v)+(d-c)*v)/s,((c-a)*(1-u)+(d-b)*u)/s)
    return f,g

def segment_distance(p,a,b):
    ax,ay=a;bx,by=b;px,py=p;dx,dy=bx-ax,by-ay
    t=max(0,min(1,((px-ax)*dx+(py-ay)*dy)/(dx*dx+dy*dy)))
    return math.dist(p,(ax+t*dx,ay+t*dy))
def line_distance(p,line):return min(segment_distance(p,a,b) for a,b in zip(line,line[1:]))
def road_points(road,body_radius=0):
    radius=road['width_px']/2+body_radius
    # Exact strip grid plus endpoint/junction disks. Includes all shoulder
    # directions, not just center line. 2px spacing is independent of 32px grid.
    pts=road['points']
    for a,b in zip(pts,pts[1:]):
        n=max(1,math.ceil(math.dist(a,b)/2));dx=(b[0]-a[0])/math.dist(a,b);dy=(b[1]-a[1])/math.dist(a,b)
        for step in range(n+1):
            t=step/n;x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t
            for off in range(-math.floor(radius), math.floor(radius)+1,2):yield (x-dy*off,y+dx*off)
    for x,y in pts:
        for dx in range(-math.floor(radius),math.floor(radius)+1,2):
            for dy in range(-math.floor(radius),math.floor(radius)+1,2):
                if math.hypot(dx,dy)<=radius:yield x+dx,y+dy

def geometry_collision(w,x,y):
    # Match documented body footprint of actual Rust data geometry but not
    # world-owner bounds (owner seam requires actual engine gate separately).
    r=5
    for b in w['buildings']:
        if x+r>b['x']+5 and x-r<b['x']+b['w']-5 and y+r>b['y']+20 and y-r<b['y']+b['h']+2:return b['id']
    for i,t in enumerate(w['trees']):
        if math.dist((x,y),(t[0],t[1]+9))<9: return f'tree:{i}'
    for p in w['props']:
        if p.get('block_size'):
            bw,bh=p['block_size']
            if abs(x-p['x'])<bw/2+r and abs(y-p['y'])<bh/2+r:return p['id']
        elif p['radius']>0 and math.dist((x,y),(p['x'],p['y']))<p['radius']+3:return p['id']
    return None

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--require-runtime',action='store_true');args=parser.parse_args()
    D=read('world/geography/tay_bac_lo-elevation-design.json');E=read('world/geography/tay_bac_lo-elevation.json');O=read('content/tay_lo.json');M=read('world/world-layout.json');P=read('world/geography/expansion-plan.json')
    assert sha('world/world-layout.json')==EXPECTED_MACRO
    assert len(M['locations'])==19 and len(M['regions'])==6 and P['coordinate_system']['macro_to_local_scale'] is None
    anchor=next(l for l in M['locations'] if l['id']=='thanh_ha');assert anchor['world_position']==D['target_macro_position_planned']==[6100,3940]
    assert D['target_location_id_planned']==anchor['id'] and D['macro_anchor_px']==[6300,4100] and D['macro_to_local_scale'] is None
    assert D['future_boundary']['west']==D['future_boundary']['south']==D['future_boundary']['north']=='closed'
    assert D['water']['macro_basin_ref'] is None and E['water']==[]
    assert E['datum']==O['elevation']['datum']==D['datum']=='sea_level_v1';assert (E['columns'],E['rows'],E['spacing_px'])==(33,27,32)
    assert len(E['heights_px'])==33*27 and all(math.isfinite(z) and -128<=z<=256 for z in E['heights_px'])
    S=D['east_seam'];assert D['origin_px']==[-2304,-135] and D['size_px']==[1024,832]
    assert S['global_seam_x']==D['origin_px'][0]+D['size_px'][0]==-1280
    assert [D['origin_px'][1]+y for y in S['local_corridor_y']]==S['global_corridor_y']==[74,104]
    assert canonical_sha(O['elevation'])==PREVIOUS_WEST_HEIGHT
    # Prove old exact baseline after removing only named append records.
    assert O['paths'].pop()=={'x':0,'y':209,'w':64,'h':30,'kind':'dirt'}
    assert O['landscape']['trail_graph'].pop()=={'id':'tay_lo_west_extension','kind':'dirt','width':30,'points':[[64,224],[0,224]]}
    gate=O['pois'].pop();assert gate['id']==S['old_gate'] and gate['kind']=='gate' and [gate['x'],gate['y']]==S['old_gate_px'] and gate['target_world']==D['zone_id'] and gate['target_spawn']==S['new_target_spawn_px']
    assert canonical_sha(O)==PREVIOUS_WEST,'old content changed beyond additive corridor records'
    OE=O['elevation'];H=E['heights_px'];n,m=E['columns'],E['rows'];s=E['spacing_px'];oldh=OE['heights_px'];oldn=OE['columns']
    assert [H[j*n+n-1] for j in range(m)]==[oldh[j*oldn] for j in range(m)],'edge vertex mismatch'
    assert all(abs(interp(E,1024,y/2)[0]-interp(OE,0,y/2)[0])<1e-11 for y in range(1665)), 'edge interpolation discontinuity'
    # Hard cap used by Rust projection validator, entire field.
    assert max(abs(H[j*n+i]-H[j*n+i+1]) for j in range(m) for i in range(n-1))<=48
    assert max(abs(H[j*n+i]-H[(j+1)*n+i]) for j in range(m-1) for i in range(n))<=48
    # Analytic upper bound including all cells intersecting body-expanded road:
    # gradient is affine in each axis and norm convex, thus max at corners.
    cells=0;max_analytic=0;max_sampled=0;grade_samples=0
    for j in range(m-1):
        for i in range(n-1):
            if not any(line_distance(((i+.5)*s,(j+.5)*s),r['points'])<=r['width_px']/2+5+math.hypot(s/2,s/2) for r in D['roads']):continue
            a,b,c,d=H[j*n+i],H[j*n+i+1],H[(j+1)*n+i],H[(j+1)*n+i+1]
            max_analytic=max(max_analytic,max(math.hypot(gx,gy)/s for gx in (b-a,d-c) for gy in (c-a,d-b)));cells+=1
    assert max_analytic<=.35+1e-9,(cells,max_analytic)
    for r in D['roads']:
        for x,y in road_points(r,body_radius=5):
            if 0<=x<=1024 and 0<=y<=832:
                grade=interp(E,x,y)[1];assert grade<=.35+1e-9;max_sampled=max(max_sampled,grade);grade_samples+=1
    # Old corridor, full width and footprint expanded on both banks. No
    # preexisting collider moved or deleted to make the new route pass.
    old_max=0;old_samples=0
    for x in range(70):
        for y in range(204,245):
            grade=interp(OE,x,y)[1];old_max=max(old_max,grade);old_samples+=1
            assert grade<=.35 and geometry_collision(O,x,y) is None
    terrace=D['service_terrace'];tx,ty,tw,th=terrace['flat_bounds'];z=terrace['height_px'];pad_points=0
    for x in range(tx,tx+tw+1,2):
        for y in range(ty,ty+th+1,2):assert abs(interp(E,x,y)[0]-z)<1e-9;pad_points+=1
    bx,by,bw,bh=terrace['building_bounds'];door=terrace['entrance_px'];assert tx<=bx<bx+bw<=tx+tw and ty<=by<by+bh<=ty+th
    assert abs(interp(E,*door)[0]-z)<1e-9 and abs(interp(E,*terrace['return_px'])[0]-z)<1e-9
    print(f'PASS frozen 6-regions/19-anchors and exact normalized old West; 27 vertices,1665 edge interpolation samples; {cells} analytic road cells incl 5px body max norm {max_analytic:.6f}; {grade_samples} shoulder samples max {max_sampled:.6f}; {old_samples} old corridor geometry samples max grade {old_max:.6f}; pad {pad_points} samples z{z}; new dry height range {min(H):.3f}..{max(H):.3f}')
    # Optional actual data binding required in release gate. Standalone
    # geography stage deliberately cannot claim playable gameplay yet.
    f=ROOT/'content/tay_bac_lo.json'
    if not f.exists():
        assert not args.require_runtime,'actual authored scene required'
        print('NOT PLAYABLE YET: geography-only stage, wait engine/catalog/scene/QA');return
    W=json.loads(f.read_text());assert W['id']==D['zone_id'];assert [W['width'],W['height']]==D['size_px'];assert W['macro_position']==D['macro_anchor_px'];assert W['elevation']==E
    assert W['river']['width']==0 and not W['river']['bridges']
    roads={r['id']:r for r in W['landscape']['trail_graph']}
    count=0;max_slope=0
    for r in D['roads']:
        R=roads[r['id']];assert R['points']==r['points'] and R['width']==r['width_px']
        for x,y in road_points(r):
            if not (0<=x<=1024 and 0<=y<=832):continue
            assert geometry_collision(W,x,y) is None,(r['id'],x,y,geometry_collision(W,x,y))
            for ox,oy in ((0,0),(-5,0),(5,0),(0,-5),(0,5)):max_slope=max(max_slope,interp(E,x+ox,y+oy)[1])
            count+=1
    assert max_slope<=.35+1e-9
    cat=read('content/world-catalog.json');zone=next(Z for Z in cat['zones'] if Z['id']==D['zone_id']);assert zone['exterior_origin_px']==D['origin_px'] and zone.get('location_id') is None and zone['parent_location_id']==D['parent_location_id'] and zone['macro_visibility']=='parent_only'
    link=next(L for L in cat['links'] if L['id']==S['id']);assert [e['zone_id'] for e in link['ends']]==[D['zone_id'],S['east_zone_id']];assert [e['poi_id'] for e in link['ends']]==[S['new_gate'],S['old_gate']];assert link['global_seam_x']==S['global_seam_x'] and link['corridor_y']==S['global_corridor_y'] and link['travel_mode']=='walk_seam'
    links=[L for L in cat['links'] if L['id']!=S['id'] and L.get('travel_mode')=='walk_seam' and any(e['zone_id']==D['zone_id'] for e in L['ends'])]
    if links:
        assert len(links)==1
        L=links[0]
        assert L['id']=='thanh_ha_approach_seam' and L['global_seam_x']==-2304 and L['corridor_y']==[-54,-24]
        assert {e['zone_id'] for e in L['ends']}=={'thanh_khe_tay_bac_lo','thanh_ha_tran'}
        assert (ROOT/'content/thanh_ha_tran.json').exists()
    else:
        assert next(l for l in cat['locations'] if l['id']=='thanh_ha')['status']=='planned'
    print(f'PASS bound actual prior NW content+registry, {count} full-width road samples collision clear, input support max {max_slope:.6f}; all exterior edges except approved seam(s) closed')

if __name__=='__main__':main()
