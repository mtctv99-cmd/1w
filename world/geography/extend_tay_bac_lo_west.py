"""Add the new contiguous walk seam to the previously approved West scene.
Only the additive road, trail metadata and inactive-until-registered guide POI
are permitted. Re-running is idempotent; all former objects remain exact.
"""
from pathlib import Path
import argparse,copy,json
ROOT=Path(__file__).resolve().parents[2]
DESIGN=ROOT/'world/geography/thanh_ha_tran-elevation-design.json'
TARGET=ROOT/'content/tay_bac_lo.json'
D=json.loads(DESIGN.read_text()); S=D['east_seam']
ROAD=dict(zip(('x','y','w','h'), S['old_road_extension']),kind='dirt')
TRAIL={'id':'tay_bac_west_extension','kind':'dirt','width':30,'points':[[64,96],[0,96]]}
POI={'id':S['old_gate'],'name':'Đường đến Thanh Hà Trấn','kind':'gate','x':S['old_gate_px'][0],'y':S['old_gate_px'][1],
     'description':'Tiếp tục đi bộ về Thanh Hà Trấn. Không cần dùng tương tác để qua ngoại cảnh.',
     'target_world':D['zone_id'],'target_spawn':S['new_target_spawn_px']}

def patch(source):
    old=copy.deepcopy(source)
    assert old['id']==S['east_zone_id']
    for container,item in ((old['paths'],ROAD),(old['landscape']['trail_graph'],TRAIL),(old['pois'],POI)):
        if item not in container:
            assert not item.get('id') or all(row.get('id')!=item['id'] for row in container),'unexpected existing id'
            container.append(item)
    return old

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
    original=json.loads(TARGET.read_text());extended=patch(original)
    if a.check:assert original==extended,'missing contiguous road/guide metadata'
    else:TARGET.write_text(json.dumps(extended,ensure_ascii=False,indent=2)+'\n')
    print('PASS additive West road/trail/gate only; no movement or old height changes')
