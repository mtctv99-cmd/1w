from pathlib import Path
import json, math, random
import numpy as np
from scipy.ndimage import gaussian_filter, distance_transform_edt
from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).parent
W,H=600,400; SCALE=20
seed=1292026
rng=np.random.default_rng(seed); random.seed(seed)
land=[[(75,140),(54,118),(61,103),(92,95),(85,76),(110,66),(135,72),(154,54),(167,35),(190,38),(203,25),(231,32),(248,23),(277,37),(299,28),(317,46),(346,43),(370,57),(385,50),(400,72),(421,70),(439,89),(448,108),(468,111),(479,132),(464,146),(478,163),(468,181),(484,190),(472,208),(452,212),(454,229),(431,243),(439,262),(419,273),(409,297),(390,301),(378,320),(357,313),(339,334),(321,328),(308,350),(283,362),(265,344),(244,353),(224,328),(208,330),(188,311),(172,320),(151,302),(146,285),(123,275),(120,253),(97,244),(99,226),(79,209),(84,185),(66,170),(76,155)],
[(502,133),(518,123),(531,135),(529,151),(516,163),(501,155)],[(542,173),(560,165),(577,180),(572,202),(554,209),(539,194)],[(501,223),(521,212),(532,230),(515,247),(497,242)],[(554,252),(574,242),(585,257),(574,275),(557,278),(545,264)],[(472,279),(489,275),(500,289),(493,305),(477,312),(468,299)],[(518,310),(537,303),(553,315),(544,332),(524,338),(509,326)],[(44,251),(60,244),(73,258),(63,271),(48,269)],[(102,343),(117,334),(129,345),(121,358),(106,357)],[(388,352),(408,344),(420,359),(410,372),(390,370)],[(560,90),(575,87),(585,99),(580,112),(566,111)]]
regions=[
 dict(id='bac_han',name='BẮC HÀN VỰC',desc='Băng nguyên · tuyết sơn · cổ mộ',center=(285,82),polygon=[(0,0),(600,0),(600,100),(410,122),(346,137),(285,122),(220,140),(155,116),(0,123)],color='#b8c9c7',status='planned'),
 dict(id='tay_hoang',name='TÂY HOANG',desc='Sa mạc · cổ di tích · linh khoáng',center=(125,183),polygon=[(0,123),(155,116),(220,140),(199,184),(209,227),(183,263),(165,400),(0,400)],color='#c3a36c',status='planned'),
 dict(id='trung_chau',name='TRUNG CHÂU',desc='Đồng bằng · đô thành · tông môn',center=(276,174),polygon=[(220,140),(285,122),(346,137),(355,177),(341,226),(307,257),(256,244),(209,227),(199,184)],color='#93ad78',status='starter_slice'),
 dict(id='dong_vuc',name='ĐÔNG VỰC',desc='Rừng núi · bến cảng · linh mạch',center=(423,178),polygon=[(346,137),(410,122),(600,100),(600,400),(400,400),(370,275),(341,226),(355,177)],color='#638e78',status='planned'),
 dict(id='nam_moc',name='NAM MỘC VỰC',desc='Dược lâm · yêu thú · đầm lầy',center=(275,288),polygon=[(209,227),(256,244),(307,257),(341,226),(370,275),(400,400),(165,400),(183,263)],color='#56926e',status='planned'),
 dict(id='dong_hai',name='ĐÔNG HẢI',desc='Hải đảo · linh mạch biển · bí cảnh',center=(546,239),polygon=[(485,0),(600,0),(600,400),(485,400)],color='#376878',status='planned')]
