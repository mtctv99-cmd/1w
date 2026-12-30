"""Launch actual Axum candidate with disposable save, test live commands, restart."""
from pathlib import Path
import json, os, socket, subprocess, tempfile, time, urllib.request, urllib.error
root=Path(__file__).resolve().parents[1]
binary=root/'target/debug/tu-tien-sandbox'
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
base=f'http://127.0.0.1:{port}'
def get(path):
    with opener.open(base+path,timeout=5) as r:return json.load(r)
def post(command,expect=True):
    req=urllib.request.Request(base+'/api/command',json.dumps(command).encode(),{'Content-Type':'application/json'})
    try:
        with opener.open(req,timeout=5) as r: j=json.load(r)
    except urllib.error.HTTPError as e:
        j=json.load(e)
    assert j['ok']==expect,j
    return j['state']
def boot(save):
    proc=subprocess.Popen([str(binary),'--port',str(port)],env={**os.environ,'GAME_SAVE_PATH':str(save)},stdout=subprocess.DEVNULL)
    try:
        for _ in range(60):
            try:get('/api/state');return proc
            except Exception:time.sleep(.05)
        raise RuntimeError('Axum startup timed out')
    except:
        proc.terminate();proc.wait();raise
def stop(proc):
    proc.terminate();proc.wait(timeout=5)
def dummy(state):return next(m for m in state['mobs'] if m['id']=='dummy')
def walk(x,y):
    for _ in range(160):
        p=get('/api/state')['player'];dx,dy=x-p['x'],y-p['y']
        if abs(dx)<5 and abs(dy)<5:
            post({'type':'input','dx':0,'dy':0});return
        post({'type':'input','dx':dx,'dy':dy})
        time.sleep(.05)
    raise AssertionError('actual route failed')
with tempfile.TemporaryDirectory(prefix='1w-combat-aim-http-') as temp:
    save=Path(temp)/'save.json';save.write_bytes(Path(os.environ['SKILL_LEGACY_SAVE']).read_bytes());proc=boot(save)
    try:
        s=get('/api/state')
        assert s['cast_targets']['strike']==[]
        post({'type':'cast','slot':'strike','aim':{'mode':'auto','target_id':'dummy'}},False)
        assert get('/api/state')['player']['qi']==s['player']['qi']
        for point in [(519,281),(775,281),(775,360)]:walk(*point)
        s=get('/api/state')
        assert 'dummy' in s['cast_targets']['strike']
        x=s['player']['x'];hp=dummy(s)['hp']
        post({'type':'input','dx':-1,'dy':0})
        s=post({'type':'cast','slot':'strike','aim':{'mode':'auto','target_id':'dummy'}})
        assert dummy(s)['hp']==hp-15
        post({'type':'cast','slot':'strike','aim':{'mode':'auto','target_id':'dummy'}},False)
        time.sleep(.07);s=get('/api/state')
        assert s['player']['x']<x-3
        post({'type':'input','dx':0,'dy':0})
        time.sleep(.25);s=get('/api/state');hp=dummy(s)['hp']
        s=post({'type':'cast','slot':'q','aim':{'mode':'direction','dx':-1,'dy':0}})
        assert dummy(s)['hp']==hp
        assert s['cooldowns']['slash']>0
        assert s['player']['cultivation']==0
        post({'type':'save'});assert save.is_file()
    finally:stop(proc)
    proc=boot(save)
    try:
        s=get('/api/state');assert dummy(s)['hp']==hp
        assert s['player']['sword_xp']>0
        assert s['player']['cultivation']==0
        assert 'cast_targets' in s
        assert 'target_id' not in json.loads(save.read_text())
    finally:stop(proc)
print('PASS live Axum cast commands, no-target and cooldown denials, moving auto hit, directional miss, save/restart.')
