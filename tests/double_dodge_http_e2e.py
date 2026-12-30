"""Actual native Axum simulation and real HTTP gestures; no edited save."""
from pathlib import Path
import json,os,socket,subprocess,tempfile,time,urllib.request
root=Path(__file__).resolve().parents[1];binary=root/'target/debug/tu-tien-sandbox'
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
base=f'http://127.0.0.1:{port}'
def call(path,body=None):
 b=None if body is None else json.dumps(body).encode();req=urllib.request.Request(base+path,data=b,headers={'Content-Type':'application/json'})
 with urllib.request.urlopen(req,timeout=3) as r:return json.load(r)
def state():return call('/api/state')
def cmd(k,**a):
 r=call('/api/command',{'type':k,**a});assert r['ok'],r;return r['state']
def tap(dx=1,dy=0):
 cmd('dodge_gesture_begin',dx=dx,dy=dy);return cmd('dodge_gesture_release',dx=dx,dy=dy)
def near(a,b,t=.3):assert abs(a-b)<t,(a,b)
with tempfile.TemporaryDirectory() as tmp:
 env={**os.environ,'GAME_SAVE_PATH':str(Path(tmp)/'save.json')}
 proc=subprocess.Popen([str(binary),'--port',str(port)],cwd=root,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(100):
   try:state();break
   except Exception:time.sleep(.03)
  else:raise AssertionError('actual native server did not start')
  before=state()['player']['x'];start=time.monotonic();s=tap();released=time.monotonic()
  assert s['dodge_charge']['pending_tap'] and s['player']['x']==before and not s['cooldowns'].get('dodge')
  while time.monotonic()-released<.5:
   s=state()
   if s['player']['x']!=before:break
   time.sleep(.01)
  delay=(time.monotonic()-released)*1000
  near(s['player']['x']-before,60);assert 120<=delay<=270,delay
  assert len([e for e in s['effects'] if e['kind']=='dodge'])==1
  print(f'PASS actual HTTP single tap classification delay {delay:.1f}ms from release acknowledgement; one 60px dash')
  time.sleep(1.5);before=state()['player']['x'];s=tap();assert s['dodge_charge']['pending_tap'];time.sleep(.055);s=tap()
  near(s['player']['x']-before,100);assert len([e for e in s['effects'] if e['kind']=='blink'])==1 and not any(e['kind']=='dodge' for e in s['effects'])
  near(s['cooldowns']['dodge'],1.1,.15);assert not s['dodge_charge']['pending_tap']
  print('PASS actual HTTP two quick taps one blink/event/cooldown')
  time.sleep(1.5);before=state()['player']['x'];cmd('dodge_gesture_begin',dx=-1,dy=0);time.sleep(.8);s=cmd('dodge_gesture_release',dx=-1,dy=0)
  near(before-s['player']['x'],132);assert len([e for e in s['effects'] if e['kind']=='dodge'])==1
  print('PASS actual HTTP hold immediately commits max132')
  time.sleep(1.5);before=state()['player']['x'];tap(-1);cmd('dodge_cancel');time.sleep(.25);assert state()['player']['x']==before
  print('PASS actual HTTP pending cancel no displacement')
 finally:
  proc.terminate();proc.wait(timeout=5)
