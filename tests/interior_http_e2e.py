"""Actual local Axum HTTP command/restart test with dedicated temp save."""
import json,os,subprocess,tempfile,time,math,socket,urllib.request
from pathlib import Path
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
 def enter(id):
  assert cmd({"type":"interact"})["world_id"]==id
  assert req("/api/world")["id"]==id
 process=launch()
 try:
  for p in [(519,281),(504,281),(504,198)]:walk(*p)
  enter("thanh_khe_tea_ground")
  for p in [(160,106),(264,106)]:walk(*p)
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
