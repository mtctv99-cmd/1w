#!/usr/bin/env python3
"""Native process, with actual previous engine gameplay fixture."""
import json,tempfile,subprocess,os,sys,time,socket,urllib.request
from pathlib import Path
binary=Path(sys.argv[1]).resolve(); raw=Path(sys.argv[2]).read_bytes(); prior=json.loads(raw)
assert prior.get("inventory_revision",0)==0 and prior["player"]["inventory"]["ore"]==12
with tempfile.TemporaryDirectory() as d:
    p=Path(d)/"save.json"; p.write_bytes(raw); first=Path(d)/"save.pre-inventory-v1.bak";first.write_bytes(b"existing unrelated backup")
    with socket.socket() as s:s.bind(("127.0.0.1",0));local=s.getsockname()[1]
    env={**os.environ,"GAME_SAVE_PATH":str(p)}
    def request(path,body=None):
        return json.load(urllib.request.urlopen(urllib.request.Request(f"http://127.0.0.1:{local}{path}",data=json.dumps(body).encode() if body is not None else None,headers={"Content-Type":"application/json"}),timeout=3))
    proc=subprocess.Popen([str(binary),"--port",str(local)],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT)
    try:
        for _ in range(120):
            try: state=request("/api/state");break
            except OSError:
                assert proc.poll() is None
                time.sleep(.1)
        else:raise RuntimeError("native server did not start")
        assert state["player"]["inventory"]==prior["player"]["inventory"]
        assert state["storage"]["overflow_weight_grams"]==2250
        assert first.read_bytes()==b"existing unrelated backup"
        backup=Path(d)/"save.pre-inventory-v1-1.bak";assert backup.read_bytes()==raw
        assert request("/api/command",{"type":"save"})["ok"]
    finally:
        proc.terminate();proc.wait(timeout=10)
    upgraded=json.loads(p.read_bytes());assert upgraded["inventory_revision"]==1
    assert upgraded["player"]["inventory"]==prior["player"]["inventory"]
    assert backup.read_bytes()==raw
    for damaged in [json.dumps({**prior,"inventory_revision":999}).encode(),raw]:
        p.write_bytes(damaged)
        if damaged==raw:
            for i in range(100):
                suffix="" if i==0 else f"-{i}"
                (Path(d)/f"save.pre-inventory-v1{suffix}.bak").write_bytes(b"different backup")
        stopped=subprocess.run([str(binary),"--port","0"],env=env,stdout=subprocess.PIPE,stderr=subprocess.STDOUT,timeout=30)
        assert stopped.returncode!=0,stopped.stdout.decode()
        assert p.read_bytes()==damaged
print("PASS actual native migration: exact prior backup, collision suffix, durable data, future/backup exhaustion fail closed")
