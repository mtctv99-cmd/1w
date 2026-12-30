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
def walk(x,y):
    for _ in range(180):
        p=get('/api/state')['player'];dx,dy=x-p['x'],y-p['y']
        if abs(dx)<5 and abs(dy)<5:
            post({'type':'input','dx':0,'dy':0});return
        post({'type':'input','dx':dx,'dy':dy})
        time.sleep(.05)
    raise AssertionError('actual route failed')
with tempfile.TemporaryDirectory(prefix='1w-traversal-http-') as temp:
    save=Path(temp)/'save.json';proc=boot(save)
    try:
        s=get('/api/state');assert s['traversal']['mode']=='ground'
        post({'type':'mount'},False)
        post({'type':'trade','action':'buy_horse'},False)
        for point in [(519,281),(504,218)]:walk(*point)
        before=get('/api/state')
        s=post({'type':'trade','action':'buy_horse'})
        assert s['player']['spirit_stones']==before['player']['spirit_stones']-8
        assert s['player']['inventory']['mount_horse']==1
        post({'type':'trade','action':'buy_horse'},False)
        s=post({'type':'equip_mount','mount':'horse'})
        assert s['traversal']['mode']=='ground' and s['traversal']['selected']=='horse'
        s=post({'type':'mount'})
        assert s['traversal']['mode']=='horse' and abs(s['traversal']['speed_px_per_second']-151.8)<.1
        x,y=s['player']['x'],s['player']['y'];energy=s['player']['stamina']
        post({'type':'cast','slot':'strike','aim':{'mode':'direction','dx':1,'dy':0}},False)
        post({'type':'input','dx':0,'dy':1});time.sleep(.16)
        s=post({'type':'input','dx':0,'dy':0})
        assert s['player']['y']>y+12 and s['player']['stamina']<energy
        post({'type':'save'});assert save.is_file()
    finally:stop(proc)
    proc=boot(save)
    try:
        s=get('/api/state');assert s['traversal']['mode']=='horse'
        assert s['player']['inventory']['mount_horse']==1
        s=post({'type':'mount'});assert s['traversal']['mode']=='ground'
        post({'type':'save'})
    finally:stop(proc)
print('PASS actual native HTTP purchase/duplicate/remote denial, equip separate from mounting, mounted movement/energy, cast gate and real save restart.')
