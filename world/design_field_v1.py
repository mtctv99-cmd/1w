#!/usr/bin/env python3
"""Author existing nearby exterior only. Preserve geography, identities and runtime resources.
Coordinates are local field pixels; bounds are x,y,w,h; art never changes collision.
"""
from pathlib import Path
import argparse, json, math
ROOT=Path(__file__).resolve().parents[1]
FIELD=ROOT/'content/field.json'
REV='0.6.2-field-forest-v1'

def habitat(id,name,kind,bounds,surface,outline=None):
    h=dict(id=id,name=name,kind=kind,bounds=bounds,surface=surface)
    if outline:h['surface_outline']=outline
    return h
# AABB habitats partition local terrain; optional authored outlines shape the
# texture mask, not collision or resource/habitat ownership.
HABITATS=[
 habitat('northwest_grove','Tùng Lâm phía Bắc','forest',[0,0,448,184],'forest_floor',[[0,0],[448,0],[448,145],[394,158],[325,146],[259,179],[172,158],[90,178],[0,150]]),
 habitat('west_scrub','Bìa rừng Tây','forest',[0,184,128,168],'forest_floor',[[0,184],[102,184],[128,211],[111,275],[124,325],[90,352],[0,352]]),
 habitat('shrine_clearing','Khoảng sân Tĩnh Mộc','shrine_clearing',[128,184,176,168],'shrine_ground',[[151,211],[286,200],[304,252],[281,342],[166,352],[128,301]]),
 habitat('herbal_grove','Lâm Dược','forest',[304,184,144,168],'forest_floor',[[305,184],[448,184],[448,352],[402,338],[374,352],[304,325]]),
 habitat('entry_meadow','Đồng cỏ dẫn vào làng','entry_meadow',[0,352,448,112],'grass'),
 habitat('west_low_meadow','Đồng cỏ thấp','open_meadow',[0,464,120,128],'meadow',[[0,464],[120,464],[112,519],[120,567],[80,592],[0,592]]),
 habitat('herb_edge','Bìa gỗ dược thảo','forest',[120,464,144,128],'forest_floor',[[140,469],[242,464],[264,500],[257,565],[208,592],[145,570],[120,531]]),
 habitat('west_low_meadow_east','Đồng cỏ phía trong','open_meadow',[264,464,184,128],'meadow',[[272,464],[448,464],[448,592],[364,582],[306,592],[264,551]]),
 habitat('south_west_meadow','Đồng cỏ Nam','open_meadow',[0,592,448,240],'meadow',[[0,592],[95,610],[180,592],[300,612],[448,592],[448,832],[0,832]]),
 habitat('river_channel','Lòng suối Ngoại Vực','river_channel',[448,0,80,832],'water'),
 habitat('east_riverbank','Bãi bồi bờ Đông','riverbank',[528,0,176,600],'riparian_grass',[[528,0],[704,0],[690,142],[704,270],[673,363],[704,486],[685,600],[528,600]]),
 habitat('south_rocky_bank','Bãi đá cầu Nam','rocky_edge',[528,600,176,232],'rocky_ground',[[548,614],[632,600],[704,628],[704,740],[677,832],[528,832],[539,701]]),
 habitat('north_east_forest','Rừng dược phía Đông','forest',[704,0,320,352],'forest_floor',[[704,0],[1024,0],[1024,324],[943,342],[843,318],[755,352],[704,312]]),
 habitat('east_rocky_slope','Triền đá phía Đông','rocky_edge',[1024,0,256,450],'rocky_ground',[[1043,0],[1280,0],[1280,450],[1190,422],[1120,450],[1024,343],[1046,201],[1024,95]]),
 habitat('east_meadow','Đồng cỏ Đông','open_meadow',[704,352,320,480],'meadow',[[704,352],[794,367],[882,352],[1024,378],[1024,832],[704,832],[720,667],[704,524]]),
 habitat('east_south_grove','Rừng Sơn Trư','forest',[1024,450,256,382],'forest_floor',[[1024,466],[1090,450],[1190,472],[1280,450],[1280,832],[1024,832],[1042,701],[1024,588]]),
]
RESOURCE_HABITATS={'field_herb_west':'herb_edge','field_herb_grove':'herbal_grove','field_herb_river':'east_riverbank','field_herb_north_east':'north_east_forest','field_ore_south':'south_rocky_bank','field_ore_east':'east_rocky_slope'}
MOB_HABITATS={'field_boar_river':'east_meadow','field_boar_east':'east_south_grove'}
# Deliberate clusters at authored feet coordinates. Many reuse legacy trunk
# feet (old tree y+9) to preserve collision positions; sparse open meadows.
GROVES={
 'northwest_grove': [('pine',32,64),('tree',81,102),('pine',121,52),('tree',187,89),('pine',221,66),('tree',276,117),('pine',326,65),('pine',378,102),('bamboo',419,145),('tree',46,143)],
 'west_scrub':[('tree',42,199),('bamboo',95,238),('tree',57,317),('pine',112,194)],
 'herbal_grove':[('pine',402,216),('tree',388,324),('bamboo',317,278),('bamboo',414,268)],
 'herb_edge':[('tree',200,509),('bamboo',245,545),('tree',212,575)],
 'east_riverbank':[('bamboo',570,72),('tree',616,109),('bamboo',672,57),('pine',564,191),('bamboo',601,244),('tree',651,186),('bamboo',592,587),('tree',614,498),('bamboo',690,518)],
 'north_east_forest':[('pine',716,114),('tree',757,62),('pine',838,80),('tree',901,51),('pine',947,105),('tree',1013,66),('tree',728,229),('pine',746,327),('tree',777,280),('bamboo',858,160),('tree',867,249),('pine',914,183),('bamboo',953,278),('pine',990,216)],
 'east_rocky_slope':[('pine',1087,114),('pine',1146,67),('pine',1223,122),('pine',1228,203),('pine',1239,340)],
 'east_south_grove':[('tree',1160,478),('pine',1235,504),('tree',1197,566),('pine',1252,634),('tree',1174,700),('pine',1085,756),('pine',1223,794),('bamboo',1134,656),('tree',1078,623)],
 'south_west_meadow':[('tree',52,763),('pine',98,805),('tree',145,744),('tree',390,780)],
 'east_meadow':[('pine',822,737),('tree',864,786),('pine',990,797)],
}
# Authored ground accents. Decorative only; no POI, resource output or collision.
# Existing generated grass/tree/terrain remain source of base art.
DECOR=[
 ('meadow-clump','west_low_meadow',32,492,25),('meadow-flower-patch','west_low_meadow',79,555,22),
 ('meadow-clump','west_low_meadow_east',292,518,22),('meadow-flower-patch','west_low_meadow_east',398,570,23),
 ('forest-mushrooms','herb_edge',219,556,18),('forest-mushrooms','herbal_grove',393,253,18),
 ('forest-root-edge','northwest_grove',180,134,25),('forest-mushrooms','west_scrub',50,257,18),
 ('meadow-clump','south_west_meadow',90,635,25),('meadow-flower-patch','south_west_meadow',171,680,22),('meadow-clump','south_west_meadow',278,650,24),('meadow-flower-patch','south_west_meadow',365,721,26),('meadow-clump','south_west_meadow',223,780,24),
 ('forest-rock-cluster','south_rocky_bank',613,688,28),('forest-rock-cluster','east_rocky_slope',1193,278,32),('forest-rock-cluster','east_rocky_slope',1090,180,34),('forest-rock-cluster','east_rocky_slope',1242,388,30),
 ('meadow-clump','east_riverbank',590,365,22),('meadow-flower-patch','east_riverbank',670,580,22),
 ('meadow-clump','east_meadow',782,448,22),('meadow-flower-patch','east_meadow',880,510,23),('meadow-clump','east_meadow',966,459,23),('meadow-clump','east_meadow',806,604,24),('meadow-flower-patch','east_meadow',943,685,24),('meadow-clump','east_meadow',872,740,25),
 ('forest-mushrooms','north_east_forest',903,230,18),('forest-root-edge','north_east_forest',970,312,25),('forest-mushrooms','east_south_grove',1148,523,20),('forest-root-edge','east_south_grove',1100,713,26),
]

