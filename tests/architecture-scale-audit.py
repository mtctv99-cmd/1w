#!/usr/bin/env python3
"""Recompute actual building/room dimensions and visual annotations; report mismatches,
not a scale certification. --strict returns failure for unresolved proportional gates."""
import argparse,hashlib,json,math
from pathlib import Path
from PIL import Image
P=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser();parser.add_argument("project",type=Path);parser.add_argument("--scope",choices=["legacy","world-candidate"],default="legacy",help="legacy current published town/field; world-candidate historical frozen pre-correction West");parser.add_argument("--strict",action="store_true");parser.add_argument("--write",type=Path);args=parser.parse_args()
root=args.project.resolve()
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
config=json.loads((P/"building-scale-contract.json").read_text())
reference=config["scale"]
worlds={}
for p in sorted((root/"content").glob("*.json")):
 d=json.loads(p.read_text())
 if isinstance(d,dict) and "buildings" in d and "id" in d:worlds[d["id"]]=(p,d)
rooms={}
for _,(p,d) in worlds.items():
 if d.get("interior"):
  i=d["interior"];rooms.setdefault((i["parent_zone_id"],i["building_id"]),[]).append((p,d))
record=[];mismatches=[]
known_west="thanh_khe_tay_lo"
expected_instances={k:v for k,v in config["instances"].items() if args.scope=="world-candidate" or not k.startswith(known_west+"/")}
for zone,(f,d) in worlds.items():
 if d.get("interior") or (args.scope=="legacy" and zone==known_west):continue
 for b in d.get("buildings",[]):
  key=f'{zone}/{b["id"]}';kind=b["kind"]
  art=expected_instances.get(key)
  assert art is not None,"unreviewed building "+key
  if zone==known_west: assert kind==art, "historical West candidate art changed; use new-build proportional validator"
  data=config["art"][art];sprite=root/"web/assets"/f"building-{art}.png"
  with Image.open(sprite) as im:
   assert im.mode=="RGBA" and list(im.size)==data["size"],"asset changed "+art
   alpha=im.getchannel("A");assert alpha.getextrema()[0]==0
  door=data["door_rect_native"];width,height=data["size"];x,y,w,h=[b[k] for k in ("x","y","w","h")]
  scale=(w+4)/width;draw_h=math.floor(height*scale+.5)
  draw=[x-2,y+h-draw_h+2,w+4,draw_h]
  door_width=(door[2]-door[0])*scale;door_h=(door[3]-door[1])*draw_h/height
  door_center=x-2+(door[0]+door[2])*scale/2
  floor_budget=[w-2*reference["wall_margin_px"],h-2*reference["wall_margin_px"]]
  entry=[p for p in d.get("pois",[]) if p.get("kind")=="door" and any(p.get("target_world")==r["id"] for _,r in rooms.get((zone,b["id"]),[]))]
  assert len(entry)==(1 if rooms.get((zone,b["id"])) else 0),key
  warnings=[]
  min_w=reference["domestic_visual_door_min"][0] if art.startswith("home") else reference["public_visual_door_min"][0]
  min_h=reference["domestic_visual_door_min"][1] if art.startswith("home") else reference["public_visual_door_min"][1]
  if door_width<min_w or door_h<min_h:warnings.append("visual_door_smaller_than_target")
  rec={"zone":zone,"id":b["id"],"kind":kind,"source_content":str(f.relative_to(root)),"content_sha256":sha(f),"footprint":[x,y,w,h],"approx_collision_box":[x+5,y+20,w-10,h-18],"art_id":art,"art_sha256":sha(sprite),"native_size":[width,height],"render_rect":draw,"visual_height_adult_ratio":round(draw_h/reference["adult_px"],3),"manual_door_rect_native":door,"visual_door_size_drawn":[round(door_width,2),round(door_h,2)],"visual_door_center_x":round(door_center,2),"visual_eave_height_from_threshold":round((door[3]-data["eave_y_native"])*draw_h/height,2),"floor_budget":floor_budget,"floors":[]}
  if entry:
   e=entry[0];rec["entry"]={"id":e["id"],"point":[e["x"],e["y"]],"target":e["target_world"],"spawn":e["target_spawn"],"art_center_offset_x":round(e["x"]-door_center,2),"distance_in_front_of_base":e["y"]-(y+h),"switch":"actual F interaction radius34; no physical doorway hole through building collider"}
   if abs(e["x"]-door_center)>reference["door_center_tolerance_px"]:warnings.append("visual_entry_offset")
  for rf,room in sorted(rooms.get((zone,b["id"]),[]),key=lambda q:q[1]["interior"]["floor"]):
   meta=room["interior"];fx,fy,fw,fh=meta["floor_bounds"];floor=int(meta["floor"]);area=fw*fh/(w*h)
   fex=math.ceil((fw+2*reference["wall_margin_px"])/16)*16
   fey=math.ceil((fh+2*reference["wall_margin_px"])/16)*16
   if fw>floor_budget[0] or fh>floor_budget[1]:warnings.append(f"floor_{floor}_beyond_footprint")
   rec["floors"].append({"room_id":room["id"],"source":str(rf.relative_to(root)),"content_sha256":sha(rf),"floor":floor,"floor_bounds":[fx,fy,fw,fh],"scene_size":[room["width"],room["height"]],"ratio_width":round(fw/w,3),"ratio_depth":round(fh/h,3),"ratio_area_to_declared_footprint":round(area,3),"minimum_exterior_if_room_retained_tile16":[fex,fey],"door_and_stairs":[{"id":p["id"],"kind":p["kind"],"point":[p["x"],p["y"]],"target":p.get("target_world"),"spawn":p.get("target_spawn")} for p in room.get("pois",[]) if p["kind"] in ["door","stairs_up","stairs_down"]],"fixture_block_sizes":[{"id":p["id"],"block_size":p["block_size"],"point":[p["x"],p["y"]]} for p in room.get("props",[]) if p.get("block_size")]})
  if len(rec["floors"])>data["visible_storeys"] and art!="tea":warnings.append("floor_count_exceeds_visible_storeys")
  if art=="tea" and len(rec["floors"])==3:rec["storey_note"]="Two visibly built levels + attic under roof; current 224×176 attic cannot fit; physical headroom/roof slope not modeled."
  rec["mismatches"]=warnings
  record.append(rec)
  if warnings:mismatches.append(key)
