"""Rural settlement layout v2, authored local coordinates; no new macro geography."""
import json, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]; C=ROOT/'content'
p=C/'town.json';t=json.loads(p.read_text())
# Tea and guest-house door remain stable and the linked floor returns are unchanged.
positions={'tea':(448,112),'apothecary':(584,120),'forge':(800,104),
 'home_c':(216,30),'home_f':(342,24),'home_d':(224,152),'home_a':(336,138),
 'home_e':(236,408),'home_b':(354,404),'sect_shrine':(512,536)}
for b in t['buildings']:b['x'],b['y']=positions[b['id']]
roads=[
 ('main',30,'dirt',[(8,281),(220,281),(286,270),(358,270),(414,286),(660,286),(734,280),(820,267),(900,267),(958,281),(1004,281)]),
 ('north_river_lane',20,'dirt',[(204,281),(204,114)]),
 ('north_rear_lane',20,'dirt',[(204,114),(442,114)]),
 ('north_front_lane',22,'dirt',[(204,244),(430,244)]),
 ('north_front_home_a',20,'dirt',[(384,226),(384,244)]),
 ('north_alley',16,'dirt',[(328,114),(328,244)]),
 ('tea_front',24,'stone',[(504,198),(504,250),(504,286)]),
 ('herb_front',24,'stone',[(640,227),(640,250),(640,286)]),
 ('market_lane',24,'stone',[(418,350),(660,350)]),
 ('market_spine',24,'dirt',[(519,286),(519,410)]),
 ('forge_lane',24,'dirt',[(855,218),(855,281)]),
 ('ore_a_lane',20,'dirt',[(936,280),(936,180),(959,180)]),
 ('training_lane',24,'dirt',[(796,281),(796,360)]),
 ('east_herb_lane',20,'dirt',[(952,281),(952,384)]),
 ('south_back_lane',20,'dirt',[(238,281),(248,354),(265,390),(343,390),(343,532)]),
 ('south_shared_lane',26,'dirt',[(8,544),(204,544),(276,532),(448,532),(470,466),(519,410)]),
 ('south_home_e',20,'dirt',[(284,496),(284,532)]),
 ('south_home_b',20,'dirt',[(402,492),(402,532)]),
 ('farm_lane',20,'dirt',[(343,532),(343,616),(320,616)]),
 ('shrine_lane',22,'dirt',[(519,410),(561,496),(496,496),(496,624),(561,624)]),
 ('west_bank_lane',22,'dirt',[(36,281),(36,544)]),
 ('west_herb_lane',16,'dirt',[(36,464),(65,464)]),
 ('east_fringe_lane',22,'dirt',[(896,281),(896,424),(920,424),(920,626),(970,626)]),
 ('orchard_lane',20,'dirt',[(448,532),(448,620)]),
]
def rect(x,y,w,h,k):return dict(x=round(x,2),y=round(y,2),w=round(w,2),h=round(h,2),kind=k)
# Authored road centerlines are gently bent, not giant AABB fill of diagonal paths.
# Axis-aligned stretches use one rectangle. Each diagonal is sampled in short
# segments, union of masks preserves connected actual width and irregular rim.
paths=[]
for id,w,k,points in roads:
 for (x1,y1),(x2,y2) in zip(points,points[1:]):
  n=math.ceil(math.hypot(x2-x1,y2-y1)/14) if x1!=x2 and y1!=y2 else 1
  for i in range(n):
   a,b=i/n,(i+1)/n
   ax,ay=x1+(x2-x1)*a,y1+(y2-y1)*a;bx,by=x1+(x2-x1)*b,y1+(y2-y1)*b
   x=max(0,min(ax,bx)-w/2);y=max(0,min(ay,by)-w/2)
   paths.append(rect(x,y,min(t['width'],max(ax,bx)+w/2)-x,min(t['height'],max(ay,by)+w/2)-y,k))
