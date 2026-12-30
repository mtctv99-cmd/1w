"""Exercise an actual Axum process with a disposable save.

Run from the repo: cargo build && python3 tests/npc_quests_http_smoke.py
Optional first argument: path to a different native binary.
"""
import json
import math
import os
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.request
from collections import deque
from pathlib import Path
from contextlib import contextmanager
from socket import socket

root = Path(__file__).resolve().parents[1]
binary = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else root / "target/debug/tu-tien-sandbox"
opener=urllib.request.build_opener(urllib.request.ProxyHandler({}))
with socket() as s:
    s.bind(('127.0.0.1',0))
    port=s.getsockname()[1]
base=f'http://127.0.0.1:{port}'
def request(path, body=None):
    req=urllib.request.Request(base+path, None if body is None else json.dumps(body).encode(),{'Content-Type':'application/json'})
    try:
        with opener.open(req, timeout=2) as r:
            return r.status,json.loads(r.read())
    except urllib.error.HTTPError as err:
        return err.code,json.loads(err.read())
def state(): return request('/api/state')[1]
def cmd(kind,expected=200,**args):
    code,r=request('/api/command',{'type':kind,**args})
    assert code==expected,(r,expected)
    return r['state']
@contextmanager
def server(save):
    process=subprocess.Popen([binary, '--port', str(port)],env={**os.environ,'GAME_SAVE_PATH':str(save)})
    try:
        for _ in range(60):
            try: state(); break
            except urllib.error.URLError: time.sleep(.05)
        else: raise RuntimeError('game HTTP server failed to start')
        yield
    finally:
        process.terminate(); process.wait(timeout=3)

def coordinate(obj): return obj['x'],obj['y']
def dist(a,b): return math.dist(a,b)
def navigate(world,start,goal,radius=19):
    def blocked(p):
        x,y=p; r=7.5; river=world['river']
        return x<r or y<r or x>world['width']-r or y>world['height']-r or (x+r>river['x'] and x-r<river['x']+river['width'] and not any(y-r>lo and y+r<hi for lo,hi in river['bridges'])) or any(x+r>b['x']+5 and x-r<b['x']+b['w']-5 and y+r>b['y']+20 and y-r<b['y']+b['h']+2 for b in world['buildings']) or any(dist(p,(x,y+9))<11.5 for x,y in world['trees']) or any((abs(x-v['x'])<v['block_size'][0]/2+r and abs(y-v['y'])<v['block_size'][1]/2+r) if v.get('block_size') else (v['radius']>0 and dist(p,coordinate(v))<v['radius']+5.5) for v in world['props'])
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

def walk(goal):
    for _ in range(240):
        p=coordinate(state()['player']);d=dist(p,goal)
        if d<3:
            cmd('input',dx=0,dy=0)
            return
        cmd('input',dx=goal[0]-p[0],dy=goal[1]-p[1])
        time.sleep(.05 if d>10 else .025)
    raise RuntimeError(('blocked',p,goal))

def approach(goal,radius=15):
    for _ in range(100):
        pos=coordinate(state()['player'])
        if dist(pos,goal)<=radius:return
        path=navigate(world,pos,goal,radius-2)
        assert path,(pos,goal)
        walk(path[0])
    raise RuntimeError(('route replanning exceeded bounds',goal))

def quest():
    return next(q for q in state()['npc_quests'] if q['id']==qid)
def live(flag):
    for _ in range(240):
        current=state()
        q=next(q for q in current['npc_quests'] if q['id']==qid)
        npc=next((n for n in current['npcs'] if n['id']=='town_moc_nhi'),None)
        if npc is None: time.sleep(.25); continue  # actual resident may be indoors
        if q[flag] and dist(coordinate(current['player']),coordinate(npc))<=28:return
        # Live NPC may leave the reachable part of the lane while walking.
        # Retry on a fresh authoritative sample; the command still must pass
        # the actual server range predicate.
        try: approach(coordinate(npc),24)
        except AssertionError: time.sleep(.15)
    raise AssertionError(('cannot approach actual quest giver',flag,quest()))
def quest_action(kind,flag):
    # GET/POST uses a ticking native server; a moving NPC may legitimately
    # leave range between a snapshot and the command. Re-approach only on
    # the real proximity denial, never ignore an inventory/quest failure.
    for _ in range(12):
        live(flag)
        code,result=request('/api/command',{'type':kind,'quest_id':qid})
        if code==200 and result['ok']:return
        assert code==422 and 'đến gần NPC' in result.get('error',''),result.get('error')
    raise AssertionError(('NPC kept moving out of interaction range',kind,quest()))

qid='moc_nhi_thanh_linh_thao'
with tempfile.TemporaryDirectory() as temp:
    save=Path(temp)/'game.json'
    with server(save):
        world=request('/api/world')[1]
        assert quest()['status']=='available'
        cmd('accept_quest',422,quest_id=qid)
        quest_action('accept_quest','can_accept')
        cmd('turn_in_quest',422,quest_id=qid)
        cmd('save')
        assert json.loads(save.read_text())['quest_progress'][qid]=='accepted'
        print('PASS real HTTP proximity, accept, missing inventory, native save',flush=True)
    with server(save):
        assert quest()['status']=='accepted'
        for id in ['herb_b','herb_west_bank']:
            # The 0.7 home_b entrance is now close to herb_a. Use two
            # authored resource sites clear of doors, and verify each real gain.
            p=next(p for p in world['pois'] if p['id']==id)
            before=state()['player']['inventory'].get('herb',0)
            approach(coordinate(p),12)
            after=cmd('interact')['player']['inventory'].get('herb',0)
            assert after==before+1, (id,before,after,state()['world_id'])
        assert quest()['inventory_count']==2
        print('PASS real HTTP two authored herb harvests and inventory count',flush=True)
        quest_action('turn_in_quest','can_turn_in')
        cmd('turn_in_quest',422,quest_id=qid)
        cmd('save')
    with server(save):
        assert quest()['status']=='completed'
        p=state()['player']
        assert p['inventory']['herb']==0 and p['spirit_stones']==20
        print('PASS real HTTP gather, one-time turn-in/reward, native process restart', flush=True)
