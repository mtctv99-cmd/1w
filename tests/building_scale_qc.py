#!/usr/bin/env python3
"""Independent building proportions/placement checks on actual candidate data.
Legacy defects remain visible, not grandfathered as proportional certification.
Measured door annotations must refer to actual PNG and observed conservative opening.
No game code, source data or saves are edited.
"""
import argparse,collections,hashlib,json,math
from pathlib import Path
from PIL import Image
P=argparse.ArgumentParser()
P.add_argument("--candidate",type=Path,required=True)
P.add_argument("--previous",type=Path,required=True)
P.add_argument("--measurements",type=Path,help="independent actual PNG door measurement JSON")
P.add_argument("--scope",choices=("new","all"),default="new")
A=P.parse_args();R=A.candidate.resolve();OLD=A.previous.resolve()
issues=[];report=[];metrics={}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def issue(level,code,msg):issues.append({"severity":level,"code":code,"message":msg})
def check(ok,code,msg,level):
 if not ok:issue(level,code,msg)
def worlds(root):
 d={}
 for p in (root/"content").glob("*.json"):
  w=json.loads(p.read_text())
  if isinstance(w,dict) and "id" in w and "buildings" in w and "pois" in w:d[w["id"]]=w
 return d
W=worlds(R);O=worlds(OLD)
measurements={}
if A.measurements:
 j=json.loads(A.measurements.read_text());measurements={(v["zone_id"],v["building_id"]):v for v in j["buildings"]}
def building_key(b):
 if b.get("art_key"):return b["art_key"]
 kind=b["kind"];return {"home_c":"home_a","home_f":"home_a","home_d":"home_b","home_e":"home_b"}.get(b["id"],b["id"]) if kind=="home" else kind
def rect_overlap(a,b,eps=0):
 x,y,w,h=a;u,v,s,t=b
 return x+w>u+eps and u+s>x+eps and y+h>v+eps and v+t>y+eps
def bbox_prop(p):
 if p.get("block_size"):
  a,b=p["block_size"];return(p["x"]-a/2,p["y"]-b/2,a,b)
 if p["radius"]>0:
  r=p["radius"]+3;return(p["x"]-r,p["y"]-r,2*r,2*r)
 return None
def colliders(w,x,y):
 radius=5
 if not(radius<=x<=w["width"]-radius and radius<=y<=w["height"]-radius):return True
 if w.get("interior"):
  a,b,c,d=w["interior"]["floor_bounds"]
  if not(a+radius<=x<=a+c-radius and b+radius<=y<=b+d-radius):return True
 v=w["river"]
 if x+radius>v["x"] and x-radius<v["x"]+v["width"] and not any(y-radius>a and y+radius<b for a,b in v["bridges"]):return True
 for q in w["buildings"]:
  if x+radius>q["x"]+5 and x-radius<q["x"]+q["w"]-5 and y+radius>q["y"]+20 and y-radius<q["y"]+q["h"]+2:return True
 for a,b in w.get("trees",[]):
  if math.hypot(x-a,y-b-9)<9:return True
 for p in w["props"]:
  if p.get("block_size"):
   a,b=p["block_size"]
   if abs(x-p["x"])<a/2+radius and abs(y-p["y"])<b/2+radius:return True
  elif p["radius"]>0 and math.hypot(x-p["x"],y-p["y"])<p["radius"]+3:return True
 return False
def safe_path(w,a,b):
 n=max(1,math.ceil(math.dist(a,b)/.5))
 return all(not colliders(w,a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n) for i in range(n+1))
def room_nav(w,level):
 x,y,fw,fh=w["interior"]["floor_bounds"];sid=w["id"]
 # Physical fixture boxes should sit on their modeled floor and not overlap.
 fixtures=[(p,bbox_prop(p)) for p in w["props"] if bbox_prop(p)]
 for i,(a,box) in enumerate(fixtures):
  bx,by,bw,bh=box
  check(x-.01<=bx and y-.01<=by and bx+bw<=x+fw+.01 and by+bh<=y+fh+.01,"FIXTURE_OUTSIDE_FLOOR",sid+"/"+a["id"],level)
  for b,other in fixtures[i+1:]:
   check(not rect_overlap(box,other,.01),"FIXTURE_OVERLAP",sid+"/"+a["id"]+" <> "+b["id"],level)
 # Actual floor connected-component with radius 5, 2px lattice, cardinal
 # edges sampled 0.5px; link precise anchors to nearby accessible lattice.
 nodes={(a,b) for a in range(math.ceil(x+5),math.floor(x+fw-5)+1,2) for b in range(math.ceil(y+5),math.floor(y+fh-5)+1,2) if not colliders(w,a,b)}
 targets={"spawn":w["spawn"]}
 for p in w["pois"]:targets[p["id"]]=[p["x"],p["y"]]
 m=w["interior"]
 for k in ("household_anchor","work_anchor","customer_anchor"):
  if m.get(k):targets[k]=m[k]
 targets.update(m.get("resident_anchors",{}))
 def nearest(t):
  choices=sorted((p for p in nodes if math.dist(p,t)<=4),key=lambda p:math.dist(p,t))
  return next((p for p in choices if safe_path(w,t,p)),None)
 start=nearest(targets["spawn"]);reached=set()
 if start:
  queue=collections.deque([start]);reached.add(start)
  while queue:
   a,b=queue.popleft()
   for p in [(a-2,b),(a+2,b),(a,b-2),(a,b+2)]:
    if p in nodes and p not in reached and safe_path(w,(a,b),p):reached.add(p);queue.append(p)
 check(start is not None,"ROOM_SPAWN_BLOCKED",sid,level)
 for k,t in targets.items():
  n=nearest(t);check(n is not None and n in reached,"ROOM_UNREACHABLE_ANCHOR",sid+"/"+k,level)
 return {"fixture_colliders":len(fixtures),"free_lattice_nodes":len(nodes),"spawn_connected_nodes":len(reached),"anchors":len(targets)}
