#!/usr/bin/env python3
"""Independent author data check; no release/runtime certification."""
import argparse,json,math,collections
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument("--candidate",required=True,type=Path);a=p.parse_args();root=a.candidate
def read(path):return json.loads((root/path).read_text())
w=read("content/town.json");old=read("world/layout_sources/town-v08-source.json");npcs=read("content/npcs.json");oldn=read("world/layout_sources/npcs-v08-source.json");plan=read("world/geography/village-scale-layout-candidate.json")
err=[];notes=[];R=5
def ck(ok,msg):
 if not ok:err.append(msg)
B={v["id"]:v for v in w["buildings"]};O={v["id"]:v for v in w["pois"]};P={v["id"]:v for v in plan["buildings"]}
def box(b):return [b[k] for k in ("x","y","w","h")]
def overlaps(a,b):
 x,y,ww,h=a;u,v,ww2,h2=b;return x+ww>u and u+ww2>x and y+h>v and v+h2>y
def propbox(q):
 if q.get("block_size"):a,b=q["block_size"];return(q["x"]-a/2,q["y"]-b/2,a,b)
 r=q["radius"]+3 if q["radius"]>0 else 0
 return(q["x"]-r,q["y"]-r,2*r,2*r) if r else None
rv=w["river"];wp=w["width"];hp=w["height"];props=[(q,propbox(q)) for q in w["props"] if propbox(q)]
def blocked(x,y):
 if not(R<=x<=wp-R and R<=y<=hp-R):return True
 if x+R>rv["x"] and x-R<rv["x"]+rv["width"] and not any(y-R>lo and y+R<hi for lo,hi in rv["bridges"]):return True
 for b in B.values():
  if x+R>b["x"]+5 and x-R<b["x"]+b["w"]-5 and y+R>b["y"]+20 and y-R<b["y"]+b["h"]+2:return True
 for q,_ in props:
  if q.get("block_size"):
   aa,bb=q["block_size"]
   if abs(x-q["x"])<aa/2+R and abs(y-q["y"])<bb/2+R:return True
  elif math.hypot(x-q["x"],y-q["y"])<q["radius"]+3:return True
 return False
for k in ("id","macro_position","width","height","tile_size","spawn","river","mobs","trees"):ck(w[k]==old[k],"immutable field changed "+k)
for k in ("buildings","pois","props"):ck({v["id"] for v in w[k]}=={v["id"] for v in old[k]} and len(w[k])==len(old[k]),"stable ID changed "+k)
for q in old["pois"]:
 if q["kind"] in ("herb","ore","gate"):ck(q==O[q["id"]],"fixed resource/portal changed "+q["id"])
ck({n["id"] for n in npcs}=={n["id"] for n in oldn},"NPC identity changed")
for n in npcs:
 on=next(x for x in oldn if x["id"]==n["id"])
 for k in ("world_id","role","life","speed","shift"):ck(n.get(k)==on.get(k),"NPC stable metadata changed "+n["id"]+"/"+k)
for bid,b in B.items():
 ck(box(b)==P[bid]["proposed_bounds"],"actual footprint mismatch "+bid)
 for o in B.values():
  if o["id"]>bid:ck(not overlaps(box(b),box(o)),"overlapping footprint "+bid+"/"+o["id"])
 for q,r in props:ck(not overlaps(box(b),r),"physical prop overlaps footprint "+bid+"/"+q["id"])
 q=O[bid+"_entrance"];room=read("content/"+q["target_world"]+".json")
 ck([q["x"],q["y"]]==P[bid]["proposed_door"],"actual door differs "+bid)
 ck(q["target_spawn"]==room["spawn"],"entry spawn mismatch "+bid)
 ret=next(v for v in room["pois"] if v.get("target_world")==w["id"])
 ck(ret["target_spawn"]==P[bid]["proposed_return"] and math.dist(ret["target_spawn"],[q["x"],q["y"]])<=34 and not blocked(*ret["target_spawn"]),"actual return invalid "+bid)
for q,r in props:
 x,y,ww,hh=r;ck(0<=x and 0<=y and x+ww<=wp and y+hh<=hp,"physical prop beyond map "+q["id"])
# Dense independent sample both exact edges, centre and 1px intermediate
# road offsets. Off-world seam endpoints exempt only at actual corridor.
count=0;bad=[]
for road in w["design"]["road_graph"]:
 half=max(0,road["width"]/2-R)
 offs={-half,half,0,*range(math.ceil(-half),math.floor(half)+1)}
 for u,v in zip(road["points"],road["points"][1:]):
  d=math.dist(u,v);steps=max(1,math.ceil(d));dx=(v[0]-u[0])/d;dy=(v[1]-u[1])/d
  for i in range(steps+1):
   for off in offs:
    x=u[0]+dx*d*i/steps-dy*off;y=u[1]+dy*d*i/steps+dx*off;count+=1
    if blocked(x,y) and not(road["id"]=="main" and (x<5 or x>wp-5) and 271<=y<=291):bad.append((road["id"],round(x,2),round(y,2),off))
ck(not bad,f"actual dense full-road width blockers {bad[:12]}")
targets={"spawn":w["spawn"]};targets.update({q["id"]:[q["x"],q["y"]] for q in w["pois"] if q["kind"]!="gate"})
for n in npcs:
 if n["world_id"]!=w["id"]:continue
 for k in ("home","work","market","rest","food"):
  t=n[k];dx,dy=t.get("offset",[0,0])
  if "point" in t:x,y=t["point"]
  elif "poi" in t:x,y=O[t["poi"]]["x"],O[t["poi"]]["y"]
  else:b=B[t["building"]];x,y=b["x"]+b["w"]/2,b["y"]+b["h"]
  targets[n["id"]+"/"+k]=[x+dx,y+dy]
def safe(a,b):
 steps=max(1,math.ceil(math.dist(a,b)/.5))
 return all(not blocked(a[0]+(b[0]-a[0])*i/steps,a[1]+(b[1]-a[1])*i/steps) for i in range(steps+1))
nodes={(x,y) for x in range(5,wp-4,4) for y in range(5,hp-4,4) if not blocked(x,y)}
def closest(t):
 return next((q for q in sorted((q for q in nodes if math.dist(q,t)<=6),key=lambda q:math.dist(q,t)) if safe(t,q)),None)
start=closest(w["spawn"]);seen=set();queue=collections.deque()
if start:seen.add(start);queue.append(start)
while queue:
 x,y=queue.popleft()
 for q in [(x-4,y),(x+4,y),(x,y-4),(x,y+4)]:
  if q in nodes and q not in seen and safe((x,y),q):seen.add(q);queue.append(q)
for k,t in targets.items():ck(closest(t) in seen,"actual goal unreachable "+k+" "+str(t))
print(json.dumps({"result":"REJECT_SOURCE" if err else "ACTUAL_SOURCE_GEOMETRY_PASS_NOT_RUNTIME","road_samples":count,"road_blockers":len(bad),"reachable_nodes":len(seen),"free_nodes":len(nodes),"isolated_lattice_nodes":sorted(nodes-seen),"goals":len(targets),"physical_props":len(props),"errors":err},indent=2))
raise SystemExit(bool(err))
