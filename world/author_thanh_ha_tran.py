"""Data-only authoring of Thanh Hà's initial market district; no generated procedural art."""
from pathlib import Path
import argparse, copy
from author_tay_bac_lo import read, encode, road_rects, habitat, prop, room
ROOT=Path(__file__).resolve().parents[1]
ZONE='thanh_ha_tran'; MACRO=[6100,3940]
BUILDINGS=[
 ('thanh_ha_home_n','Nhà phía bắc','home','village-home-modest-proportional',[56,188,144,112], [128,318]),
 ('thanh_ha_inn','Thanh Hà Khách Điếm','guest-house-nw-proportional','guest-nw-proportional',[352,184,176,128],[440,330]),
 ('thanh_ha_home_s','Nhà phía nam','home','village-home-modest-proportional',[56,388,144,112],[128,518]),
 ('thanh_ha_forge','Thanh Hà Luyện Khí Phường','forge','village-forge-proportional',[352,384,176,144],[440,546]),
]
ROOM_SOURCE={'thanh_ha_home_n':'thanh_khe_home_a_ground','thanh_ha_inn':'thanh_khe_tay_bac_lo_guest_ground','thanh_ha_home_s':'thanh_khe_home_c_ground','thanh_ha_forge':'thanh_khe_forge_ground'}
RESIDENTS=[('thanh_ha_guard','Lưu Trực','guard','adult-male-guard',39,'male','thanh_ha_home_n',[528,120],[260,269]),
           ('thanh_ha_herbalist','Hạ Lan','herbalist','adult-female-herbalist',29,'female','thanh_ha_home_s',[676,586],[326,269])]
ROADS=[
 {'id':'thanh_ha_main','kind':'dirt','width':30,'points':[[1024,96],[896,96],[768,72],[640,72],[512,112],[416,144],[320,144],[224,144]]},
 {'id':'thanh_ha_market_spine','kind':'stone','width':24,'points':[[224,144],[224,552],[440,552]]},
 {'id':'thanh_ha_cross_lane','kind':'stone','width':24,'points':[[112,342],[560,342]]},
 {'id':'thanh_ha_residential_lane','kind':'stone','width':24,'points':[[128,342],[128,370]]},
 {'id':'thanh_ha_south_lane','kind':'stone','width':24,'points':[[128,552],[224,552]]},
]
def room_id(b):return b+'_ground'
def rectangle(x,y,w,h,kind='stone'):return dict(x=x,y=y,w=w,h=h,kind=kind)
def poi(id,name,kind,x,y,desc,**kwargs):return dict(id=id,name=name,kind=kind,x=x,y=y,description=desc,**kwargs)
def local_room(baseline, building):
    bid,name,kind,art,bounds,door=building
    data=read(baseline/'content'/f'{ROOM_SOURCE[bid]}.json')
    data['id']=room_id(bid);data['name']=name+' · Tầng trệt';data['macro_position']=MACRO
    for i,p in enumerate(data['props']):p['id']=f'{bid}_fixture_{i:02d}'
    for i,p in enumerate(data['pois']):
        p['id']=f'{bid}_{p["kind"]}_{i:02d}'
        if p['kind']=='door':
            p['name']='Ra phố Thanh Hà';p['description']='Qua cửa trở lại trước công trình.'
            p['target_world']=ZONE;p['target_spawn']=[door[0],door[1]+4]
    data['interior']['parent_zone_id']=ZONE;data['interior']['building_id']=bid
    # Remove inherited other residents. Residents sleep in their own actual home.
    data['interior'].pop('resident_anchors',None)
    if bid in ('thanh_ha_home_n','thanh_ha_home_s'):
        resident=next(n for n in RESIDENTS if n[6]==bid)
        data['interior']['resident_anchors']={resident[0]:[80,104]}
    if bid=='thanh_ha_inn':data['interior'].pop('household_anchor',None)
    return data
