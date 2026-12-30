#!/usr/bin/env python3
"""Actual compact village interiors; explicit fixture positions, stable IDs.
Exterior coordinates sourced from approved survey, not invented in this file.
"""
from pathlib import Path
import json
R=Path(__file__).resolve().parents[1];LEGACY=json.loads((R/'content/migrations/legacy_village_v0.json').read_text())['scenes']
PLAN=json.loads((R/'world/geography/village-scale-layout-candidate.json').read_text())
B={b['id']:b for b in PLAN['buildings']}
# Approved QA return correction keeps public entrance within real F reach.
for k,v in {'tea':[486,230],'apothecary':[698,230],'forge':[894,196]}.items():B[k]['proposed_return']=v
OUT=R/'content';OUT.mkdir(exist_ok=True)
migration={}
def save(room,props,pois,anchors=None,shape=None,spawn=None):
 old=LEGACY[room]['world'];d=json.loads(json.dumps(old))
 b=B[d['interior']['building_id']]
 d['width'],d['height']=shape[:2] if shape else b['target_ground_room_extent']
 d['interior']['floor_bounds']=shape[2] if shape else b['target_ground_room_bounds']
 d['spawn']=spawn or b['target_ground_spawn_candidate']
 assert set(props)=={p['id'] for p in d['props']},(room,props)
 assert set(pois)=={p['id'] for p in d['pois']},(room,pois)
 for p in d['props']:
  x,y,w=props[p['id']];p.update(x=x,y=y,art_width=w)
  # Reflowed fixtures keep native visual width; conservative footprint must
  # not extend invisibly beyond the authored sprite silhouette.
  if p.get('block_size'):p['block_size'][0]=min(p['block_size'][0],w-4)
 for p in d['pois']:
  xy,*target=pois[p['id']];p['x'],p['y']=xy
  if p['kind']=='door':p['target_spawn']=b['proposed_return']
  elif target:p['target_spawn']=target[0]
 if anchors:
  for k,v in anchors.items():d['interior'][k]=v
 migration[room]={'old_floor':old['interior']['floor_bounds'],'new_floor':d['interior']['floor_bounds'],'old_spawn':old['spawn'],'new_spawn':d['spawn'],'stable_building_id':b['id'],'floor':d['interior']['floor']}
 (OUT/(room+'.json')).write_text(json.dumps(d,ensure_ascii=False,indent=2)+'\n')
def positions(prefix,p):return {prefix+k:v for k,v in p.items()}
for letter in 'acf':
 house='home_'+letter;room='thanh_khe_'+house+'_ground';p=positions(house+'_',{
  'bed':(44,79,40),'shelf':(80,46,30),'hearth':(120,49,38),
  'table':(111,87,38),'chair':(134,88,19),'chest':(40,115,30),
  'threshold':(80,127,36),'entry_rug':(80,119,36)})
 old=LEGACY[room]['world']
 a={'household_anchor':[80,104]}
 if old['interior'].get('resident_anchors'):a['resident_anchors']={k:[80,104] for k in old['interior']['resident_anchors']}
 # Mirror the compact cottage footprint for actual distinct household
 # layouts. This does not change doors or occupant identities.
 rest=[44,99]
 if letter in 'cf':
  for key,(xx,yy,ww) in list(p.items()):p[key]=(160-xx,yy,ww)
  rest=[116,99]
 save(room,p,{house+'_bed_rest':(rest,),house+'_exit':([80,121],)},a)
for letter in 'be':
 house='home_'+letter; room='thanh_khe_'+house+'_ground'
 p=positions(house+'_',{'bed_left':(43,96,40),'bed_right':(149,96,40),
  'shelf':(43,43,30),'table':(96,83,40),'rug':(96,116,48),
  'threshold':(96,143,36),'entry_rug':(96,136,36)})
 p[house+('_cradle' if letter=='b' else '_hearth')]=(96,48,34 if letter=='b' else 40)
 p[house+('_herb_storage' if letter=='b' else '_chest')]=(43,133,30)
 old=LEGACY[room]['world'];ids=list(old['interior']['resident_anchors'])
 a={'household_anchor':[96,120],'resident_anchors':{k:q for k,q in zip(ids,[[64,119],[128,119],[128,119] if letter=='b' else [96,120]])}}
 save(room,p,{house+'_bed_left_rest':([43,118],),house+'_bed_right_rest':([149,118],),house+'_exit':([96,137],)},a,spawn=[96,128])