mountains=[dict(id='thien_son',name='THIÊN SƠN',points=[(142,101),(178,105),(215,112),(249,102),(275,113),(305,104),(336,116),(363,108),(392,114)],height=1.0),dict(id='van_nhan',name='VẠN NHẪN SƠN',points=[(212,130),(200,150),(196,173),(201,195),(207,220),(192,242),(181,264)],height=.8),dict(id='thanh_van',name='THANH VÂN SƠN',points=[(333,146),(348,159),(351,186),(343,212),(354,232),(368,251)],height=.7),dict(id='nam_linh',name='NAM LINH SƠN',points=[(178,280),(210,278),(241,285),(265,273),(294,281),(314,272),(343,281),(363,283)],height=.78)]
rivers=[dict(id='thien_ha',name='Thiên Hà',points=[(258,113),(252,128),(261,140),(247,158),(260,173),(250,188),(266,207),(291,214),(315,221),(338,232),(362,239),(385,235),(411,244),(437,249)]),dict(id='thanh_khe',name='Thanh Khê',points=[(344,165),(330,176),(319,183),(309,191),(292,203),(280,210),(266,207)]),dict(id='nam_giang',name='Nam Giang',points=[(292,283),(281,298),(289,310),(275,327),(287,350),(283,362)]),dict(id='bac_giang',name='Hàn Giang',points=[(306,104),(320,87),(312,72),(323,52),(317,46)])]
places=[
 ('han_nguyet','Hàn Nguyệt Thành','bac_han','city',(260,64),'Hàn Nguyệt Quốc'),('bac_ly','Bắc Ly Thành','bac_han','city',(362,85),'Bắc Ly Quốc'),
 ('tay_luong','Tây Lương Thành','tay_hoang','city',(119,157),'Tây Lương Quốc'),('hoa_mac','Hỏa Mạc Thành','tay_hoang','city',(143,235),'Hỏa Mạc Quốc'),
 ('co_khu','Cổ Sa Khư','tay_hoang','forbidden',(98,201),None),('thien_do','Thiên Đô','trung_chau','capital',(259,153),'Đại Chu Quốc'),
 ('van_lac','Vân Lạc Thành','trung_chau','city',(286,187),'Đại Chu Quốc'),('thanh_ha','Thanh Hà Trấn','trung_chau','town',(305,197),'Đại Chu Quốc'),('thanh_khe_thon','Thanh Khê Thôn','trung_chau','village',(315,205),'Đại Chu Quốc'),
 ('thien_kiem','Thiên Kiếm Sơn','trung_chau','sect',(228,140),None),('dong_lang','Đông Lăng Thành','dong_vuc','city',(422,143),'Đông Lăng Quốc'),('hai_mon','Hải Môn Cảng','dong_vuc','port',(449,216),'Đông Lăng Quốc'),
 ('van_yeu','Vạn Yêu Lâm','nam_moc','forbidden',(240,293),None),('nam_chieu','Nam Chiếu Thành','nam_moc','city',(311,316),'Nam Chiếu Quốc'),('linh_duoc','Linh Dược Cốc','nam_moc','sect',(348,294),None),
 ('hai_lam','Hải Lam Thành','dong_hai','city',(553,185),'Hải Lam Quốc'),('tinh_dao','Tinh Lạc Đảo','dong_hai','forbidden',(519,230),None),('vo_tan','Vô Tận Hải Nhãn','dong_hai','forbidden',(568,264),None),
 ('phong_tuyet','Phong Tuyết Cấm Địa','bac_han','forbidden',(206,82),None)]
roads=[['tay_luong','thien_do','van_lac','thanh_ha','thanh_khe_thon'],['han_nguyet','thien_do'],['van_lac','dong_lang','hai_mon'],['hoa_mac','tay_luong'],['van_lac','nam_chieu'],['hai_mon','hai_lam']]
# Raster geometry is authoritative for the overview. Export source coords in world units.
maskimg=Image.new('L',(W,H)); d=ImageDraw.Draw(maskimg); d.polygon(land[0],fill=1)
for p in land[1:]: d.polygon(p,fill=1)
mask=np.array(maskimg)>0
labels=np.zeros((H,W),dtype=np.uint8)
for i,reg in enumerate(regions[:5],1):
 m=Image.new('L',(W,H));ImageDraw.Draw(m).polygon(reg['polygon'],fill=1); labels[np.array(m)>0]=i
# East islands exact ownership; western/southern outlying islands are reserved, not any country.
for n,p in enumerate(land[1:],1):
 m=Image.new('L',(W,H));ImageDraw.Draw(m).polygon(p,fill=1); labels[np.array(m)>0]=6 if n not in [7,8,9] else 7
