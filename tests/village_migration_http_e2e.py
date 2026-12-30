"""Actual native server old-save migration and exact backup/one-time recovery."""
import json,tempfile,subprocess,os,sys,socket,time,urllib.request
from pathlib import Path
binary=Path(sys.argv[1]).resolve(); fixture=Path(sys.argv[2]);raw=fixture.read_bytes();old=json.loads(raw)
assert 'village_layout_revision' not in old
with tempfile.TemporaryDirectory() as d:
 p=Path(d)/'save.json';p.write_bytes(raw)
 sock=socket.socket();sock.bind(('127.0.0.1',0));port=sock.getsockname()[1];sock.close()
 base=f'http://127.0.0.1:{port}';opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
 def request(uri,data=None):
  req=urllib.request.Request(base+uri,json.dumps(data).encode() if data else None,{'Content-Type':'application/json'})
  with opener.open(req,timeout=5) as res:return json.load(res)
 def boot():
  proc=subprocess.Popen([str(binary),'--port',str(port)],env={**os.environ,'GAME_SAVE_PATH':str(p)},stdout=subprocess.DEVNULL)
  try:
   for i in range(250):
    try:return proc,request('/api/state')
    except Exception:
     assert proc.poll() is None
     time.sleep(.03)
   raise AssertionError('server startup timeout')
  except:proc.terminate();proc.wait();raise
 proc,state=boot()
 try:
  assert state['world_id']==old['world_id'] and state['player']['spirit_stones']==old['player']['spirit_stones']
  backup=list(Path(d).glob('*.pre-village-v1*.bak'));assert len(backup)==1,backup
  assert backup[0].read_bytes()==raw
  command=request('/api/command',{'type':'save'});assert command['ok'];migrated=json.loads(p.read_bytes());assert migrated['village_layout_revision']==1
  assert migrated['world_id']==old['world_id'];assert migrated['player']['inventory']==old['player']['inventory']
 finally:proc.terminate();proc.wait()
 proc,state=boot()
 try:
  assert [state['player']['x'],state['player']['y']]==[migrated['player']['x'],migrated['player']['y']]
  assert backup[0].read_bytes()==raw and len(list(Path(d).glob('*.pre-village-v1*.bak')))==1
 finally:proc.terminate();proc.wait()
 print('PASS actual native 0.18 save backup exact bytes, authoritative migration revision1, reload unchanged, backup not overwritten')