def exterior(geo, baseline):
    buildings=[dict(id=bid,name=name,kind=kind,art_key=art,x=b[0],y=b[1],w=b[2],h=b[3]) for bid,name,kind,art,b,door in BUILDINGS]
    paths=[p for r in ROADS for p in road_rects(r['points'],r['width'],r['kind'])]
    paths.extend([rectangle(238,212,106,138), rectangle(104,306,48,26),
      rectangle(416,318,48,24),rectangle(104,506,48,48),rectangle(416,534,48,28),
      rectangle(544,350,32,60,'dirt')])
    props=[
      prop('thanh_ha_gate_n','village-tran-gate-post',512,76,28,block=[12,10]),
      prop('thanh_ha_gate_s','village-tran-gate-post',512,152,28,block=[12,10]),
      prop('thanh_ha_stall_w','village-tran-market-stall',272,244,64,block=[48,24]),
      prop('thanh_ha_stall_e','village-nw-market-stall',330,244,36,block=[28,16]),
      prop('thanh_ha_well','well',288,306,39,block=[26,24]),
      prop('thanh_ha_basket_inn','village-baskets',342,312,36,block=[26,12]),
      prop('thanh_ha_logs_forge','village-logs',330,520,35,block=[28,13]),
      prop('thanh_ha_garden_veg','village-vegetables',597,474,64),
      prop('thanh_ha_garden_herbs','village-herbs',597,517,64),
      prop('thanh_ha_garden_fence_n','village-fence-h',597,400,64,block=[60,7]),
      prop('thanh_ha_garden_fence_s','village-fence-h',597,533,64,block=[60,7]),
    ]
    for i,(x,y) in enumerate([(490,88),(490,165),(190,170),(328,318),(168,315),(468,318),(168,526),(472,541),(254,445)]):
        props.append(prop(f'thanh_ha_lantern_{i}','lantern',x,y,16,3))
    # Park trees on lot edges, not in lanes or against doors. Dense forest to
    # south/east; explicit placements preserve a clear roadside and habitat.
    for kind,width,radius,points in [
      ('forest-rock-cluster',38,9,[(80,53),(175,66),(296,40),(410,46),(560,40),(694,28),(815,27),(940,22),(999,31)]),
      ('forest-scree-patch',25,0,[(52,38),(122,72),(260,52),(350,31),(605,45),(748,37),(879,30),(982,44)]),
      ('forest-broadleaf',50,8,[(45,165),(98,165),(318,178),(545,201),(598,253),(43,363),(180,375),(308,394),(548,574),(70,578),(190,602),(312,600),(410,602),(510,628),(650,610),(660,642),(753,610),(830,588),(940,628),(60,710),(155,772),(275,722),(375,790),(500,770),(600,730),(715,785),(862,744),(980,790)]),
      ('forest-pine',44,7,[(665,176),(745,156),(825,197),(901,183),(982,205),(721,279),(798,307),(898,264),(990,300),(678,389),(756,423),(870,391),(956,462),(694,514),(807,508),(916,541),(986,555),(740,683),(930,697),(425,697),(225,680),(72,820),(810,802)]),
      ('forest-root-edge',28,0,[(82,605),(206,622),(415,623),(526,639),(740,632),(853,610),(978,645),(738,803),(319,754)]),
      ('forest-mushrooms',20,0,[(180,656),(390,658),(679,589),(785,636),(900,688),(548,723),(107,741),(317,767)]),
      ('meadow-clump',22,0,[(180,102),(304,116),(390,106),(458,178),(568,176),(621,196),(684,117),(780,124),(876,128),(980,142),(669,320),(782,366),(942,355),(661,555),(343,582),(252,375),(272,493),(35,548)]),
      ('meadow-flower-patch',23,0,[(109,124),(346,116),(462,164),(580,206),(708,138),(936,140),(659,480),(273,410),(291,530),(560,576)])
    ]:
        for x,y in points:props.append(prop(f'thanh_ha_{kind.replace("-","_")}_{x}_{y}',kind,x,y,width,radius))
    # Terrain continuity: no river invented; east terrain matches western NW boundary.
    habitats=[
      habitat('tran_rock','Sườn đá Bắc Trấn','rocky_edge','rocky_ground',[[0,0],[1024,0],[1024,42],[950,44],[840,45],[740,44],[640,45],[550,34],[450,44],[330,40],[236,36],[142,46],[0,42]]),
      habitat('tran_market','Phố chợ Thanh Hà','shrine_clearing','shrine_ground',[[32,86],[196,102],[350,108],[520,64],[640,64],[640,576],[32,576]]),
      habitat('tran_meadow','Đồng cỏ đường vào','entry_meadow','meadow',[[640,45],[1024,42],[1024,238],[940,224],[825,216],[760,194],[640,224]]),
      habitat('tran_grove','Rừng thưa vùng trấn','forest','forest_floor',[[640,224],[760,194],[825,216],[940,224],[1024,238],[1024,832],[0,832],[0,576],[640,576]]),
      habitat('tran_garden','Vườn rau nhà dân','shrine_clearing','shrine_ground',[[560,390],[634,390],[634,544],[560,544]])
    ]
    pois=[poi('thanh_ha_east_path','Đường về Tây Bắc Lộ','gate',1000,96,'Đi bộ theo đường nối ngoại cảnh.',target_world='thanh_khe_tay_bac_lo',target_spawn=[24,96]),
      poi('thanh_ha_market_trade','Quầy trao đổi Thanh Hà','trader',260,269,'Mua Hồi Xuân Đan, bán dược liệu theo luật giao dịch hiện có.'),
      poi('thanh_ha_grove_herb','Thanh Linh Thảo','herb',676,586,'Dược thảo ở bìa rừng, cách xa phố chợ.'),
      poi('thanh_ha_ridge_ore','Linh Thiết Khoáng','ore',315,26,'Linh thiết nơi bãi đá phía bắc.')]
    for bid,name,kind,art,b,door in BUILDINGS:
        r=local_room(baseline,(bid,name,kind,art,b,door))
        pois.append(poi(bid+'_entrance','Vào '+name,'door',*door,'Qua cửa thật vào tầng trệt.',target_world=r['id'],target_spawn=r['spawn']))
    return dict(id=ZONE,name='Thanh Hà Trấn · Khu chợ Đông',macro_position=MACRO,width=1024,height=832,tile_size=16,spawn=[1000,96],
      river=dict(x=-100,width=0,bridges=[]),buildings=buildings,paths=paths,trees=[],props=props,pois=pois,mobs=[],
      landscape=dict(revision='thanh_ha_market_district_v1',status='authored_environment_candidate',
        river=dict(flow='none',macro_basin_ref=None,grade_status='dry_local_land_no_surveyed_crossing'),
        habitats=habitats,resource_habitats=[dict(poi_id='thanh_ha_grove_herb',habitat_id='tran_grove'),dict(poi_id='thanh_ha_ridge_ore',habitat_id='tran_rock')],mob_habitats=[],trail_graph=ROADS),elevation=geo)