def unchanged(z,b,rooms):
 old=O.get(z);ob=next((x for x in old.get("buildings",[]) if x["id"]==b["id"]),None) if old else None
 art="web/assets/building-"+building_key(b)+".png"
 current=R/art;prior=OLD/art
 same_art=current.is_file() and prior.is_file() and sha(current)==sha(prior)
 return b==ob and same_art and all(O.get(r["id"])==r for r in rooms)
# Actual visible adult silhouette measurement (native 3x4 walking/idle atlas,
# 32x40 cels used unscaled in ground render; alpha>=32).
adult=R/"web/assets/swordsman.png"
with Image.open(adult) as im:
 check(im.size==(96,160),"ADULT_ATLAS_UNREVIEWED","Expected native 32x40 x3x4 adult ground atlas","P1")
 boxes=[]
 for row in range(4):
  for col in range(3):
   a=im.crop((col*32,row*40,(col+1)*32,(row+1)*40)).convert("RGBA").getchannel("A").point(lambda a:255 if a>=32 else 0).getbbox()
   if a:boxes.append((a[2]-a[0],a[3]-a[1]))
 metrics["adult_visible"]={"png_sha256":sha(adult),"width_range":[min(x for x,_ in boxes),max(x for x,_ in boxes)],"height_range":[min(y for _,y in boxes),max(y for _,y in boxes)]}