labels[~mask]=0
# Fill any tiny gaps with nearest already assigned land pixel; actual source polygons meet at boundaries.
missing=mask&(labels==0)
if missing.any():
 _,ix=distance_transform_edt(labels==0,return_indices=True); labels[missing]=labels[ix[0][missing],ix[1][missing]]
# Distinct terrain based on coherent elevation and the mountain ridges.
Y,X=np.mgrid[:H,:W]
noise=gaussian_filter(rng.normal(size=(H,W)),3);noise/=max(noise.std(),.001)
noise2=gaussian_filter(rng.normal(size=(H,W)),12);noise2/=max(noise2.std(),.001)
height=.12+.12*noise2+.04*noise
for m in mountains:
 for x,y in m['points']:
  height+=.21*m['height']*np.exp(-((X-x)**2+(Y-y)**2)/(2*12**2))
shore=distance_transform_edt(mask); oceanDist=distance_transform_edt(~mask)
water=np.zeros((H,W,3),dtype=np.float32);water[:]=[33,67,82];water+=(np.clip(15-oceanDist,0,15)[...,None]/15)*[23,34,31];water+=(noise*.7)[...,None]*[2,3,3]
base=np.array([[0,0,0],[169,193,185],[185,150,91],[139,162,105],[94,143,114],[78,137,99],[100,145,119],[127,145,120]],float)
landrgb=base[labels]+np.clip(noise*6+noise2*5, -15,15)[...,None]
shade=np.gradient(height,axis=1)*-220+np.gradient(height,axis=0)*-160
landrgb+=np.clip(shade,-17,17)[...,None]
rock=np.array([109,114,105]); snow=np.array([210,218,205]); blend=np.clip((height-.34)*1.7,0,.82)
landrgb=landrgb*(1-blend[...,None])+rock*blend[...,None]
snowblend=np.clip((height-.60)*1.7,0,.92)
landrgb=landrgb*(1-snowblend[...,None])+snow*snowblend[...,None]
beach=(shore<2.1)&mask;landrgb[beach]=[200,180,124]
coast=(shore<1.01)&mask;landrgb[coast]=[149,144,99]
arr=np.where(mask[...,None],landrgb,water).clip(0,255).astype('uint8')
img=Image.fromarray(arr,'RGB'); draw=ImageDraw.Draw(img)
# Texture marks for forests/deserts/plains; purposeful, not dense noise.
for y in range(5,H-5,4):
 for x in range(5,W-5,4):
  xx=x+random.randrange(0,3); yy=y+random.randrange(0,3); reg=int(labels[yy,xx])
  if not reg or height[yy,xx]>.40 or shore[yy,xx]<3: continue
  if reg in (4,5,6) and random.random() < (.25 if reg==5 else .17):
   draw.polygon([(xx,yy-3),(xx-2,yy+1),(xx+2,yy+1)],fill=(42,85,59));draw.line((xx,yy,xx,yy+2),fill=(69,74,49));draw.point((xx,yy-2),fill=(123,168,97))
  elif reg==2 and random.random()<.10:
   draw.line((xx-2,yy,xx,yy,xx+2,yy-1),fill=(158,121,71));draw.point((xx,yy-1),fill=(220,183,110))
  elif reg in (1,3) and random.random()<.10:
   draw.point((xx,yy),fill=(201,200,141) if reg==3 else (211,223,215));draw.point((xx+1,yy+1),fill=(111,147,106) if reg==3 else (142,171,169))
# Dashed geographic boundaries (not political ownership); derived from raster labels.
border=((labels!=np.roll(labels,1,axis=0)) | (labels!=np.roll(labels,1,axis=1))) & mask & (shore>2)
for y,x in zip(*np.nonzero(border)):
 if (x+y)%7<3: draw.point((x,y),fill=(220,216,166))
