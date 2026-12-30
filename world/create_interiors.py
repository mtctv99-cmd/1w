"""Author prototype linked floors. Intended for this isolated staging only."""
import json
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
C=ROOT/'content'
def read(p):return json.loads(p.read_text())
def write(p,data):p.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n')
T='thanh_khe_thon'; F0='thanh_khe_tea_ground'; F1='thanh_khe_tea_second'; F2='thanh_khe_tea_attic'; H='thanh_khe_home_d_ground'
def prop(id,kind,x,y,w,bw=0,bh=0):
 p=dict(id=id,kind='interior-'+kind,x=x,y=y,radius=0,art_width=w)
 if bw and bh:p['block_size']=[bw,bh]
 return p
def poi(id,name,kind,x,y,desc,target=None,spawn=None):
 v=dict(id=id,name=name,kind=kind,x=x,y=y,description=desc)
 if target:v.update(target_world=target,target_spawn=spawn)
 return v
def floor(id,name,bid,level,w,h,spawn,props,pois):
 return dict(id=id,name=name,macro_position=[6300,4100],width=w,height=h,tile_size=16,spawn=spawn,
 river=dict(x=-100,width=0,bridges=[]),buildings=[],paths=[],trees=[],props=props,pois=pois,mobs=[],
 interior=dict(parent_zone_id=T,building_id=bid,floor=level,floor_bounds=[16,32,w-32,h-48],access='public_demo'))
# Floor 0: lobby/inn and permanent, actual trader service. Walking routes between furniture.
tea0=floor(F0,'Thanh Khê Trà Quán · Tầng trệt','tea',0,320,256,[160,192],[
 prop('tea_counter','table',60,80,58,48,24),prop('tea_shelf','shelf',60,48,65,50,12),
 prop('tea_table_a','table',82,144,58,42,24),prop('tea_chair_a','chair',40,144,26,15,13),
 prop('tea_table_b','table',238,150,58,42,24),prop('tea_chair_b','chair',280,150,26,14,13),
 prop('tea_rug','rug',160,214,90),prop('tea_stairs_0','stairs-up',264,82,64,50,16),
 prop('tea_entry_threshold','door-open',160,239,36)
],[
 poi('tea_exit','Ra đường làng','door',160,231,'Qua cửa chính trở lại đường làng.',T,[472,218]),
 poi('tea_stair_up','Lên tầng hai','stairs_up',264,106,'Bước lên cầu thang gỗ.',F1,[202,129]),
 poi('tea_innkeeper','Chủ trà quán','trader',65,105,'Mua bán vật phẩm thật tại quầy.'),
])
tea1=floor(F1,'Thanh Khê Trà Quán · Tầng hai','tea',1,256,224,[202,129],[
 prop('tea_stairs_down_1','stairs-down',202,66,60,48,16),
 prop('tea_stairs_up_1','stairs-up',52,68,60,48,16),
 prop('tea_bed_1','bed',62,174,66,48,32),prop('tea_bed_2','bed',186,174,66,48,32),
 prop('tea_rug_1','rug',124,119,80),prop('tea_chest_1','chest',124,65,40,32,15)
],[
 poi('tea_stair_down','Xuống tầng trệt','stairs_down',202,90,'Đi xuống cầu thang.',F0,[226,106]),
 poi('tea_stair_attic','Lên gác mái','stairs_up',52,90,'Đi lên cầu thang tới gác.',F2,[202,129]),
 poi('tea_guest_bed_a','Nghỉ tại giường','rest',62,137,'Nghỉ hồi sinh lực, linh lực; không tăng tu vi.'),
 poi('tea_guest_bed_b','Nghỉ tại giường','rest',186,137,'Nghỉ hồi sinh lực, linh lực; không tăng tu vi.')
])
tea2=floor(F2,'Thanh Khê Trà Quán · Gác mái','tea',2,256,224,[202,129],[
 prop('tea_stairs_down_2','stairs-down',202,66,60,48,16),
 prop('tea_attic_shelf_a','shelf',51,60,56,44,15),prop('tea_attic_shelf_b','shelf',115,62,56,44,15),
 prop('tea_attic_chest_a','chest',52,166,55,43,20),prop('tea_attic_chest_b','chest',105,166,44,34,16),
 prop('tea_attic_rug','rug',176,188,65)
],[
 poi('tea_attic_down','Xuống tầng hai','stairs_down',202,90,'Đi xuống tầng hai.',F1,[52,130]),
])
home=floor(H,'Nhà khách Thanh Khê · Tầng trệt','home_d',0,192,192,[96,130],[
 prop('home_bed','bed',42,102,58,42,28),prop('home_hearth','hearth',144,66,48,38,22),
 prop('home_table','table',140,122,48,32,20),prop('home_rug','rug',96,164,55),
 prop('home_door_threshold','door-open',96,175,36),prop('home_shelf','shelf',45,58,48,40,13)
],[
 poi('home_exit','Ra ngõ Bắc','door',96,169,'Qua cửa trở lại ngõ xóm Bắc.',T,[272,275]),
 poi('home_guest_bed','Nghỉ tại giường','rest',42,125,'Nghỉ hồi sinh lực, linh lực; không tăng tu vi.')
])
town=read(C/'town.json')
town['pois']=[p for p in town['pois'] if p['id'] not in ('tea_entrance','home_d_entrance')]
town['pois'] += [
 poi('tea_entrance','Vào Thanh Khê Trà Quán','door',504,198,'Nhấn F/chạm để qua cửa vào tầng trệt.',F0,[160,192]),
 poi('home_d_entrance','Vào nhà khách','door',272,240,'Nhấn F/chạm tại cửa nhà.',H,[96,130]),
]
write(C/'town.json',town)
for a in (tea0,tea1,tea2,home):write(C/(a['id']+'.json'),a)
spec=read(ROOT/'world/catalog.json')
spec['zones']=[z for z in spec['zones'] if z['id'] not in (F0,F1,F2,H)]
for a in (tea0,tea1,tea2,home):
 spec['zones'].append(dict(id=a['id'],content_file=a['id']+'.json',status='active',location_id=None,parent_location_id=T,
  kind='interior',building_id=a['interior']['building_id'],floor=a['interior']['floor']))
links=[('tea_entry',T,'tea_entrance',F0,'tea_exit'),('tea_stairs_ground_second',F0,'tea_stair_up',F1,'tea_stair_down'),
 ('tea_stairs_second_attic',F1,'tea_stair_attic',F2,'tea_attic_down'),('home_d_entry',T,'home_d_entrance',H,'home_exit')]
spec['links']=[x for x in spec['links'] if x['id'] not in {row[0] for row in links}]
for id,a,ap,b,bp in links:spec['links'].append(dict(id=id,status='active',ends=[dict(zone_id=a,poi_id=ap),dict(zone_id=b,poi_id=bp)]))
write(ROOT/'world/catalog.json',spec)
