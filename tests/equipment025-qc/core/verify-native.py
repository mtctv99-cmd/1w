#!/usr/bin/env python3
"""Genuine exact 0.24.3 WASM-produced old save -> actual compiled native server.

Malformed future/duplicate records are negative validation fixtures only.
"""
import json,subprocess,os,sys,time,socket,urllib.request,tempfile,hashlib
from pathlib import Path
binary=Path(sys.argv[1]).resolve(); fixture=Path(sys.argv[2]); raw=fixture.read_bytes(); old=json.loads(raw)
assert old["player"].get("equipment_layout_version",0)==0
def port():
    with socket.socket() as s:
        s.bind(("127.0.0.1",0));return s.getsockname()[1]
def call(path,body=None):
    req=urllib.request.Request(f"http://127.0.0.1:{local}{path}",data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json"})
    return json.load(urllib.request.urlopen(req,timeout=3))
with tempfile.TemporaryDirectory() as d:
    path=Path(d)/"save.json";path.write_bytes(raw)
    occupied=Path(d)/"save.pre-equipment-v1.bak";occupied.write_bytes(b"prior independent backup")
    backup=Path(d)/"save.pre-equipment-v1-1.bak"
    env={**os.environ,"GAME_SAVE_PATH":str(path)}
    local=port()
    proc=subprocess.Popen([str(binary),"--port",str(local)],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    try:
        for _ in range(160):
            try: state=call("/api/state");break
            except OSError:
                assert proc.poll() is None,proc.stdout.read()
                time.sleep(.1)
        else: raise RuntimeError("native server did not start")
        assert state["player"]["equipment_layout_version"]==1
        for field in ("equipment_instances","inventory","equipped_weapon","weapons","appearance","spirit_stones","learned_skills","skill_mastery","technique_mastery","profession_xp","storage","traversal"):
            assert state["player"][field]==old["player"][field],field
        assert len(state["player"]["gear_slots"])==(0 if old["player"]["equipped_weapon"]=="unarmed" else 1), state["player"]["gear_slots"]
        assert occupied.read_bytes()==b"prior independent backup"
        assert backup.read_bytes()==raw
        assert call("/api/command",{"type":"save"})["ok"]
    finally:
        proc.terminate();proc.wait(timeout=10)
    saved=path.read_bytes(); upgraded=json.loads(saved)
    assert upgraded["player"]["equipment_layout_version"]==1
    assert backup.read_bytes()==raw
    assert occupied.read_bytes()==b"prior independent backup"
    for bad in [json.dumps({**old,"player":{**old["player"],"equipment_layout_version":2}}).encode(),raw]:
        path.write_bytes(bad)
        if bad==raw:
            for i in range(100):
                suffix="" if i==0 else f"-{i}"
                (Path(d)/f"save.pre-equipment-v1{suffix}.bak").write_bytes(b"occupied")
        stopped=subprocess.run([str(binary),"--port","0"],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
        assert stopped.returncode!=0,stopped.stdout.decode()
        assert path.read_bytes()==bad
    print("PASS actual native exact legacy migration backup, collision suffix, durable layout, unknown future version and exhausted backup fail-closed",hashlib.sha256(raw).hexdigest())
