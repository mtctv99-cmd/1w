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
with tempfile.TemporaryDirectory(prefix='1w-basic-combat-http-') as temp:
    save=Path(temp)/'save.json'
    save.write_bytes(Path(os.environ['SKILL_LEGACY_SAVE']).read_bytes())
    proc=boot(save)
    try:
        s=get('/api/state');p=s['player']
        assert p['equipped_weapon']=='sword'
        d=next(m for m in s['mobs'] if m['id']=='dummy')
        for _ in range(100):
            s=get('/api/state');p=s['player']
            dx,dy=d['x']-22-p['x'],d['y']-p['y']
            if abs(dx)<3 and abs(dy)<3:break
            post({'type':'input','dx':dx,'dy':dy})
            time.sleep(.05)
        else:raise AssertionError('live walking did not reach dummy')
        post({'type':'input','dx':0,'dy':0})
        s=post({'type':'kick','x':d['x'],'y':d['y']})
        assert s['player']['equipped_weapon']=='sword'
        assert next(m for m in s['mobs'] if m['id']=='dummy')['hp']==d['hp']-12
        assert s['player']['skill_mastery']['kick']==2
        assert s['player']['sword_xp']==0 and s['player']['qi']==100
        assert s['player']['weapon_xp']=={'sword':0} and s['player']['stamina']<93
        post({'type':'kick','x':d['x'],'y':d['y']},False)
        s=post({'type':'equip_weapon','weapon':'unarmed'})
        assert s['player']['equipped_weapon']=='unarmed'
        post({'type':'kick','x':d['x'],'y':d['y']},False)
        time.sleep(.62)
        s=post({'type':'strike','x':d['x'],'y':d['y']})
        assert next(m for m in s['mobs'] if m['id']=='dummy')['hp']==d['hp']-20
        assert s['player']['skill_mastery']['punch']==2 and 95<s['player']['stamina']<98
        assert s['player']['qi']==100 and s['player']['cultivation']==0
        assert any(e['kind']=='punch' for e in s['effects'])
        post({'type':'strike','x':d['x'],'y':d['y']},False)
        post({'type':'kick','x':d['x'],'y':d['y']},False)
        time.sleep(.35)
        s=post({'type':'kick','x':d['x'],'y':d['y']})
        assert next(m for m in s['mobs'] if m['id']=='dummy')['hp']==d['hp']-32
        assert s['player']['skill_mastery']['kick']==4 and s['player']['stamina']<93
        assert any(e['kind']=='kick' for e in s['effects'])
        assert s['player']['sword_xp']==0 and s['player']['cultivation']==0
        stamina=s['player']['stamina']
        s=post({'type':'dodge','dx':-1,'dy':0})
        assert s['player']['stamina']<stamina-18
        fx=next(e for e in s['effects'] if e['kind']=='dodge')
        assert abs(fx['tx']-fx['x']+60)<.2
        post({'type':'dodge','dx':-1,'dy':0},False)
        s=post({'type':'save'})
        assert save.is_file()
    finally:stop(proc)
    proc=boot(save)
    try:
        s=get('/api/state');p=s['player']
        assert p['equipped_weapon']=='unarmed'
        assert p['skill_mastery']['punch']==2 and p['skill_mastery']['kick']==4
        assert p['cultivation']==0
        assert p['weapons']=={'sword':1}
    finally:stop(proc)
print('PASS live native Axum actual punch/kick/Space commands, damage/mastery/stamina, denials, and disposable save/restart.')