# Small worn courtyards in clear front spaces, not one over-sized paved plaza.
paths.extend([
 rect(218,106,220,26,'dirt'),rect(224,229,205,31,'dirt'),
 rect(446,225,114,36,'stone'),rect(582,230,111,35,'stone'),
 rect(448,300,86,54,'dirt'),rect(559,300,102,54,'dirt'),rect(530,364,54,34,'dirt'),
 rect(782,206,136,47,'dirt'),rect(748,323,105,76,'dirt'),
 rect(233,487,209,42,'dirt'),rect(528,464,64,64,'plaza')
])
t['paths']=paths
districts=[
 ('river_valley','Khê Cốc',[0,0,200,704]),('north_homes','Xóm Bắc',[206,10,236,250]),
 ('north_market','Phố Chợ',[444,90,256,206]),('village_square','Chợ ven đường',[422,295,250,116]),
 ('forge_quarter','Xóm Lò',[746,24,248,252]),('west_farms','Nam Điền',[208,394,246,278]),
 ('shrine_grove','Tĩnh Viên',[464,448,192,224]),('training_yard','Võ Trường',[724,303,154,112]),
 ('southeast_meadow','Bờ đồi phía đông',[688,424,310,260]),('east_exit','Cổng Đông',[904,240,120,88])
]
lots=[
 ('market_stall_w',[438,307,56,30],'reserved_shop',None),('market_stall_e',[576,306,60,30],'reserved_shop',None),
 ('farm_paddy_a',[214,574,120,92],'crop','rice'),('farm_herbs',[372,500,72,28],'herb_garden','herbs'),
 ('farm_orchard',[354,588,90,82],'orchard','orchard'),('forge_yard',[782,203,136,50],'workshop','earth'),
 ('forge_ridge',[922,32,86,180],'ridge','earth'),('east_ore_edge',[936,596,64,84],'ridge','earth'),
 ('shrine_front',[528,464,64,64],'shrine_court','stone'),('east_herb_patch',[920,352,64,64],'herb_garden','herbs'),
 ('west_herb_patch',[55,432,35,72],'herb_garden','herbs'),('farm_vegetables',[218,493,55,39],'crop','vegetables'),
 # Housing courtyards use authored terrain; owner can eventually fill reserved plots.
 ('north_shared_yard',[222,103,210,28],'residential_yard','earth'),
 ('south_shared_yard',[235,483,209,49],'residential_yard','earth'),
 ('east_meadow',[706,450,184,198],'meadow',None),('market_food_yard',[450,338,82,26],'market_food','earth')
]
t['design'].update(status='candidate_v2_not_deployed',layout_revision='0.6-rural-v2',
 districts=[dict(id=i,name=n,bounds=b)for i,n,b in districts],
 road_graph=[dict(id=i,width=w,kind=k,points=p) for i,w,k,p in roads],
 lots=[dict(id=i,bounds=b,kind=k,**({'surface':s} if s else {})) for i,b,k,s in lots])
# Plantation clusters: ecology, field edge, shade, not a uniform random scatter.
groups=[
 ('river_source','pine',[(26,48),(61,34),(77,66),(46,105),(75,145)]),
 ('river_upper','tree',[(52,186),(75,213),(188,42),(191,81)]),
 ('river_middle','tree',[(64,344),(71,383),(187,340),(188,382),(188,418)]),
 ('river_lower','tree',[(70,586),(53,613),(75,649),(187,602),(190,639),(193,670)]),
 ('north_edge','tree',[(455,27),(492,37),(520,59),(477,82),(539,25)]),
 ('ridge_grove','pine',[(716,38),(744,60),(775,40),(730,99),(760,95)]),
 ('ridge_edge','pine',[(940,54),(984,85),(985,222)]),
 ('orchard','tree',[(376,610),(426,610),(376,650),(426,650)]),
 ('shrine_screen','bamboo',[(480,484),(471,438),(637,455),(647,506),(641,548),(478,657)]),
 ('shrine_entry','cherry',[(506,646),(616,646)]),
 ('east_meadow','tree',[(740,478),(768,492),(738,528),(785,540),(848,590),(870,620),(814,649),(851,665)]),
 ('east_edge','pine',[(985,342),(983,375),(975,402),(995,438),(989,594),(995,668)])
]
props=[]
def deco(id,kind,x,y,r=0,w=None,block=None):
 p=dict(id=id,kind=kind,x=x,y=y,radius=r)
 if w:p['art_width']=w
 if block:p['block_size']=block
 props.append(p)