save('thanh_khe_home_d_ground',{'home_bed':(44,79,44),'home_hearth':(111,49,38),'home_table':(111,94,38),'home_rug':(80,118,44),'home_door_threshold':(80,127,36),'home_shelf':(43,46,32)},
 {'home_exit':([80,121],),'home_guest_bed':([44,103],)})
save('thanh_khe_sect_shrine_ground',{'shrine_shelf_left':(36,57,32),'shrine_shelf_right':(124,57,32),'shrine_rug':(80,91,60),'shrine_candle_left':(47,84,16),'shrine_candle_right':(113,84,16),'sect_shrine_threshold':(80,127,36),'sect_shrine_entry_rug':(80,119,36)},
 {'shrine_inner_altar':([80,55],),'sect_shrine_exit':([80,121],)})
save('thanh_khe_apothecary_ground',{
 'apoth_medicine':(40,55,44),'apoth_drying_rack':(96,50,40),'apoth_ingredients':(150,52,34),'apoth_mortar':(145,88,44),
 'apoth_table':(48,98,44),'apoth_sacks':(42,138,30),'apothecary_threshold':(96,159,36),'apothecary_entry_rug':(96,151,40)},
 {'apothecary_bench':([145,116],),'apothecary_exit':([96,153],)},
 {'work_anchor':[145,111],'customer_anchor':[112,116]})
save('thanh_khe_forge_ground',{
 'forge_indoor_hearth':(148,55,46),'forge_tool_rack':(96,50,36),'forge_ores':(40,56,42),'forge_anvil':(148,90,39),
 'forge_workbench':(76,100,56),'forge_indoor_sacks':(40,138,30),'forge_threshold':(96,159,36),'forge_entry_rug':(96,151,40)},
 {'forge_workbench_service':([76,125],),'forge_exit':([96,153],)},
 {'work_anchor':[148,113],'customer_anchor':[108,128]})
save('thanh_khe_tea_ground',{
 'tea_counter':(54,78,50),'tea_shelf':(54,48,34),'tea_table_a':(62,132,48),'tea_chair_a':(30,132,20),
 'tea_table_b':(158,135,48),'tea_chair_b':(190,135,20),'tea_rug':(112,176,56),'tea_stairs_0':(176,65,56),'tea_entry_threshold':(112,191,36)},
 {'tea_exit':([112,185],),'tea_stair_up':([176,89],[176,109]),'tea_innkeeper':([54,104],)})
save('thanh_khe_tea_second',{
 'tea_stairs_down_1':(176,65,54),'tea_stairs_up_1':(48,65,54),'tea_bed_1':(58,152,54),
 'tea_bed_2':(166,152,54),'tea_rug_1':(112,112,56),'tea_chest_1':(112,52,36)},
 {'tea_stair_down':([176,89],[176,109]),'tea_stair_attic':([48,89],[48,108]),'tea_guest_bed_a':([58,115],),'tea_guest_bed_b':([166,115],)},
 shape=[224,224,[16,32,192,160]],spawn=[176,109])
save('thanh_khe_tea_attic',{
 'tea_stairs_down_2':(48,65,54),'tea_attic_shelf_a':(104,55,40),'tea_attic_shelf_b':(151,58,40),
 'tea_attic_chest_a':(112,125,44),'tea_attic_chest_b':(151,125,36),'tea_attic_rug':(60,126,44)},
 {'tea_attic_down':([48,89],[48,109])},shape=[192,176,[16,32,160,112]],spawn=[48,108])
(R/'world/room-migration-contract.json').write_text(json.dumps({'schema_version':1,'layout_revision':'thanh_khe_proportions_v2','rooms':migration,'exterior_returns':{b['id']:{'door':b['proposed_door'],'return':b['proposed_return']} for b in B.values()}},ensure_ascii=False,indent=2)+'\n')
print('Authored',len(migration),'existing rooms; stable IDs and actual services retained.')