# Mountain sprites cluster on ridges, pixel silhouettes.
for m in mountains:
 for a,b in zip(m['points'],m['points'][1:]):
  length=math.dist(a,b)
  for t in np.linspace(0,1,max(2,int(length/8)),endpoint=False):
   x=round(a[0]+(b[0]-a[0])*t)+random.randint(-3,3); y=round(a[1]+(b[1]-a[1])*t)+random.randint(-3,3)
   if not mask[y,x]:continue
   h=random.randint(4,8);w=random.randint(4,6)
   draw.polygon([(x-w,y+3),(x,y-h),(x+w,y+3)],fill=(64,79,78));draw.polygon([(x-w+1,y+2),(x,y-h+1),(x,y+2)],fill=(129,141,135));draw.polygon([(x-2,y-h+3),(x,y-h),(x+3,y-h+4),(x+1,y-h+3),(x,y-h+4),(x-1,y-h+3)],fill=(213,221,211))
# River lines go from highlands to coast. Blue shadow then highlight.
for r in rivers:
 pts=r['points'];draw.line(pts,fill=(42,89,112),width=3,joint='curve');draw.line(pts,fill=(99,161,164),width=1,joint='curve')
# Small wave glyphs across large water without filling the map with decoration.
for y in range(20,H-10,15):
 for x in range(15,W-10,20):
  xx=x+random.randrange(-4,5); yy=y+random.randrange(-5,6)
  if oceanDist[yy,xx]>12 and random.random()<.26: draw.line((xx-3,yy,xx-1,yy-1,xx+1,yy,xx+3,yy-1),fill=(55,91,102),width=1)
# Render to final 2x pixel art; add highly readable map typography and symbols separate from terrain.
WW,HH=1700,1060; OX,OY=54,134; S=2
out=Image.new('RGB',(WW,HH),(20,33,39));out.paste(img.resize((W*S,H*S),Image.Resampling.NEAREST),(OX,OY)); D=ImageDraw.Draw(out)
fontp='/usr/share/fonts/truetype/noto/'
def f(s,b=False,serif=False): return ImageFont.truetype(fontp+('NotoSerif' if serif else 'NotoSans')+('-Bold.ttf' if b else '-Regular.ttf'),s)
ink='#f3e8ce'; muted='#a2b2ad'; gold='#e0c48b'; dark='#18292e'
def txt(x,y,t,size=19,color=ink,b=False,serif=False,anchor=None,stroke=0,outline='#26352f'):
 D.text((x,y),t,font=f(size,b,serif),fill=color,anchor=anchor,stroke_width=stroke,stroke_fill=outline)
def at(p):return OX+p[0]*S,OY+p[1]*S
# Border and title
D.rounded_rectangle((28,25,1672,1034),radius=12,outline='#957e53',width=2);D.rectangle((OX-3,OY-3,OX+W*S+3,OY+H*S+3),outline='#cfb47f',width=2)
txt(54,40,'NHÂN GIỚI',46,gold,True,True);txt(56,99,'ĐẠI BẢN ĐỒ THẾ GIỚI TU CHÂN  /  WORLD BLUEPRINT 01',17,muted,True);txt(1236,50,'1W   //   TU TIÊN SANDBOX',17,gold,True,anchor='ra')
# dotted major trade routes, visible but quiet; no pathfinding guaranteed at this scale
byid={p[0]:p for p in places}
for path in roads:
 for p,q in zip(path,path[1:]):
  a,b=byid[p][4],byid[q][4]; a=at(a);b=at(b);dist=math.dist(a,b)
  for k in range(0,int(dist),11):
   t=k/dist; x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t
   D.ellipse((x-1,y-1,x+1,y+1),fill='#e6c778')
# Region label placements designed with room around landmarks, map-space coordinates
placements={'bac_han':(330,57),'tay_hoang':(128,125),'trung_chau':(276,137),'dong_vuc':(420,181),'nam_moc':(280,262),'dong_hai':(544,118)}
for r in regions:
 x,y=at(placements[r['id']]);txt(x,y,r['name'],20,'#f6e7c4',True,True,anchor='mm',stroke=2,outline='#31443b' if r['id']!='dong_hai' else '#214555')
# named wilderness and geography labels
for name,p in [('THIÊN SƠN',(307,114)),('VẠN NHẪN SƠN',(166,192)),('THANH VÂN SƠN',(379,205)),('NAM LINH SƠN',(275,279)),('TÂY HẢI',(36,211)),('NAM HẢI',(301,383))]:
 x,y=at(p);txt(x,y,name,12,'#d9e0ce',True,anchor='mm',stroke=1,outline='#415e57')
