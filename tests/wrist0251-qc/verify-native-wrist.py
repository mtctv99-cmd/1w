#!/usr/bin/env python3
"""Actual native HTTP equipment actions using genuine prior/updated WASM saves.
Usage: python verify-native-equipment.py NATIVE_BINARY PRIOR_FIXTURES_DIR EQUIPMENT_WASM_OUTPUT_DIR
"""
import json, subprocess, os, sys, time, socket, urllib.request, urllib.error, tempfile
from pathlib import Path
binary, prior, fixtures = map(Path, sys.argv[1:])
binary=binary.resolve()
def start(path):
    with socket.socket() as s:
        s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
    p=subprocess.Popen([str(binary),'--port',str(port)],env={**os.environ,'GAME_SAVE_PATH':str(path)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    def call(path,body=None):
        req=urllib.request.Request(f'http://127.0.0.1:{port}'+path,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json'})
        try:return json.load(urllib.request.urlopen(req,timeout=3))
        except urllib.error.HTTPError as e:
            assert e.code==422,e.code;return json.load(e)
    for _ in range(100):
        try: call('/api/state'); return p,call
        except OSError:
            assert p.poll() is None,p.stdout.read()
            time.sleep(.05)
    p.terminate();p.wait();raise RuntimeError('server not ready')
def close(p):p.terminate();p.wait(timeout=8)
def slots(s):return {x['id']:x for x in s['equipment']['slots']}
def command(c,typ,ok=True,**kw):
    r=c('/api/command',{'type':typ,**kw});assert r['ok']==ok,r.get('error');return r.get('state') or c('/api/state')
with tempfile.TemporaryDirectory() as d:
    path=Path(d)/'save.json';path.write_bytes((prior/'trader.json').read_bytes())
    p,c=start(path)
    try:
        s=c('/api/state');assert s['equipment']['near_trader'];assert s['storage']['used_slots']==1
        ids=[]
        for i in range(4):
            before={x['id'] for x in s['player']['equipment_instances']}
            s=command(c,'buy_gear',item_id='copper_ring')
            ids.extend(x['id'] for x in s['player']['equipment_instances'] if x['id'] not in before)
        assert len(set(ids))==4
        for i,slot in enumerate(['left_ring_1','left_ring_2','right_ring_1','right_ring_2']):
            s=command(c,'equip_gear',slot=slot,instance_id=ids[i]);assert slots(s)[slot]['instance_id']==ids[i]
        assert s['storage']['used_slots']==1
        for sl,item in [('left_wrist_wrap','cloth_wrist_wrap'),('right_wrist_wrap','cloth_wrist_wrap'),('left_bracelet','copper_bracelet'),('right_bracelet','copper_bracelet')]:
            oldids={x['id'] for x in s['player']['equipment_instances']}
            oldcoins=s['player']['spirit_stones']; oldmass=s['storage']['used_weight_grams']
            s=command(c,'buy_gear',item_id=item)
            assert s['player']['spirit_stones']==oldcoins-1
            assert s['storage']['used_weight_grams']==oldmass+(40 if item=='cloth_wrist_wrap' else 60)
            bought=next(x['id'] for x in s['player']['equipment_instances'] if x['id'] not in oldids)
            before=s['player']['gear_slots']
            s=command(c,'equip_gear',False,slot='left_ring_1',instance_id=bought);assert s['player']['gear_slots']==before
            s=command(c,'equip_gear',slot=sl,instance_id=bought);assert slots(s)[sl]['instance_id']==bought
        assert len(set(s['player']['gear_slots'].values()))==9
        before=s['player']['gear_slots'].copy()
        s=command(c,'equip_gear',False,slot='pet',instance_id=ids[0]);assert s['player']['gear_slots']==before
        s=command(c,'buy_gear',item_id='pet_rabbit')
        rabbit=next(x['id'] for x in s['player']['equipment_instances'] if x['item_id']=='pet_rabbit')
        s=command(c,'equip_gear',slot='pet',instance_id=rabbit);assert s['equipment']['pet']['instance_id']==rabbit
        gear=s['player']['gear_slots'];command(c,'save')
    finally:close(p)
    p,c=start(path)
    try:
        s=c('/api/state');assert s['player']['gear_slots']==gear;assert s['equipment']['pet']['instance_id']==rabbit
    finally:close(p)
    path.write_bytes((fixtures/'full-belt-return.json').read_bytes())
    p,c=start(path)
    try:
        s=c('/api/state');assert s['storage']['used_slots']==10;before=s['player'];used=s['storage']['used_weight_grams']
        # Native time advances concurrently; compare persistent equipment/inventory only.
        s=command(c,'unequip_gear',False,slot='belt')
        for key in ('gear_slots','equipment_instances','inventory','spirit_stones','storage'):assert s['player'][key]==before[key],key
        assert s['storage']['used_weight_grams']==used and s['storage']['used_slots']==10
    finally:close(p)
print('PASS actual native HTTP purchase/four unique ring + four wrist slots/invalid slot/follower, durable restart plus full belt atomic denial')
