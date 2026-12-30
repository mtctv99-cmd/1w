"""Native actual HTTP timing comparison; same real Rust engine and fresh saves.
Pass compiled actual native executable, default this checkout target/debug.
No edited position, save, or simulation clock. Network measurements local only.
"""
from pathlib import Path
import json, os, socket, subprocess, tempfile, time, urllib.request, urllib.error, sys
root=Path(__file__).resolve().parents[1]
binary=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'target/debug/tu-tien-sandbox'
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def measure(gesture):
    with tempfile.TemporaryDirectory() as temp:
        with socket.socket() as sock:sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
        base=f'http://127.0.0.1:{port}'
        def call(path,body=None,ok=True):
            b=None if body is None else json.dumps(body).encode()
            req=urllib.request.Request(base+path,data=b,headers={'Content-Type':'application/json'})
            try:
                with opener.open(req,timeout=5) as res:d=json.load(res)
            except urllib.error.HTTPError as e:d=json.load(e)
            if body is not None:assert d['ok']==ok,d.get('error')
            return d if body is None else d['state']
        def state():return call('/api/state')
        def cmd(type,ok=True,**args):return call('/api/command',{'type':type,**args},ok)
        p=subprocess.Popen([str(binary),'--port',str(port)],cwd=root,env={**os.environ,'GAME_SAVE_PATH':str(Path(temp)/'save.json')},stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
        try:
            for _ in range(100):
                try:state();break
                except Exception:time.sleep(.04)
            else:raise AssertionError('actual native server did not start')
            before=state();x=before['player']['x'];start=time.monotonic()
            if gesture:
                s=cmd('dodge_gesture_begin',dx=1,dy=0);assert s['dodge_charge']['charging']
                time.sleep(.060)
                s=cmd('dodge_gesture_release',dx=1,dy=0);release=time.monotonic()
                assert s['dodge_charge']['pending_tap'] and s['player']['x']==x and not s['cooldowns'].get('dodge')
                while True:
                    s=state()
                    if s['cooldowns'].get('dodge'):break
                    assert time.monotonic()-release<1.0,'actual old gesture did not finish'
                    time.sleep(.005)
                end=time.monotonic()
                assert end-release>.08,'old release must wait for actual classification'
            else:
                s=cmd('dodge',dx=1,dy=0);end=time.monotonic();release=start
                assert s['cooldowns']['dodge']>0 and not s['dodge_charge']['pending_tap'] and not s['dodge_charge']['charging']
                assert len([e for e in s['effects'] if e['kind']=='dodge'])==1
                rejected=cmd('dodge',ok=False,dx=1,dy=0)
                assert rejected['player']['x']==s['player']['x'] and rejected['player']['stamina']>=s['player']['stamina']
            assert abs(s['player']['x']-x-60)<.3
            assert abs(s['player']['stamina']-80)<1
            return {'elapsed_ms':round((end-start)*1000,2),'post_release_ms':round((end-release)*1000,2),'distance':s['player']['x']-x,'stamina':s['player']['stamina'],'cooldown':s['cooldowns']['dodge']}
        finally:p.terminate();p.wait()
old=measure(True);fixed=measure(False)
print(json.dumps({'result':'PASS_REAL_NATIVE_HTTP_OLD_VS_DIRECT','before_old_gesture':old,'after_direct_command':fixed,'note':'local native HTTP observed state; not browser/device latency'},ensure_ascii=False))
