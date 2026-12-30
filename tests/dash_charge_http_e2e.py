"""Actual local native Axum, real 20Hz simulation and disposable save."""
from pathlib import Path
import json, os, socket, subprocess, tempfile, time, urllib.request, urllib.error
root=Path(__file__).resolve().parents[1];binary=root/'target/debug/tu-tien-sandbox'
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
base=f'http://127.0.0.1:{port}'
def get():
    with opener.open(base+'/api/state',timeout=5) as r:return json.load(r)
def post(command,ok=True):
    req=urllib.request.Request(base+'/api/command',json.dumps(command).encode(),{'Content-Type':'application/json'})
    try:
        with opener.open(req,timeout=5) as r:j=json.load(r)
    except urllib.error.HTTPError as e:j=json.load(e)
    assert j['ok']==ok,j
    return j['state']
def boot(save):
    proc=subprocess.Popen([str(binary),'--port',str(port)],env={**os.environ,'GAME_SAVE_PATH':str(save)},stdout=subprocess.DEVNULL)
    try:
        for _ in range(80):
            try:get();return proc
            except Exception:time.sleep(.05)
        raise RuntimeError('actual Axum startup timed out')
    except:proc.terminate();proc.wait();raise
def stop(proc):proc.terminate();proc.wait(timeout=5)
def walk_to(x,y):
    for _ in range(150):
        s=get();p=s['player'];dx,dy=x-p['x'],y-p['y']
        if abs(dx)<4 and abs(dy)<4:break
        post({'type':'input','dx':dx,'dy':dy});time.sleep(.05)
    else:raise AssertionError('actual walk blocked')
    post({'type':'input','dx':0,'dy':0})
with tempfile.TemporaryDirectory(prefix='1w-dash-charge-http-') as d:
    save=Path(d)/'save.json';proc=boot(save)
    try:
        walk_to(519,281)
        s=get();p=s['player']
        post({'type':'dodge_release','dx':1,'dy':0},False)
        begin=post({'type':'dodge_begin','dx':1,'dy':0,'held_seconds':999})
        assert begin['dodge_charge']['charging'] and begin['dodge_charge']['held_seconds']<.12
        assert abs(begin['player']['stamina']-p['stamina'])<1
        post({'type':'dodge_begin','dx':1,'dy':0},False)
        started=begin['player']['x']
        for _ in range(10):
            post({'type':'input','dx':1,'dy':0});time.sleep(.09)
        held=get();assert held['player']['x']>started+65
        assert held['dodge_charge']['fraction']>.999
        assert held['dodge_charge']['distance_px']==132
        assert not any(e['kind']=='dodge' for e in held['effects'])
        s=post({'type':'dodge_release','dx':1,'dy':0})
        fx=next(e for e in s['effects'] if e['kind']=='dodge')
        assert abs(fx['tx']-fx['x']-132)<.3,(fx,s['player'])
        assert 63<=s['player']['stamina']<=66 and s['cooldowns']['dodge']>1.15
        assert not s['dodge_charge']['charging']
        post({'type':'dodge_release','dx':1,'dy':0},False)
        x=s['player']['x'];time.sleep(.12);assert get()['player']['x']>x
        post({'type':'input','dx':0,'dy':0})
        time.sleep(2.5);walk_to(519,281)
        p=get()['player'];post({'type':'dodge_begin','dx':-1,'dy':0});time.sleep(.25)
        canceled=post({'type':'dodge_cancel'})
        assert not canceled['dodge_charge']['charging']
        assert abs(canceled['player']['x']-p['x'])<.2
        assert canceled['player']['stamina']>=p['stamina']-.1
        post({'type':'dodge_release','dx':-1,'dy':0},False)
        post({'type':'dodge_begin','dx':1,'dy':0});time.sleep(.35)
        s=post({'type':'save'});assert s['dodge_charge']['charging'] and save.exists()
    finally:stop(proc)
    proc=boot(save)
    try:
        s=get();assert not s['dodge_charge']['charging']
        post({'type':'dodge_release','dx':1,'dy':0},False)
    finally:stop(proc)
print('PASS real native Axum tick charge while walking, max132 and cooldown, held input resumes, cancel/rejection no cost, disposable save restart clears pending charge.')
