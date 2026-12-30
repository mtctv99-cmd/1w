"""Actual Axum HTTP appearance persistence + invalid save rejection."""
import json,os,subprocess,tempfile,time,socket,urllib.request,urllib.error,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
bin=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'target/debug/tu-tien-sandbox'
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
with tempfile.TemporaryDirectory() as tmp:
 save=Path(tmp)/'save.json'
 with socket.socket() as sock:
  sock.bind(('127.0.0.1',0));port=sock.getsockname()[1]
 base=f'http://127.0.0.1:{port}'
 def req(path,data=None):
  r=urllib.request.Request(base+path,json.dumps(data).encode() if data is not None else None,{'Content-Type':'application/json'})
  try:
   with opener.open(r,timeout=3) as f:return f.status,json.load(f)
  except urllib.error.HTTPError as e:
   return e.code,json.load(e)
 def launch():
  p=subprocess.Popen([str(bin),'--port',str(port)],cwd=root,env={**os.environ,'GAME_SAVE_PATH':str(save)})
  for _ in range(80):
   try:
    if req('/api/state')[0]==200:return p
   except OSError:time.sleep(.05)
  p.terminate();raise RuntimeError('native server did not initialize')
 p=launch()
 try:
  _,before=req('/api/state');assert before['player']['appearance']['preset_id']=='male_adult_van_du'
  catalog=before['appearance_catalog'];ids=[p['id'] for p in catalog];assert len(ids)==4
  current='male_adult_van_du'
  for selected in [*ids[1:],ids[0],ids[-1]]:
   _,r=req('/api/command',{'type':'set_appearance','preset_id':selected,'expected_preset_id':current})
   assert r['ok'] and r['state']['player']['appearance']['preset_id']==selected
   saved=json.loads(save.read_text());assert saved['player']['appearance']['preset_id']==selected
   for key in ('name','inventory','roots','weapons','realm','cultivation','spirit_stones'):assert saved['player'][key]==before['player'][key]
   current=selected
  old=save.read_bytes();code,r=req('/api/command',{'type':'set_appearance','preset_id':'fake','expected_preset_id':current})
  assert code==422 and not r['ok'] and save.read_bytes()==old
  # Force an actual atomic-write failure in the disposable test directory.
  # Authoritative appearance must roll back and original save bytes survive.
  blocked=save.with_suffix('.tmp');blocked.mkdir()
  code,r=req('/api/command',{'type':'set_appearance','preset_id':ids[0],'expected_preset_id':current})
  assert code==422 and not r['ok'] and r['state']['player']['appearance']['preset_id']==current and save.read_bytes()==old
  blocked.rmdir()
 finally:p.terminate();p.wait(timeout=4)
 p=launch()
 try:
  _,state=req('/api/state');assert state['player']['appearance']['preset_id']==current;assert state['player']['inventory']==before['player']['inventory']
 finally:p.terminate();p.wait(timeout=4)
 # Negative validation: tampered test copy cannot silently overwrite or spawn.
 bad=json.loads(save.read_text());bad['player']['appearance']['preset_id']='unsupported';save.write_text(json.dumps(bad));data=save.read_bytes()
 p=subprocess.run([str(bin),'--port',str(port)],cwd=root,env={**os.environ,'GAME_SAVE_PATH':str(save)},capture_output=True,timeout=6)
 assert p.returncode!=0 and save.read_bytes()==data and b'unsupported' in p.stderr
 print('PASS four actual native HTTP appearances persist before response, invalid/atomic-write rollback unchanged, same identity restart, unknown saved ID rejected without overwrite')
