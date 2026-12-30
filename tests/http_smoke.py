"""Run against a disposable local save, never a live player's account."""
import json,time,urllib.request,urllib.error,sys
BASE=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:4188'
OPENER=urllib.request.build_opener(urllib.request.ProxyHandler({}))
def get(path):
 with OPENER.open(BASE+path,timeout=5) as r:return json.loads(r.read())
def post(command):
 req=urllib.request.Request(BASE+'/api/command',json.dumps(command).encode(),{'Content-Type':'application/json'})
 try:
  with OPENER.open(req,timeout=5) as r:return json.loads(r.read())
 except urllib.error.HTTPError as e:
  return json.loads(e.read())
s=get('/api/state'); w=get('/api/world');assert w['id']=='thanh_khe_thon';x0=s['player']['x'];y0=s['player']['y'];
for _ in range(23):post({'type':'input','dx':1,'dy':0});time.sleep(.1)
post({'type':'input','dx':0,'dy':0});s=get('/api/state');assert s['player']['x']>x0+100,(x0,s['player']);print('PASS real HTTP movement',x0,'->',round(s['player']['x'],1))
# player is close to dummy, target from server; use Q if outside basic strike range.
m=next(m for m in s['mobs'] if m['id']=='dummy');xp=s['player']['sword_xp'];cult=s['player']['cultivation'];s=post({'type':'skill','slot':'q','x':m['x'],'y':m['y']})['state'];assert s['player']['sword_xp']>xp;assert s['player']['cultivation']==cult;print('PASS real HTTP skill mastery independent of cultivation')
s=post({'type':'meditate','active':True})['state'];time.sleep(1.2);s=get('/api/state');assert s['player']['cultivation']>cult;assert s['player']['sword_xp']>xp;post({'type':'meditate','active':False});print('PASS real HTTP cultivation accrual')
assert not post({'type':'breakthrough'})['ok'];assert post({'type':'save'})['ok'];print('PASS invalid breakthrough rejected; persisted save')
