#!/usr/bin/env python3
"""Pixel-exact actual generated source provenance, tile seam, pivot, and color tests."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image, ImageOps
from extract import blend_edge
R=Path(__file__).resolve().parent;m=json.loads((R/"assets/manifest.json").read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
source={}
for s in m["sources"]:
 p=R/s["file"];assert sha(p)==s["sha256"]
 im=Image.open(p);assert list(im.size)==s["dimensions"];source[s["file"]]=im.copy();im.close()
ground=props=0;means={}
for a in m["assets"]:
 p=R/"assets"/a["file"];im=Image.open(p)
 assert sha(p)==a["sha256"] and im.mode==a["mode"] and list(im.size)==[a["width"],a["height"]]
 raw=source[a["source"]].crop(tuple(a["source_rect_xyxy"]))
 if a["type"]=="repeating-ground":
  assert im.size==(64,64) and im.mode=="RGB"
  x=np.asarray(im);assert np.array_equal(x[:,0],x[:,-1]) and np.array_equal(x[0],x[-1])
  sample=np.asarray(ImageOps.fit(raw.convert("RGB"),(64,64),method=Image.Resampling.BOX),dtype=float)
  exp=blend_edge(Image.fromarray(np.clip(np.rint(sample+np.asarray(a["color_delta"])),0,255).astype(np.uint8),"RGB"))
  assert im.tobytes()==exp.tobytes()
  means[a["id"]]=x.mean((0,1));ground+=1
 else:
  assert im.mode=="RGBA" and a["anchor_xy"]==[im.width//2,im.height-1]
  alp=np.asarray(im.getchannel("A"));assert alp.min()==0 and alp.max()>=245
  assert not alp[0].any() and not alp[-1].any() and not alp[:,0].any() and not alp[:,-1].any()
  assert 0.02<(alp>16).mean()<.98
  raw=raw.convert("RGBA");raw.putalpha(raw.getchannel("A").point(lambda al:0 if al<24 else 255 if al>=245 else al))
  w=round(raw.width*a["uniform_scale"]);h=round(raw.height*a["uniform_scale"])
  exp=Image.new("RGBA",im.size);exp.alpha_composite(raw.resize((w,h),Image.Resampling.NEAREST),(im.width//2-w//2,im.height-1-h))
  assert im.tobytes()==exp.tobytes(),a["id"]
  props+=1
 assert a["collision"].startswith("visual only")
ref=np.asarray(source["source/grass-reference.png"].convert("RGB"),dtype=float).mean((0,1))
assert np.all(np.abs(ref-means["meadow"])<3),(ref,means["meadow"])
for i in range(3):
 assert min(means["meadow"][i],means["forest-floor"][i])<=means["forest-edge"][i]<=max(means["meadow"][i],means["forest-floor"][i])
assert ground==4 and props==14 and len(source)==4
print(f"PASS: {ground} exact repeating tiles / {props} transparent native props; all {ground+props} hashes, original source pixel provenance, repeat edges and anchors validated. Meadow RGB difference from actual game grass={np.round(means['meadow']-ref,2).tolist()}.")