legacy=collections.defaultdict(list)
for zid,w in W.items():
 if w.get("interior"):continue
 buildings=w["buildings"]
 for b in buildings:
  bid=b["id"];rooms=sorted([r for r in W.values() if r.get("interior",{}).get("parent_zone_id")==zid and r["interior"]["building_id"]==bid],key=lambda r:r["interior"]["floor"])
  if not rooms:continue
  level="P2" if A.scope=="new" and unchanged(zid,b,rooms) else "P1";new=level=="P1"
  key=f"{zid}/{bid}";rect=tuple(b[k] for k in ("x","y","w","h"))
  entry=[p for p in w["pois"] if p.get("kind")=="door" and p.get("target_world") in {r["id"] for r in rooms}]
  rec={"zone_id":zid,"building_id":bid,"strict_scope":new,"footprint":rect,"floors":[]}
  check(len(entry)==1,"BUILDING_ENTRY",key,level)
  if new:
   check(0<=rect[0] and 0<=rect[1] and rect[0]+rect[2]<=w["width"] and rect[1]+rect[3]<=w["height"],"BUILDING_OUTSIDE_ZONE",key,level)
   for other in buildings:
    if other["id"]!=bid:check(not rect_overlap(rect,tuple(other[k] for k in ("x","y","w","h"))),"BUILDING_FOOTPRINT_OVERLAP",key+" <> "+other["id"],level)
  for r in rooms:
   fx,fy,fw,fh=r["interior"]["floor_bounds"];ratio=fw*fh/(b["w"]*b["h"]);fit=fw<=b["w"]-16 and fh<=b["h"]-16
   floor={"room_id":r["id"],"floor":r["interior"]["floor"],"floor_bounds":[fx,fy,fw,fh],"scene_canvas":[r["width"],r["height"]],"floor_footprint_area_ratio":round(ratio,4),"fits_8px_wall_margin":fit}
   rec["floors"].append(floor)
   check(fit,"FLOOR_EXCEEDS_FOOTPRINT",f"{key}/{r['id']}: floor {fw}x{fh}, footprint {b['w']}x{b['h']}, ratio {ratio:.3f}",level)
   if not new and not fit:legacy[key].append(round(ratio,3))
   if new:
    check(0<=fx and 0<=fy and fx+fw<=r["width"] and fy+fh<=r["height"],"FLOOR_OUTSIDE_SCENE",r["id"],level)
    floor.update(room_nav(r,level))
    for p in r["pois"]:
     if p["kind"] in ("door","stairs_up","stairs_down"):
      dst=W.get(p.get("target_world"))
      check(dst is not None and p.get("target_spawn") is not None,"MISSING_ROOM_LINK",r["id"]+"/"+p["id"],level)
      if dst and p.get("target_spawn"):
       check(not colliders(dst,*p["target_spawn"]),"ROOM_RETURN_BLOCKED",r["id"]+"/"+p["id"],level)
       check(any(q.get("target_world")==r["id"] for q in dst["pois"]),"ROOM_LINK_NOT_RECIPROCAL",r["id"]+"/"+p["id"],level)
  if new and len(entry)==1:
   p=entry[0];dst=W[p["target_world"]];check(not colliders(w,p["x"],p["y"]) and not colliders(dst,*p["target_spawn"]),"BUILDING_ENTRY_COLLIDER",key,level)
   exits=[q for r in rooms for q in r["pois"] if q.get("target_world")==zid]
   check(len(exits)==1,"BUILDING_EXIT_COUNT",key,level)
   if len(exits)==1:
    d=math.dist(exits[0]["target_spawn"],[p["x"],p["y"]]);check(d<=34,"RETURN_TOO_FAR_FROM_ENTRY",f"{key}: {d:.2f}px outside actual interaction radius",level)
    rec["actual_outer_return_distance"]=round(d,2)
   m=measurements.get((zid,bid))
   if not m:issue("P1","DOOR_VISUAL_MEASUREMENT_MISSING",key+" requires independently measured actual PNG opening and final browser adult/door scale proof")
   else:
    art=R/m["runtime_asset"];expected=R/"web/assets"/("building-"+building_key(b)+".png")
    check(art.resolve()==expected.resolve(),"DOOR_ART_RUNTIME_KEY",key,level)
    check(art.is_file() and m["runtime_sha256"]==sha(art),"DOOR_ART_CHANGED",key,level)
    if art.is_file():
     with Image.open(art) as im:
      x0,y0,x1,y1=m["door_rect_native"]
      check(0<=x0<x1<=im.width and 0<=y0<y1<=im.height,"DOOR_MEASUREMENT_RANGE",key,level)
      if m.get("review_method")=="opaque_dark_recess":
       pixels=list(im.convert("RGBA").crop((x0,y0,x1,y1)).getdata())
       fraction=sum(alpha>=230 and (.2126*r+.7152*g+.0722*b)<=80 for r,g,b,alpha in pixels)/max(1,len(pixels))
       check(fraction>=.95,"DOOR_RECESS_NOT_VISIBLE",f"{key}: actual opaque dark region fraction {fraction:.3f}",level)
      # Exact ordinary building renderer: x-2, width w+4, uniform rounded height.
      dw=b["w"]+4;dh=math.floor(im.height*dw/im.width+.5)
      width=(x1-x0)*dw/im.width;height=(y1-y0)*dh/im.height
      center=b["x"]-2+(x0+x1)/2*dw/im.width
      public=m.get("usage")!="domestic";minw,minh=(24,32) if public else (20,30)
      check(width>=max(minw,metrics["adult_visible"]["width_range"][1]) and height>=max(minh,.9*metrics["adult_visible"]["height_range"][1]),"VISUAL_DOOR_UNDERSIZED",f"{key}: {width:.2f}x{height:.2f}",level)
      check(abs(center-p["x"])<=4,"VISUAL_DOOR_MISALIGNED",f"{key}: {abs(center-p['x']):.2f}px",level)
      check(0<=p["y"]-(b["y"]+b["h"]+2)<=20,"ENTRY_NOT_AT_FACADE",key,level)
      # A reduced actual roof-attic is not a third full facade storey. Require
      # explicit independent roof-window measurement and smaller physical floor.
      storeys=m.get("visible_storeys",0);attic=m.get("attic_roof_review")
      attic_ok=False
      if attic and len(rooms)==storeys+1 and storeys>=1:
       a0,b0,a1,b1=attic["dormer_rect_native"]
       top=rooms[-1];prev=rooms[-2]
       tx,ty=top["interior"]["floor_bounds"][2:];px,py=prev["interior"]["floor_bounds"][2:]
       attic_ok=(top["id"]==attic["room_id"] and "attic" in top["id"] and 0<=a0<a1<=im.width and 0<=b0<b1<y0 and tx<px and ty<py and tx*ty<.75*px*py)
      check(storeys>=len(rooms) or attic_ok,"VISIBLE_STOREYS_MISMATCH",key,level)
      rec["measured_door"]={"drawn_px":[round(width,2),round(height,2)],"center_error_px":round(abs(center-p["x"]),2),"actual_browser_evidence":"separate required","source_annotation":m.get("review_method","")}
  report.append(rec)
metrics["legacy_unchanged_debt"]={k:v for k,v in legacy.items()}
metrics["legacy_oversize_ratio_range"]=[min(x for v in legacy.values() for x in v),max(x for v in legacy.values() for x in v)] if legacy else []
failed=any(e["severity"] in ("P0","P1") for e in issues)
print(json.dumps({"result":"BLOCKED" if failed else "SCALE_DATA_PASS_BROWSER_PENDING","scope":A.scope,"metrics":metrics,"buildings":report,"findings":issues},indent=2))
raise SystemExit(1 if failed else 0)