def inside(p,b):return b[0]<=p[0]<b[0]+b[2] and b[1]<=p[1]<b[1]+b[3]
def dist_rect(x,y,r):return math.hypot(max(r['x']-x,0,x-r['x']-r['w']),max(r['y']-y,0,y-r['y']-r['h']))
def protected(w,x,y,clearance=13):
 if any(dist_rect(x,y,r)<clearance for r in w['paths']):return True
 if any(dist_rect(x,y,r)<clearance for r in w['buildings']):return True
 if any(math.hypot(x-p['x'],y-p['y'])<24 for p in w['pois']):return True
 if any(math.hypot(x-p['x'],y-p['y'])<28 for p in w['mobs']):return True
 return False

def build(w):
    # Keep actual pre-existing props and all authored resources, mobs and route
    # IDs. Replace generic tree list by explicitly tagged collision-equivalent trunks.
    w['trees']=[]
    w['props']=[p for p in w['props'] if not p['id'].startswith('field_biome_')]
    habitats={h['id']:h for h in HABITATS}
    accepted=[];skipped=[]
    kinds={'tree':(6,45),'pine':(6,40),'bamboo':(5,38),'cherry':(6,40)}
    for hid,points in GROVES.items():
        for i,(kind,x,y) in enumerate(points):
            id=f'field_biome_{hid}_tree_{i+1:02d}'
            if not inside((x,y),habitats[hid]['bounds']) or protected(w,x,y) or any(math.hypot(x-p['x'],y-p['y'])<p.get('radius',0)+12 for p in w['props']+accepted):
                skipped.append(id);continue
            radius,art_width=kinds[kind];accepted.append(dict(id=id,kind=kind,x=x,y=y,radius=radius,art_width=art_width))
    w['props']+=accepted
    for i,(kind,hid,x,y,size) in enumerate(DECOR):
        if not inside((x,y),habitats[hid]['bounds']) or protected(w,x,y,8):continue
        if any(math.hypot(x-p['x'],y-p['y'])<12 for p in w['props']):continue
        w['props'].append(dict(id=f'field_biome_{hid}_accent_{i+1:02d}',kind=kind,x=x,y=y,radius=0,art_width=size))
    w['landscape']={'revision':REV,'status':'authored_local_candidate','river':{'flow':'south','macro_basin_ref':None,'grade_status':'unknown'},'habitats':HABITATS,
      'resource_habitats':[dict(poi_id=id,habitat_id=h) for id,h in RESOURCE_HABITATS.items()],
      'mob_habitats':[dict(mob_id=id,habitat_id=h) for id,h in MOB_HABITATS.items()]}
    return w,skipped

def main():
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
    w=json.loads(FIELD.read_text())
    if (w.get("landscape") or {}).get("revision")=="0.8.1-field-natural-v2":
        # Explicit successor design; never accidentally roll back natural trails/props.
        from design_field_natural import main as natural_main
        return natural_main()
    candidate,skipped=build(w)
    data=(json.dumps(candidate,ensure_ascii=False,indent=2)+'\n').encode()
    if args.check:
        if FIELD.read_bytes()!=data:raise SystemExit('stale field layout')
    else:FIELD.write_bytes(data)
    print(f'PASS authored {len(HABITATS)} habitats, {len(candidate["props"])} typed props, {len(skipped)} explicit tree points dropped for clearance; stable POI/mob IDs unchanged')
if __name__=='__main__':main()