def npcs(base):
    n=read(base/'content/npcs.json');h=read(base/'content/households.json')
    for id,name,job,art,age,sex,home,work,market in RESIDENTS:
        household=id+'_household'
        assert not any(x['id']==id for x in n)
        n.append(dict(id=id,world_id=ZONE,name=name,role=job,speed=32,shift=.3 if job=='guard' else .7,
          home=dict(building=home,offset=[0,18]),work=dict(point=work),market=dict(point=market),rest=dict(building=home,offset=[0,22]),food=dict(point=market),
          life=dict(age_years=age,age_group='adult',sex=sex,job=job,household_id=household,appearance_id=art)))
        h.append(dict(id=household,world_id=ZONE,home_building_id=home,members=[id],initial_meals=0))
    return n,h
def main():
    p=argparse.ArgumentParser();p.add_argument('--baseline',type=Path,required=True);p.add_argument('--height',type=Path,required=True);p.add_argument('--check',action='store_true');p.add_argument('--output',type=Path,default=ROOT/'content');a=p.parse_args()
    out={ZONE+'.json':exterior(read(a.height),a.baseline)}
    for b in BUILDINGS:out[room_id(b[0])+'.json']=local_room(a.baseline,b)
    out['npcs.json'],out['households.json']=npcs(a.baseline)
    for name,value in out.items():
        path=a.output/name;expected=encode(value)
        if a.check:assert path.read_text(encoding='utf8')==expected,path
        else:path.parent.mkdir(exist_ok=True,parents=True);path.write_text(expected,encoding='utf8')
    print('Authored / checked',len(out),'content files')
if __name__=='__main__':main()