assert set(expected_instances)=={f'{x["zone"]}/{x["id"]}' for x in record},"reviewed building removed or added; update contract"
gate_report=None
if args.scope=="world-candidate":
 gate_zone=worlds["thanh_khe_tay_lo"][1]
 gate=next(p for p in gate_zone["props"] if p["id"]=="tay_lo_court_gate")
 gate_path=root/"web/assets"/f'prop-{gate["kind"]}.png'
 with Image.open(gate_path) as im:
  a=im.getchannel("A");w,h=im.size
  rows=range(h-24,h-3);left,right=[],[]
  for yy in rows:
   l=r=w//2
   assert a.getpixel((l,yy))<=24
   while l>0 and a.getpixel((l-1,yy))<=24:l-=1
   while r<w-1 and a.getpixel((r+1,yy))<=24:r+=1
   left.append(l);right.append(r+1)
 open_px=[max(left),min(right)];assert open_px==[37,83],open_px
 walls=[p for p in gate_zone["props"] if p["id"].startswith(("tay_lo_wall_sw_","tay_lo_wall_se_"))]
 left_edge=max(p["x"]+p["block_size"][0]/2 for p in walls if p["x"]<gate["x"])
 right_edge=min(p["x"]-p["block_size"][0]/2 for p in walls if p["x"]>gate["x"])
 assert [left_edge,right_edge]==[683,729]
 gate_report={"id":gate["id"],"kind":gate["kind"],"point":[gate["x"],gate["y"]],"native":[w,h],"art_sha256":sha(gate_path),"visual_clear_native":open_px,"actual_wall_clear":[left_edge,right_edge],"physical_clear_width":right_edge-left_edge,"ground_actor_center_travel_width":right_edge-left_edge-2*reference["radius_px"],"note":"Ground passability aperture checked from authored wall boxes and generated alpha; exact real engine collision/actor mount path QA separate. Height clearance of mounted rider is not modeled in existing engine."}
report={"schema_version":1,"scope":args.scope,"basis":("actual published legacy town/field only; no certification of physical scale" if args.scope=="legacy" else "historical frozen pre-correction West candidate; no certification of physical scale"),"total_buildings":len(record),"enterable_buildings":sum("entry" in b for b in record),"floors":sum(len(b["floors"]) for b in record),"mismatch_buildings":len(mismatches),"contract":reference,"buildings":record,"gate":gate_report}
if args.write:args.write.write_text(json.dumps(report,ensure_ascii=False,indent=2)+"\n")
else:print(json.dumps(report,ensure_ascii=False,indent=2))
print(f'INTEGRITY PASS {len(record)} buildings / {report["enterable_buildings"]} doors / {report["floors"]} floors; proportional mismatch {len(mismatches)} buildings. STRICT physical scale gate {"FAIL" if mismatches else "PASS"}.')
if args.strict and mismatches:raise SystemExit(2)