# City labels. Exact position stored in JSON; no label for town because three local locations are shown in sidebar.
label_offsets={ 'han_nguyet':(-8,-12),'bac_ly':(8,1),'tay_luong':(0,-13),'hoa_mac':(0,9),'co_khu':(0,-10),'thien_do':(0,10),'van_lac':(-7,-12),'thanh_khe_thon':(9,12),'thien_kiem':(-6,-10),'dong_lang':(4,10),'hai_mon':(9,1),'van_yeu':(-10,10),'nam_chieu':(1,10),'linh_duoc':(8,-9),'hai_lam':(0,10),'tinh_dao':(0,9),'vo_tan':(0,9),'phong_tuyet':(-5,-12)}
def symbol(x,y,kind):
 if kind in ('capital','city','port'):
  r=6 if kind=='capital' else 4;D.rectangle((x-r-1,y-r-1,x+r+1,y+r+1),fill='#273c40');D.rectangle((x-r,y-r,x+r,y+r),fill='#ead39b',outline='#a27842',width=1)
  if kind=='capital': D.polygon([(x-8,y-5),(x,y-12),(x+8,y-5)],fill='#f7e9bb',outline='#24363b')
 elif kind=='sect':D.polygon([(x,y-7),(x+7,y),(x,y+7),(x-7,y)],fill='#a9e1bc',outline='#294b4a',width=2)
 elif kind=='forbidden':D.polygon([(x,y-7),(x+7,y+5),(x-7,y+5)],fill='#d68d75',outline='#593d36',width=2)
 elif kind=='town':D.ellipse((x-3,y-3,x+3,y+3),fill='#cdbb94',outline='#26372f')
 else:
  D.ellipse((x-10,y-10,x+10,y+10),outline='#ffdd80',width=2);D.ellipse((x-4,y-4,x+4,y+4),fill='#fff4c6',outline='#54452e')
for pid,name,rid,kind,p,country in places:
 x,y=at(p);symbol(x,y,kind)
 if pid=='thanh_ha':continue
 dx,dy=label_offsets.get(pid,(0,10)); lx=x+dx*S;ly=y+dy*S
 txt(lx,ly,name,14,'#ffe4a3' if pid=='thanh_khe_thon' else '#fff2d6',pid=='thanh_khe_thon',anchor='mm',stroke=2,outline='#2d4035')
# Compass rose and coordinate marks
cx,cy=OX+55,OY+62
D.polygon([(cx,cy-29),(cx+7,cy+5),(cx,cy),(cx-7,cy+5)],fill=gold);D.line((cx-20,cy,cx+20,cy),fill='#8ea59f',width=2);txt(cx,cy-42,'B',16,gold,True,anchor='mm')
for k in range(0,7):
 x=OX+200*k; D.line((x,OY+H*S+4,x,OY+H*S+11),fill=gold,width=1);txt(x,OY+H*S+17,f'{k*2000:,}'.replace(',','.'),13,muted,anchor='mt')
for k in range(0,5):
 y=OY+200*k;D.line((OX-11,y,OX-4,y),fill=gold,width=1);txt(OX-16,y,str(k*2000),12,muted,anchor='rm')
# Sidebar
L=1284;R=1646;top=OY
D.rounded_rectangle((L,top,R,934),radius=9,fill='#263e43',outline='#52675d',width=1);txt(L+22,top+24,'6 ĐẠI VỰC',23,gold,True,True);txt(L+22,top+60,'Khóa địa lý, mở nội dung dần.',16,muted)
for i,r in enumerate(regions):
 y=top+100+i*66; D.rounded_rectangle((L+22,y+3,L+46,y+27),radius=3,fill=r['color']);txt(L+58,y,r['name'],16,ink,True);txt(L+58,y+26,r['desc'],13,muted)
y=top+505;D.line((L+22,y,R-22,y),fill='#586f63',width=1);txt(L+22,y+15,'KHU VỰC KHỞI ĐẦU',18,gold,True)
for i,line in enumerate(['Trung Châu · Đại Chu Quốc','Vân Lạc Thành (phủ/huyện)','Thanh Hà Trấn','Thanh Khê Thôn  /  Spawn']):
 txt(L+25+i*7,y+51+i*25,line,15,'#ffe5a6' if i==3 else ink,i==3)