for g,k,points in groups:
 for i,(x,y) in enumerate(points):deco(f'{g}_{k}_{i+1:02}',k,x,y,6 if k=='bamboo' else 8)
# Common well amid market/residential circulation; no huge plaza.
deco('well','well',566,381,12)
for id,x,y in [('north_bridge_w',82,246),('north_bridge_e',194,246),('south_bridge_w',82,506),('south_bridge_e',194,510),
 ('market_w',414,317),('market_e',669,316),('gate_n',968,246),('gate_s',968,312),('shrine_n',557,449),
 ('north_lane',434,251),('south_lane',461,541)]:
 deco('lantern_'+id,'lantern',x,y,3)
# Fringes of fields, ridge and workshop, not road centrelines.
for i,(x,y) in enumerate([(945,106),(997,138),(947,152),(988,655),(945,670),(906,205),(993,625)]):deco(f'ridge_rock_{i}','rock',x,y,8)
deco('farm_fence_north','village-fence-h',272,571,0,94,[86,6])
deco('farm_fence_south','village-fence-h',272,673,0,94,[86,6])
deco('farm_baskets','village-baskets',231,524,6,28)
deco('forge_logs','village-logs',804,237,8,36)
deco('forge_stones','village-stones',915,231,8,36)
deco('market_stall_w','village-stall',466,326,0,48,[38,14])
deco('market_stall_e','village-stall',606,326,0,44,[34,14])
# Front boundaries with openings aligned to doors, not decorative wall through walk lanes.
for id,x,y,w in [('home_d_fence_l',240,259,28),('home_d_fence_r',302,259,32),('home_a_fence_l',355,259,30),('home_a_fence_r',417,259,30),
                  ('south_yard_fence_l',249,516,22),('south_yard_fence_r',317,516,30),('south_yard_fence_b',426,515,28)]:
 deco(id,'village-fence-h',x,y,0,w,[w-4,5])
t['trees']=[];t['props']=props
habitats={
 'herb_a':('farm_herbs','cultivated_herb_bed'),
 'herb_b':('east_herb_patch','woodland_herbs'),
 'herb_west_bank':('west_herb_patch','riparian_herbs'),
 'ore_a':('forge_ridge','rocky_outcrop'),
 'ore_b':('east_ore_edge','rocky_outcrop')}
for p in t['pois']:
 if p['id'] in habitats:p['habitat_lot_id']=habitats[p['id']][0]
for lot in t['design']['lots']:
 match=next((h for id,(lid,h) in habitats.items() if lid==lot['id']),None)
 if match:lot['habitat']=match
 if lot['id']=='farm_paddy_a':lot['habitat']='riparian_paddy'
 if lot['id']=='farm_orchard':lot['habitat']='cultivated_orchard'
 if lot['id']=='farm_vegetables':lot['habitat']='cultivated_crop'
 if lot['id']=='market_food_yard':lot['habitat']='food_delivery_cookyard'
t['design']['economy_sites']={'crop_lot_id':'farm_paddy_a','market_lot_id':'market_food_yard','farmer_id':'town_lam_tam','cook_id':'town_lam_yen'}

(C/'town.json').write_text(json.dumps(t,ensure_ascii=False,indent=2)+'\n')
# Preserve NPC IDs and role/household schedules, adjust elderly rest to actual new residence.
p=C/'npcs.json';n=json.loads(p.read_text())
for a in n:
 if a['id']=='town_ly_minh':a['rest']={'point':[405,114]}
 if a['id']=='town_lam_tam':a['rest']={'point':[296,502]}
 if a['id']=='town_lam_yen':a['rest']={'point':[306,502]}
p.write_text(json.dumps(n,ensure_ascii=False,indent=2)+'\n')
