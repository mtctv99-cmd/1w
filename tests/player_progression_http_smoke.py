"""Actual Axum endpoint, disposable save; no seeded player state."""
import json,os,socket,subprocess,tempfile,time,urllib.error,urllib.request,sys
from pathlib import Path
root=Path(__file__).resolve().parents[1]
engine=Path(sys.argv[1]).resolve() if len(sys.argv)>1 else root/'target/debug/tu-tien-sandbox'
with tempfile.TemporaryDirectory() as temp:
    with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
    save=Path(temp)/'save.json';server=subprocess.Popen([str(engine),'--port',str(port)],cwd=root,env={**os.environ,'GAME_SAVE_PATH':str(save)},stdout=subprocess.DEVNULL)
    base='http://127.0.0.1:'+str(port);opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
    def request(path,cmd=None):
        req=urllib.request.Request(base+path,data=None if cmd is None else json.dumps(cmd).encode(),headers={'content-type':'application/json'})
        try:
            with opener.open(req,timeout=4) as res:return res.status,json.loads(res.read())
        except urllib.error.HTTPError as e:return e.code,None
    try:
        for i in range(80):
            try:_,state=request('/api/state');break
            except OSError:time.sleep(.05)
        else:raise RuntimeError('native server not ready')
        assert state['progression']['unspent_points']==0
        def command(c,expected=True):
            status,r=request('/api/command',c)
            assert status==(200 if expected else 422),(status,c,r)
            return r['state'] if r else None
        command({'type':'meditate','active':True})
        for _ in range(70):
            _,state=request('/api/state')
            if state['player']['cultivation']+.001>=state['breakthrough_need']:break
            time.sleep(.2)
        else:raise AssertionError('native cultivation did not reach breakthrough')
        state=command({'type':'breakthrough'});assert state['progression']['unspent_points']==5
        op={'type':'allocate_potential','attribute':'constitution','amount':2,'expected_unspent':5,'expected_allocated':0}
        state=command(op);assert state['progression']['derived']['max_hp']==110 and state['player']['hp']==100
        command(op,False);command({**op,'amount':-1},False)
        command({'type':'save'});data=json.loads(save.read_text());assert data['player']['potential']['attributes']['constitution']==2
        print('PASS actual native HTTP cultivation breakthrough, allocate CAS, negative rejection, dynamic capacity and durable save')
    finally:server.terminate();server.wait(timeout=5)
