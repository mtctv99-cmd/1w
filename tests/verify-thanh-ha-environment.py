#!/usr/bin/env python3
"""Authored scene geometry/content gate; actual Rust/WASM and browser QA separate."""
import argparse,json,math,hashlib,heapq
from pathlib import Path
from PIL import Image
from collections import deque
p=argparse.ArgumentParser();p.add_argument('project',type=Path);p.add_argument('--asset-root',type=Path,default=None);p.add_argument('--no-new-art',action='store_true')
a=p.parse_args();P=a.project;ART=a.asset_root or P
def read(name):return json.loads((P/'content'/f'{name}.json').read_text())
W=read('thanh_ha_tran')
def grade(e,x,y):
 s=e['spacing_px'];nx=e['columns'];ny=e['rows'];g=e['heights_px'];x=max(0,min(nx-1,x/s));y=max(0,min(ny-1,y/s));i=min(nx-2,int(x));j=min(ny-2,int(y));u=x-i;v=y-j
 aa,b=g[j*nx+i:j*nx+i+2];c,d=g[(j+1)*nx+i:(j+1)*nx+i+2]
 return math.hypot(((b-aa)*(1-v)+(d-c)*v)/s,((c-aa)*(1-u)+(d-b)*u)/s)
def blockers(w,x,y,edge=False):
 r=5;bad=[]
 if not edge and not(r<=x<=w['width']-r and r<=y<=w['height']-r):bad.append('boundary')
 if w.get('interior'):
  a,b,c,d=w['interior']['floor_bounds']
  if not(a+r<=x<=a+c-r and b+r<=y<=b+d-r):bad.append('floor')
 if w.get('elevation') and any(grade(w['elevation'],x+dx,y+dy)>.601 for dx,dy in [(0,0),(r,0),(-r,0),(0,r),(0,-r)]):bad.append('grade')
 for b in w['buildings']:
  if x+r>b['x']+5 and x-r<b['x']+b['w']-5 and y+r>b['y']+20 and y-r<b['y']+b['h']+2:bad.append(b['id'])
 for b in w['props']:
  if b.get('block_size'):
   if abs(x-b['x'])<b['block_size'][0]/2+r and abs(y-b['y'])<b['block_size'][1]/2+r:bad.append(b['id'])
  elif b['radius']>0 and math.dist((x,y),(b['x'],b['y']))<b['radius']+3:bad.append(b['id'])
 return bad
def points(a,b):
 n=max(1,math.ceil(math.dist(a,b)))
 for i in range(n+1):yield tuple(a[j]+(b[j]-a[j])*i/n for j in (0,1))
def path_clear(w,s,t):
 return all(not blockers(w,*q) for q in points(s,t))
def reachable(w,s,t,step=8):
 """A* bounded on actual geometry; exact free connectors back to selected points."""
 assert not blockers(w,*s),(w['id'],s,blockers(w,*s));assert not blockers(w,*t),(w['id'],t,blockers(w,*t))
 if path_clear(w,s,t):return True
 queue=[(math.dist(s,t),0,tuple(s))];costs={tuple(s):0}
 while queue:
  _,cost,node=heapq.heappop(queue)
  if costs.get(node)!=cost:continue
  if math.dist(node,t)<=step*1.5 and path_clear(w,node,t):return True
  for dx,dy in [(step,0),(-step,0),(0,step),(0,-step),(step,step),(-step,-step),(step,-step),(-step,step)]:
   nxt=(node[0]+dx,node[1]+dy);nc=cost+math.hypot(dx,dy)
   if nc<costs.get(nxt,1e12) and path_clear(w,node,nxt):
    costs[nxt]=nc;heapq.heappush(queue,(nc+math.dist(nxt,t),nc,nxt))
 return False
# Exact authored centerline plus conservative player shoulder along roads.
for r in W['landscape']['trail_graph']:
 bad=[];half=r['width']/2+5
 for a0,b0 in zip(r['points'],r['points'][1:]):
  length=math.dist(a0,b0);ux=(b0[0]-a0[0])/length;uy=(b0[1]-a0[1])/length
  for x,y in points(a0,b0):
   for k in (-half,0,half):
    xx=x-uy*k;yy=y+ux*k
    if (block:=blockers(W,xx,yy,edge=True)):bad.append((xx,yy,block))
 assert not bad,(r['id'],len(bad),bad[:5])
 print('road center/shoulders PASS',r['id'])
assert W['macro_position']==[6100,3940] and W['river']['width']==0 and not W['elevation']['water']
assert len(W['buildings'])==4
for b in W['buildings']:
 art=Image.open(ART/'web/assets'/('building-'+b['art_key']+'.png'))
 assert art.width==b['w']+4 and art.height>=96,(b['id'],art.size)
 door=next(p for p in W['pois'] if p['id']==b['id']+'_entrance');room=read(door['target_world'])
 floor=room['interior']['floor_bounds'];assert [floor[2]+16,floor[3]+16]==[b['w'],b['h']]
 assert door['target_spawn']==room['spawn'] and room['interior']['building_id']==b['id']
 assert room['interior']['parent_zone_id']==W['id'] and door['x']==b['x']+b['w']/2 and 14<=door['y']-b['y']-b['h']<=22
 ret=next(p for p in room['pois'] if p['kind']=='door')
 assert ret['target_world']==W['id'] and ret['target_spawn']==[door['x'],door['y']+4]
 assert not blockers(W,*ret['target_spawn'])
 assert reachable(W,W['spawn'],[door['x'],door['y']]),door
 for p in room['pois']:assert reachable(room,room['spawn'],[p['x'],p['y']]),p
 for key in ('resident_anchors','household_anchor','work_anchor','customer_anchor'):
  anchor=room['interior'].get(key)
  if key=='resident_anchors':
   for v in (anchor or {}).values():assert reachable(room,room['spawn'],v),(room['id'],key,v)
  elif anchor:assert reachable(room,room['spawn'],anchor),(room['id'],key,anchor)
 for prop in room['props']:
  im=Image.open(ART/'web/assets/interiors'/(prop['kind']+'.png'))
  aw=prop['art_width'];ah=round(im.height*aw/im.width)
  assert prop['x']-aw/2>=0 and prop['x']+aw/2<=room['width'] and prop['y']-ah+1>=0
 print('building, door pair, room/fixtures/POIs PASS',b['id'])
for poi in W['pois']:
 assert reachable(W,W['spawn'],[poi['x'],poi['y']]),poi
print('all exterior POIs reachable')
for npc in read('npcs'):
 if npc['world_id']!=W['id']:continue
 for goal in ('home','work','market','rest','food'):
  anchor=npc[goal]
  if 'building' in anchor:
   b=next(b for b in W['buildings'] if b['id']==anchor['building']);p=[b['x']+b['w']/2,b['y']+b['h']]
  else:p=anchor['point']
  offset=anchor.get('offset',[0,0]);p=[p[0]+offset[0],p[1]+offset[1]]
  assert reachable(W,W['spawn'],p),(npc['id'],goal,p)
 print('NPC authored anchor route PASS',npc['id'])
if not a.no_new_art:
 for name,size in [('village-tran-gate-post',(28,42)),('village-tran-market-stall',(64,52))]:
  im=Image.open(ART/'web/assets/village'/(name+'.png')); assert im.size==size and im.mode=='RGBA' and im.getchannel('A').getextrema()[0]==0
print('STATIC environment PASS; not runtime/QC release approval')
