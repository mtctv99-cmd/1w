#!/usr/bin/env python3
"""Actual native process must exit before writing a malformed/future-revision save."""
import json,tempfile,subprocess,os,sys
from pathlib import Path
binary=Path(sys.argv[1]).resolve();old=Path(sys.argv[2]);actual=old.read_bytes();legacy=json.loads(actual)
assert legacy.get('village_layout_revision',0)==0 and legacy['player']['technique_mastery_version']>0,'use actual post-Alpha0.2 pre-layout-v1 save'
assert legacy['world_id']=='thanh_khe_thon','use actual legacy town save'
invalid_position=json.loads(actual);invalid_position['world_id']='thanh_khe_thon';invalid_position['player']['x']=264;invalid_position['player']['y']=83
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'save.json'
 for damaged in [b'{broken',json.dumps({**legacy,'village_layout_revision':999}).encode(),json.dumps(invalid_position).encode()]:
  p.write_bytes(damaged);r=subprocess.run([str(binary),'--port','0'],env={**os.environ,'GAME_SAVE_PATH':str(p)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30);assert r.returncode!=0,r.stdout.decode();assert p.read_bytes()==damaged;assert 'giữ nguyên' in r.stdout.decode(),r.stdout.decode()
print('PASS actual native rejects malformed/future revision/invalid legacy position before server/autosave; exact original bytes retained.')
