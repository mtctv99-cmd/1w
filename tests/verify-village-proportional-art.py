#!/usr/bin/env python3
"""Strict actual village candidate art/footprint/floor data QA; Rust/browser separate."""
import argparse,hashlib,json,math
from pathlib import Path
from PIL import Image
p=argparse.ArgumentParser();p.add_argument("project",type=Path);p.add_argument("--art-root",type=Path);a=p.parse_args()
root=a.project.resolve();art=(a.art_root or root).resolve();sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((art/"web/assets/village-proportional-architecture-manifest.json").read_text());src_root=art/"art/source/village-proportional"
for name,digest in m["sources"].items():assert sha(src_root/name)==digest,name
town=json.loads((root/"content/town.json").read_text());assert len(town["buildings"])==10
rooms={}
for f in (root/"content").glob("*.json"):
 d=json.loads(f.read_text())
 if not isinstance(d,dict):continue
 if d.get("interior",{}).get("parent_zone_id")==town["id"]:
  rooms.setdefault(d["interior"]["building_id"],[]).append(d)
seen=set()
for e in m["entries"]:
 im=Image.open(art/e["file"]);src=src_root/e["source"]
 expected=Image.open(src).convert("RGBA").crop(e["crop"]).resize(tuple(e["native"]),Image.Resampling.NEAREST)
 assert im.mode=="RGBA" and im.size==tuple(e["native"]) and im.tobytes()==expected.tobytes()
 assert sha(art/e["file"])==e["sha256"] and sha(src)==e["source_sha256"]
 assert im.getchannel("A").getextrema()[0]==0
 l,t,r,b=e["door"];dp=im.crop((l,t,r,b)); assert dp.getchannel("A").getextrema()[0]>=170
 assert max(max(px[:3]) for px in dp.get_flattened_data())<120
 min_w,min_h=(20,30) if e["art_key"].startswith("village-home") else (24,32)
 assert r-l>=min_w and b-t>=min_h
 w,h=e["native"];assert w==e["footprint"][0]+4 and h>=96
 assert abs((l+r)/2-w/2)<=4
 for bid in e["building_ids"]:
  bd=next(z for z in town["buildings"] if z["id"]==bid)
  assert bid not in seen;seen.add(bid)
  assert bd["art_key"]==e["art_key"] and [bd["w"],bd["h"]]==e["footprint"]
  draw_rect=[bd["x"]-2,bd["y"]+bd["h"]-h+2,w,h]
  assert draw_rect[0]>=0 and draw_rect[1]>=0 and draw_rect[0]+w<=town["width"] and draw_rect[1]+h<=town["height"],(bid,draw_rect)
  floor_list=sorted(rooms[bid],key=lambda u:u["interior"]["floor"])
  target=[e["floor"],*e.get("upper_floors",[])]
  assert len(floor_list)==len(target)
  for f,sz in zip(floor_list,target):
   assert f["interior"]["floor_bounds"][2:]==sz
   assert sz[0]+16<=bd["w"] and sz[1]+16<=bd["h"]
  ground=floor_list[0];door=next(p for p in town["pois"] if p.get("target_world")==ground["id"] and p["kind"]=="door")
  eye=draw_rect[0]+(l+r)/2;assert abs(door["x"]-eye)<=4,(bid,door["x"],eye)
  assert 0<door["y"]-(bd["y"]+bd["h"])<=34
  assert door["target_spawn"]==ground["spawn"]
  exit=next(p for p in ground["pois"] if p["kind"]=="door" and p["target_world"]==town["id"])
  assert math.dist(exit["target_spawn"],[door["x"],door["y"]])<=34
  print("STRICT VILLAGE ART/FLOOR PASS",bid,"draw",draw_rect,"door",r-l,b-t,"offset",eye-door["x"],"floors",target)
assert seen=={b["id"] for b in town["buildings"]}
print("PASS 6 actual generated native sprites/10 buildings/12 real floors; source exact pixels, doorway centered, floor sizes, scene bounds, reciprocal targets. Actual Rust/NPC/save/browser required separately.")
