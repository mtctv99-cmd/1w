#!/usr/bin/env python3
"""Native process with two actual prior-engine gameplay saves. Never edit owner saves."""
import json,tempfile,subprocess,os,sys,time,socket,urllib.request
from pathlib import Path
binary=Path(sys.argv[1]).resolve()
fixtures=[Path(v) for v in sys.argv[2:]]
assert len(fixtures)==2
for fixture,expected_revision in zip(fixtures,(0,1)):
 raw=fixture.read_bytes(); prior=json.loads(raw); old_xp=prior["player"]["profession_xp"]
 assert prior.get("inventory_revision",0)==expected_revision and any(old_xp.values())
 with tempfile.TemporaryDirectory() as d:
  p=Path(d)/"save.json";p.write_bytes(raw)
  first=Path(d)/"save.pre-profession-v1.bak";first.write_bytes(b"unrelated existing backup")
  with socket.socket() as sock:sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
  env={**os.environ,"GAME_SAVE_PATH":str(p)}
  def request(path,body=None):
   return json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}{path}",data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json"}),timeout=3))
  proc=subprocess.Popen([str(binary),"--port",str(port)],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
  try:
   for _ in range(120):
    try:state=request("/api/state");break
    except OSError:
     assert proc.poll() is None,proc.stdout.read()
     time.sleep(.1)
   else:raise RuntimeError("native server did not start")
   assert state["player"]["inventory"]==prior["player"]["inventory"]
   assert state["player"]["equipment_instances"]==prior["player"]["equipment_instances"]
   assert state["player"]["profession_xp"]=={k:v for k,v in old_xp.items() if v>0}
   assert state["player"]["profession_learning_version"]==1
   backup=Path(d)/"save.pre-profession-v1-1.bak"
   assert first.read_bytes()==b"unrelated existing backup" and backup.read_bytes()==raw
   inventory_backup=Path(d)/"save.pre-inventory-v1.bak"
   if expected_revision==0:assert inventory_backup.read_bytes()==raw
   else:assert not inventory_backup.exists()
   assert request("/api/command",{"type":"save"})["ok"]
  finally:
   proc.terminate();proc.wait(timeout=10)
  upgraded=json.loads(p.read_bytes());assert upgraded["inventory_revision"]==1
  assert upgraded["player"]["inventory"]==prior["player"]["inventory"]
  assert upgraded["player"]["profession_learning_version"]==1
  assert backup.read_bytes()==raw
  # Only isolated corrupted-version fixture; demonstrate fail-closed file safety.
  prior["player"]["profession_learning_version"]=99
  damaged=json.dumps(prior).encode();p.write_bytes(damaged)
  stopped=subprocess.run([str(binary),"--port","0"],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
  assert stopped.returncode!=0 and p.read_bytes()==damaged
  p.write_bytes(raw)
  for i in range(100):
   suffix="" if i==0 else f"-{i}"
   (Path(d)/f"save.pre-profession-v1{suffix}.bak").write_bytes(b"different backup")
  stopped=subprocess.run([str(binary),"--port","0"],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
  assert stopped.returncode!=0 and p.read_bytes()==raw
  print("PASS native actual fixture",fixture.name,"independent backups, exact items and positive XP, future/backup exhaustion safe")
