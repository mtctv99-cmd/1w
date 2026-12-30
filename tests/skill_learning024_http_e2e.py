#!/usr/bin/env python3
"""Actual native engine process + genuine previous WASM-produced save."""
import json, tempfile, subprocess, os, sys, time, socket, urllib.request
from pathlib import Path
binary=Path(sys.argv[1]).resolve()
raw=Path(sys.argv[2]).read_bytes();old=json.loads(raw)
assert old["player"].get("skill_learning_version",0)==0
expected=sorted(set(old["player"]["learned_skills"]+["kick"]))
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/"save.json";p.write_bytes(raw)
 existing=Path(d)/"save.pre-skill-v1.bak";existing.write_bytes(b"unrelated existing backup")
 with socket.socket() as s:s.bind(("127.0.0.1",0));port=s.getsockname()[1]
 env={**os.environ,"GAME_SAVE_PATH":str(p)}
 def request(path,body=None):
  return json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{port}{path}",data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json"}),timeout=3))
 proc=subprocess.Popen([str(binary),"--port",str(port)],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
 try:
  for _ in range(120):
   try: state=request("/api/state");break
   except OSError:
    assert proc.poll() is None,proc.stdout.read()
    time.sleep(.1)
  else: raise RuntimeError("native server did not start")
  assert state["player"]["learned_skills"]==expected
  assert state["player"]["skill_learning_version"]==1
  for key in ("inventory","equipment_instances","skill_mastery","technique_mastery","spirit_stones"):assert state["player"][key]==old["player"][key],key
  backup=Path(d)/"save.pre-skill-v1-1.bak";assert backup.read_bytes()==raw
  assert existing.read_bytes()==b"unrelated existing backup"
  assert request("/api/command",{"type":"save"})["ok"]
 finally: proc.terminate();proc.wait(timeout=10)
 assert json.loads(p.read_bytes())["player"]["skill_learning_version"]==1
 assert backup.read_bytes()==raw
 invalid=json.loads(raw);invalid["player"]["skill_learning_version"]=999
 for bad in [json.dumps(invalid).encode(),raw]:
  p.write_bytes(bad)
  if bad==raw:
   for i in range(100):
    suffix="" if i==0 else f"-{i}"
    (Path(d)/f"save.pre-skill-v1{suffix}.bak").write_bytes(b"occupied")
  stopped=subprocess.run([str(binary),"--port","0"],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
  assert stopped.returncode!=0,stopped.stdout.decode();assert p.read_bytes()==bad
print("PASS native genuine prior skill migration exact backup/collision, durable unlock/mastery and future/backup-exhaustion fail-closed")
