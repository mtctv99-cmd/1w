#!/usr/bin/env python3
"""Actual native HTTP migration of genuine Alpha 0.24.3 and 0.25 saves.
Usage: python verify-native-migration.py NATIVE_BINARY V0_FIXTURE V1_FIXTURE
"""
import json,subprocess,os,sys,time,socket,urllib.request,tempfile,hashlib
from pathlib import Path
binary=Path(sys.argv[1]).resolve()
for version,fixture in enumerate(sys.argv[2:]):
 raw=Path(fixture).read_bytes();old=json.loads(raw);assert old.get('inventory_revision',0)==version
 with tempfile.TemporaryDirectory() as d:
    d=Path(d); path=d/'save.json'; path.write_bytes(raw)
    revs=range(version+1,3)
    eqrevs=range(old['player'].get('equipment_layout_version',0)+1,3)
    for rev in revs:(d/f'save.pre-inventory-v{rev}.bak').write_bytes(b'different prior backup')
    for rev in eqrevs:(d/f'save.pre-equipment-v{rev}.bak').write_bytes(b'different prior backup')
    env={**os.environ,'GAME_SAVE_PATH':str(path)}
    with socket.socket() as s:s.bind(('127.0.0.1',0)); port=s.getsockname()[1]
    def call(route,body=None):
      req=urllib.request.Request(f'http://127.0.0.1:{port}'+route,data=json.dumps(body).encode() if body is not None else None,headers={'Content-Type':'application/json'})
      return json.load(urllib.request.urlopen(req,timeout=3))
    p=subprocess.Popen([str(binary),'--port',str(port)],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    try:
      for _ in range(160):
        try:state=call('/api/state');break
        except OSError:
          assert p.poll() is None,p.stdout.read()
          time.sleep(.05)
      else:raise RuntimeError('actual native startup failed')
      assert state['player']['equipment_layout_version']==2
      for k in ['inventory','spirit_stones']:
        assert state['player'][k]==old['player'][k],k
      if version==1:
        for k in ['equipment_instances','equipped_weapon','weapons','appearance','learned_skills','skill_mastery','technique_mastery','profession_xp','traversal']:assert state['player'][k]==old['player'][k],k
      if version==1:assert state['player']['gear_slots']==old['player']['gear_slots']
      assert state['storage']['capacity_revision']==2
      assert state['storage']['used_weight_grams'] >= 5*state['player']['spirit_stones']
      if version==0:assert not any(state['player']['gear_slots'].get(x) for x in ['left_wrist_wrap','right_wrist_wrap','left_bracelet','right_bracelet'])
      for label,rs in [('inventory',revs),('equipment',eqrevs)]:
        for rev in rs:
          assert (d/f'save.pre-{label}-v{rev}.bak').read_bytes()==b'different prior backup'
          assert (d/f'save.pre-{label}-v{rev}-1.bak').read_bytes()==raw
      if version==1:assert not (d/'save.pre-inventory-v1.bak').exists()
      assert call('/api/command',{'type':'save'})['ok']
    finally:p.terminate();p.wait(timeout=10)
    assert json.loads(path.read_bytes())['inventory_revision']==2
    for label,rs in [('inventory',revs),('equipment',eqrevs)]:
      for rev in rs:assert (d/f'save.pre-{label}-v{rev}-1.bak').read_bytes()==raw
    # Future schema must reject and preserve original raw bytes.
    bad=json.dumps({**old,'inventory_revision':3}).encode()
    path.write_bytes(bad)
    stopped=subprocess.run([str(binary),'--port','0'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
    assert stopped.returncode!=0 and path.read_bytes()==bad
    # An exhausted second backup must fail before original save is overwritten.
    path.write_bytes(raw)
    for i in range(100):
      suffix='' if i==0 else f'-{i}'
      (d/f'save.pre-inventory-v2{suffix}.bak').write_bytes(b'occupied')
    stopped=subprocess.run([str(binary),'--port','0'],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
    assert stopped.returncode!=0 and path.read_bytes()==raw
    print('PASS actual native v'+str(version)+'→2 exact raw backup(s), occupied suffix, durable rev2, future3 and exhausted backup failclosed',hashlib.sha256(raw).hexdigest())
