#!/usr/bin/env python3
"""Actual native process must exit before writing a malformed/future-revision save."""
import json,tempfile,subprocess,os,sys
from pathlib import Path
binary=Path(sys.argv[1]).resolve();old=Path(sys.argv[2]);actual=old.read_bytes()
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'save.json'
 for damaged in [b'{broken',json.dumps({**json.loads(actual),'village_layout_revision':999}).encode()]:
  p.write_bytes(damaged);r=subprocess.run([str(binary),'--port','0'],env={**os.environ,'GAME_SAVE_PATH':str(p)},stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30);assert r.returncode!=0,r.stdout.decode();assert p.read_bytes()==damaged;assert 'giữ nguyên' in r.stdout.decode(),r.stdout.decode()
print('PASS actual native rejects malformed/future revision before server/autosave; exact original bytes retained.')
