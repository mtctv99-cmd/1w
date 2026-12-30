#!/usr/bin/env python3
"""Audit actual existing atlas cels, not synthetic screenshots or mocked animation states."""
import sys,json,hashlib
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]).resolve()
assets=root/"web/assets"
def bounds(cell):
 return cell.getchannel("A").point(lambda q:255 if q>64 else 0).getbbox()
def metrics(im,indices,w,h,cols):
 vals=[]
 for n in set(indices):
  c=im.crop((n%cols*w,n//cols*h,(n%cols+1)*w,(n//cols+1)*h));b=bounds(c);assert b
  vals.append([b[2]-b[0],b[3]-b[1],b[3]])
 return {"width":[min(v[0] for v in vals),max(v[0] for v in vals)],"height":[min(v[1] for v in vals),max(v[1] for v in vals)],"bottom":[min(v[2] for v in vals),max(v[2] for v in vals)]}
result={"player":{},"npc":{}}
for name,w,h,cols,rows in [("swordsman.png",32,40,3,4),("swordsman-strike.png",64,64,4,4),("swordsman-punch.png",64,64,4,4),("swordsman-kick.png",64,64,4,4),("swordsman-dash.png",64,64,4,4),("mount-horse.png",96,96,4,4),("mount-flying-sword.png",96,96,4,4)]:
 im=Image.open(assets/name).convert("RGBA");assert im.size==(cols*w,rows*h)
 result["player"][name]=metrics(im,range(cols*rows),w,h,cols)
m=json.loads((assets/"npc-animations/manifest.json").read_text());w,h,cols=m["frame_width"],m["frame_height"],m["columns"]
for role,v in m["variants"].items():
 p=assets/"npc-animations"/v["file"];assert hashlib.sha256(p.read_bytes()).hexdigest()==v["sha256"]
 im=Image.open(p).convert("RGBA");assert im.width==cols*w and im.height%h==0
 output={}
 for action,clips in v["animations"].items():
  indices=[n for clip in clips.values() for n in clip["frames"]];assert all(0<=n<cols*im.height//h for n in indices)
  data=metrics(im,indices,w,h,cols)
  data["directions"]={d:len(clips[d]["frames"]) for d in clips}
  if action in {"idle","walk","carry_walk","carried","rest","work_cook"}:assert data["bottom"]==[49,49]
  output[action]=data
 result["npc"][role]=output
assert result["npc"]["infant-male"].keys()=={"carried"}
assert "run" not in result["npc"]["elder-male"]
assert result["npc"]["child-female"]["idle"]["height"]==[25,25]
print(json.dumps(result,indent=2))
