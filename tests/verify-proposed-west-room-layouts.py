#!/usr/bin/env python3
"""Static proposed floor route check; NOT authoritative Rust or placement QA."""
import json
from collections import deque
from pathlib import Path
m=json.loads((Path(__file__).resolve().parents[1]/"proposed-west-room-layouts.json").read_text());r=m["radius"]
for d in m["rooms"]:
 x,y,w,h=d["floor_bounds"];ew,eh=d["proposed_exterior_size"]
 assert w+16==ew and h+16==eh
 def free(p):
  px,py=p
  return x+r<=px<=x+w-r and y+r<=py<=y+h-r and not any(abs(px-q["point"][0])<q["block"][0]/2+r and abs(py-q["point"][1])<q["block"][1]/2+r for q in d["props"])
 s=tuple(d["spawn"]);assert free(s),d["id"]
 todo=deque([s]);seen={s}
 while todo:
  a,b=todo.popleft()
  for k in ((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
   if k not in seen and free(k):seen.add(k);todo.append(k)
 for p in d["pois"]: assert tuple(p["point"]) in seen,(d["id"],p["id"])
 print("DESIGN-ONLY static radius5 room path connectivity PASS",d["id"],len(seen),"positions; actual exterior, Rust, migration and browser NOT tested.")