y+=166;D.line((L+22,y,R-22,y),fill='#586f63',width=1)
for i,(kind,label) in enumerate([('city','Thành / cảng'),('sect','Tông môn'),('forbidden','Cấm địa'),('village','Điểm xuất phát')]):
 xx=L+34+(i%2)*160; yy=y+30+(i//2)*32;symbol(xx,yy,kind);txt(xx+16,yy,label,13,muted,anchor='lm')
txt(54,984,'Hệ tọa độ 0–12.000 × 0–8.000  ·  Biên giới địa lý ≠ lãnh thổ phe phái  ·  Mở rộng theo vùng / zone / chunk',17,muted)
txt(1645,984,'V0.1 / DỰ THẢO',16,gold,True,anchor='ra')
out.save(ROOT/'nhan-gioi-v0.png')
# Convert the low-resolution display coordinates into global macro units.
def xy(p):return [p[0]*SCALE,p[1]*SCALE]
world={'schema_version':1,'id':'nhan_gioi','name':'Nhân Giới','map_version':'0.1','coordinate_system':{'origin':'northwest','x_east':True,'y_south':True,'bounds':[0,0,W*SCALE,H*SCALE],'overview_unit':'macro world unit; gameplay tile scale not yet locked','allow_future_expansion':True,'coordinates_are_stable_after_approval':True},'seed':seed,'continent':{'id':'thien_nguyen_dai_luc','name':'Thiên Nguyên Đại Lục','coastline':[xy(p) for p in land[0]]},'islands':[{'id':f'island_{i:02d}','polygon':[xy(p) for p in poly],'region_id':'reserved' if i in [7,8,9] else 'dong_hai','content_status':'reserved'} for i,poly in enumerate(land[1:],1)],'regions':[{**r,'center':xy(r['center']),'polygon':[xy(p) for p in r['polygon']]} for r in regions], 'mountain_ranges':[{**r,'points':[xy(p) for p in r['points']]} for r in mountains],'rivers':[{**r,'points':[xy(p) for p in r['points']]} for r in rivers],'locations':[{'id':pid,'name':name,'region_id':rid,'type':kind,'world_position':xy(p),'starting_faction':country,'content_status':'mvp' if pid=='thanh_khe_thon' else 'planned',**({'parent_id':'thanh_ha'} if pid=='thanh_khe_thon' else {'parent_id':'van_lac'} if pid=='thanh_ha' else {})} for pid,name,rid,kind,p,country in places],'proposed_trade_routes':roads,'spawn':{'location_id':'thanh_khe_thon','world_position':xy(byid['thanh_khe_thon'][4]),'hierarchy':['nhan_gioi','thien_nguyen_dai_luc','trung_chau','Đại Chu Quốc','van_lac','thanh_ha','thanh_khe_thon']},'politics':'Faction borders are not fixed in geography. Named starting factions are provisional.','expansion_contract':['Keep world origin, existing entity IDs and geographic anchors stable after approval.','Add local maps/chunks by stable parent ID. Do not infer every macro point is playable.','Update mutable faction ownership as separate state.','Add offshore and distant/cross-realm maps without rewriting existing coordinates.','Altitude is a separate gameplay dimension, shared WASD input for walking and flight; access requirements by travel mode.']}
(ROOT/'world-layout.json').write_text(json.dumps(world,ensure_ascii=False,indent=2),encoding='utf-8')
# Verify every location is on land and strictly within the world bounds.
for pid,name,rid,kind,(x,y),country in places:
 assert mask[y,x], (pid,'not land')
 assert labels[y,x] == next(i+1 for i,r in enumerate(regions) if r['id']==rid), (pid, labels[y,x],rid)
assert len(set(p[0] for p in places))==len(places)
assert all(x in byid for route in roads for x in route)
print(f'Validated {len(places)} locations, {len(regions)} regions, {len(land)-1} islands and {len(rivers)} rivers.')
