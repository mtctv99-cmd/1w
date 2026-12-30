#!/usr/bin/env python3
"""Strict proportional checks for newly authored West only. Legacy town remains uncorrected.
Actual authored JSON + generated source PNGs; not a replacement for Rust/browser QA."""
import argparse,hashlib,json
from collections import deque
from pathlib import Path
from PIL import Image
parser=argparse.ArgumentParser()
parser.add_argument("project",type=Path,help="Repo with actual authored content")
parser.add_argument("--art-root",type=Path,help="Separate generated source+runtime assets when staging")
parser.add_argument("--fixture-root",type=Path,help="Actual existing interior art repository during staging")
args=parser.parse_args();project=args.project.resolve();root=(args.art_root or project).resolve();fr=(args.fixture_root or project).resolve()
m=json.loads((root/"web/assets/west-proportional-architecture-manifest.json").read_text());sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
for src,d in m["sources"].items():assert sha(root/"art/source/world-architecture-proportional"/src)==d
west=json.loads((project/"content/tay_lo.json").read_text());assert len(west["buildings"])==2
radius=5;adult=32
for e in m["entries"]:
 b=next(b for b in west["buildings"] if b["id"]==e["building_id"])
 assert b["kind"]==e["kind"]
 assert [b["w"],b["h"]]==e["footprints"]
 assert e["native"][0]==b["w"]+4
 assert e["native"][1]>=adult*3
 assert e["pivot"]==[e["native"][0]//2,e["native"][1]-1]
 art=root/e["file"];src=root/"art/source/world-architecture-proportional"/e["source"]
 im=Image.open(art);expected=Image.open(src).convert("RGBA").crop(e["source_crop"]).resize(tuple(e["native"]),Image.Resampling.NEAREST)
 assert im.mode=="RGBA" and im.size==tuple(e["native"]) and im.tobytes()==expected.tobytes()
 assert sha(art)==e["sha256"] and sha(src)==e["source_sha256"]
 assert im.getchannel("A").getextrema()[0]==0
 l,t,r,bt=e["door_rect_native"];assert r-l>=24 and bt-t>=32
 visual=im.crop((l,t,r,bt));assert visual.getchannel("A").getextrema()[0]>=170 and max(max(p[:3]) for p in visual.getdata())<120
 room_file="thanh_khe_tay_lo_tinh_quan_ground.json" if b["id"]=="tay_lo_tinh_quan" else "thanh_khe_tay_lo_guest_ground.json"
 room=json.loads((project/"content"/room_file).read_text())
 x,y,w,h=room["interior"]["floor_bounds"];assert [w,h]==e["floor"]
 assert w+16==b["w"] and h+16==b["h"]
 assert room["interior"]["building_id"]==b["id"] and room["interior"]["parent_zone_id"]==west["id"]
 door=next(p for p in west["pois"] if p["kind"]=="door" and p["target_world"]==room["id"])
 assert door["target_spawn"]==room["spawn"]
 # Actual renderer ground art origin is x-2; no stretched asset. Visual center tolerance <=4.
 offset=round(b["x"]-2+(l+r)/2-door["x"],3);assert abs(offset)<=4 and offset==e["entry_x_offset"]
 assert 0<door["y"]-(b["y"]+b["h"])<=34
 exit=next(p for p in room["pois"] if p["kind"]=="door")
 assert exit["target_world"]==west["id"] and exit["target_spawn"][0]==door["x"]
 assert ((room["spawn"][0]-exit["x"])**2+(room["spawn"][1]-exit["y"])**2)**.5>34
 def free(px,py):
  return x+radius<=px<=x+w-radius and y+radius<=py<=y+h-radius and not any(p.get("block_size") and abs(px-p["x"])<p["block_size"][0]/2+radius and abs(py-p["y"])<p["block_size"][1]/2+radius for p in room["props"])
 assert free(*room["spawn"]);seen={tuple(room["spawn"])};q=deque(seen)
 while q:
  a,c=q.popleft()
  for pt in ((a-1,c),(a+1,c),(a,c-1),(a,c+1)):
   if pt not in seen and free(*pt):seen.add(pt);q.append(pt)
 assert all((p["x"],p["y"]) in seen for p in room["pois"])
 for p in room["props"]:
  image=Image.open(fr/"web/assets/interiors"/(p["kind"]+".png"))
  aw=p["art_width"];ah=round(image.height*aw/image.width)
  assert p["x"]-aw/2>=0 and p["x"]+aw/2<=room["width"] and p["y"]-ah+1>=0 and p["y"]+1<=room["height"]
  if p.get("block_size"):
   bw,bh=p["block_size"];assert x<=p["x"]-bw/2 and p["x"]+bw/2<=x+w and y<=p["y"]-bh/2 and p["y"]+bh/2<=y+h
 print("STRICT WEST PROPORTION DATA PASS",b["id"],"footprint",e["footprints"],"floor",e["floor"],"door",r-l,bt-t,"offset",offset,"static connected",len(seen))
 assert sum(p["kind"]=="rest" for p in room["pois"])==(2 if b["id"]=="tay_lo_guest_house" else 0)
print("WEST NEW-BUILD proportion data/art gates passed; actual Rust, travel, save and browser visual independently required. Legacy village NOT fixed.")
