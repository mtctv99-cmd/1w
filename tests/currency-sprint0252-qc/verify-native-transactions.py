#!/usr/bin/env python3
"""Actual native HTTP currency and sprint checks; genuine historical fixture."""
import json, subprocess, os, sys, time, socket, urllib.request, urllib.error, tempfile
from pathlib import Path
binary, trader, fresh=map(Path,sys.argv[1:]);binary=binary.resolve()
def start(path):
 with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
 p=subprocess.Popen([str(binary),'--port',str(port)],env={**os.environ,'GAME_SAVE_PATH':str(path)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
 def c(route,body=None):
  req=urllib.request.Request(f'http://127.0.0.1:{port}'+route,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json'})
  try:return json.load(urllib.request.urlopen(req,timeout=3))
  except urllib.error.HTTPError as err:assert err.code==422;return json.load(err)
 for i in range(100):
  try:c('/api/state');return p,c
  except OSError:
   assert p.poll() is None,p.stdout.read();time.sleep(.05)
 p.terminate();p.wait();raise RuntimeError('actual server startup failed')
def end(p):p.terminate();p.wait(timeout=8)
def command(c,ty,ok=True,**kw):
 r=c('/api/command',{'type':ty,**kw});assert r['ok']==ok,r.get('error');return r.get('state') or c('/api/state')
with tempfile.TemporaryDirectory() as d:
 path=Path(d)/'save.json';path.write_bytes(trader.read_bytes())
 p,c=start(path)
 try:
  s=c('/api/state');assert s['equipment']['near_trader'];assert s['storage']['used_slots']==2;assert s['storage']['used_weight_grams']==1310
  s=command(c,'drop_item',item_id='spirit_stone',quantity=3);drop=next(x for x in s['ground_loot'] if x['payload']['stacks'].get('spirit_stone')==3)['id']
  for i in range(8):s=command(c,'buy_gear',item_id='copper_ring')
  assert s['storage']['used_slots']==10 and s['player']['spirit_stones']==1
  offer=next(x for x in s['equipment']['offers'] if x['item_id']=='copper_ring')
  assert offer['can_buy']
  s=command(c,'buy_gear',item_id='copper_ring');assert s['storage']['used_slots']==10 and s['player']['spirit_stones']==0
  x=s['player']['inventory'];s=command(c,'pickup_loot',False,drop_id=drop);assert s['player']['inventory']==x and s['player']['spirit_stones']==0
  ring=next(x for x in s['player']['equipment_instances'] if x['item_id']=='copper_ring')
  s=command(c,'equip_gear',slot='left_ring_1',instance_id=ring['id']);assert s['storage']['used_slots']==9
  s=command(c,'pickup_loot',drop_id=drop);assert s['player']['spirit_stones']==3 and s['storage']['used_slots']==10
  command(c,'save')
 finally:end(p)
 p,c=start(path)
 try:
  s=c('/api/state');assert s['player']['spirit_stones']==3 and s['storage']['used_slots']==10
  assert s['player']['gear_slots']['left_ring_1']==ring['id'];assert 'spirit_stone' not in s['player']['inventory']
 finally:end(p)
 print('PASS real native HTTP full10 last-coin purchase, denied capacity pickup, equip frees cell, exact persisted scalar')
 path.write_bytes(fresh.read_bytes())
 p,c=start(path)
 try:
  s=c('/api/state');start_x=s['player']['x'];st=s['player']['stamina']
  command(c,'input',dx=1,dy=0,sprint=True)
  deadline=time.monotonic()+.4;moving=None
  while time.monotonic()<deadline:
   time.sleep(.03);a=c('/api/state')
   if a['sprint']['active'] and a['player']['x']>start_x+2: moving=a;break
  assert moving and moving['player']['stamina']<st
  assert abs(moving['sprint']['speed_multiplier']-1.45)<.001
  assert moving['sprint']['stamina_per_second']==8
  s=command(c,'input',dx=0,dy=0,sprint=False);assert not s['sprint']['active']
  command(c,'save')
 finally:end(p)
 saved=json.loads(path.read_bytes());assert 'sprint' not in saved and 'sprint' not in saved['player']
 print('PASS real native HTTP sprint intent causes actual motion/debit, release and no persistence')
