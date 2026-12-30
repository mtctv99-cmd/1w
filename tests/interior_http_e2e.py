"""Actual local Axum HTTP command/restart test with dedicated temp save."""
import json,os,subprocess,tempfile,time,math,socket,urllib.request
from collections import deque
from pathlib import Path
def coordinate(obj): return obj['x'],obj['y']
def dist(a,b): return math.dist(a,b)
def navigate(world,start,goal,radius=19):
    def blocked(p):
        x,y=p; r=5; river=world['river']
        if world.get('interior'):
            fx,fy,fw,fh=world['interior']['floor_bounds']
            if x-r<fx or x+r>fx+fw or y-r<fy or y+r>fy+fh:return True
        return x<r or y<r or x>world['width']-r or y>world['height']-r or (x+r>river['x'] and x-r<river['x']+river['width'] and not any(y-r>lo and y+r<hi for lo,hi in river['bridges'])) or any(x+r>b['x']+5 and x-r<b['x']+b['w']-5 and y+r>b['y']+20 and y-r<b['y']+b['h']+2 for b in world['buildings']) or any(dist(p,(x,y+9))<9 for x,y in world['trees']) or any((abs(x-v['x'])<v['block_size'][0]/2+r and abs(y-v['y'])<v['block_size'][1]/2+r) if v.get('block_size') else (v['radius']>0 and dist(p,coordinate(v))<v['radius']+3) for v in world['props'])
    def clear(a,b):
        n=max(1,math.ceil(dist(a,b)))
        return not any(blocked((a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)) for i in range(1,n+1))
    step=8
    sq=lambda p: (math.floor(p[0]/step),math.floor(p[1]/step))
    center=lambda p:(p[0]*step+4,p[1]*step+4)
    initial=sq(start);q=deque([initial]);seen={initial:None};end=None
    while q:
        point=q.popleft(); source=start if point==initial else center(point)
        if dist(source,goal)<=radius: end=point;break
        for dx,dy in [(-1,0),(1,0),(0,-1),(0,1),(-1,-1),(-1,1),(1,-1),(1,1)]:
            k=(point[0]+dx,point[1]+dy)
            if k not in seen and clear(source,center(k)): seen[k]=point;q.append(k)
    assert end is not None,(start,goal)
    chain=[]
    while seen[end] is not None: chain.append(center(end));end=seen[end]
    chain.reverse();compressed=[]; i=0;last=start
    while i<len(chain):
        k=i
        while k+1<len(chain) and clear(last,chain[k+1]): k+=1
        last=chain[k];compressed.append(last);i=k+1
    return compressed

root=Path(__file__).resolve().parents[1]
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
with tempfile.TemporaryDirectory() as temp:
 with socket.socket() as sock:sock.bind(("127.0.0.1",0));port=sock.getsockname()[1]
 base=f"http://127.0.0.1:{port}"
 def req(path,data=None):
  r=urllib.request.Request(base+path,json.dumps(data).encode() if data else None,{"Content-Type":"application/json"})
  with opener.open(r,timeout=3) as f:return json.load(f)
 def state():return req("/api/state")
 def cmd(data):
  reply=req("/api/command",data)
  assert reply["ok"],reply
  return reply["state"]
 def launch():
  process=subprocess.Popen([str(root/"target/debug/tu-tien-sandbox"),"--port",str(port)],cwd=root,env={**os.environ,"GAME_SAVE_PATH":str(Path(temp)/"save.json")})
  for _ in range(80):
   try:state();return process
   except OSError:time.sleep(.05)
  process.terminate();raise RuntimeError("server did not start")
 def walk(x,y):
  for _ in range(200):
   p=state()["player"];dx=x-p["x"];dy=y-p["y"];d=math.hypot(dx,dy)
   if d<=5:cmd({"type":"input","dx":0,"dy":0});return
   cmd({"type":"input","dx":dx,"dy":dy});time.sleep(min(.10,max(.025,d/92)))
  raise AssertionError(("stuck",x,y,state()["player"]))
 def go(id):
  world=req("/api/world");poi=next(p for p in world["pois"] if p["id"]==id)
  goal=coordinate(poi)
  for p in navigate(world,coordinate(state()["player"]),goal,8):walk(*p)
  assert dist(coordinate(state()["player"]),goal)<14,(id,state()["player"])
 def enter(id):
  assert cmd({"type":"interact"})["world_id"]==id
  assert req("/api/world")["id"]==id
 process=launch()
 try:
  go("tea_entrance")
  enter("thanh_khe_tea_ground")
  go("tea_stair_up")
  enter("thanh_khe_tea_second")
  cmd({"type":"save"})
  saved=state()
  process.terminate();process.wait(timeout=4)
  process=launch()
  after=state();assert after["world_id"]==saved["world_id"]
  assert [after["player"][k] for k in ("x","y","inventory")]==[saved["player"][k] for k in ("x","y","inventory")]
  print("PASS real native HTTP: entered actual exterior door, climbed stairs, persisted/restarted same floor with actual inventory and position.")
 finally:
  process.terminate();process.wait(timeout=4)
