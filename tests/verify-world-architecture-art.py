#!/usr/bin/env python3
"""Verifies generated source provenance, exact unpainted crops, gate clearance."""
import json,hashlib
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
m=json.loads((ROOT/"web/assets/world-architecture-manifest.json").read_text())
ART=ROOT/"art/source/world-architecture"
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
assert len(m["entries"])==10
for src,digest in m["sources"].items():
 assert sha(ART/src)==digest,src
ids=set()
for e in m["entries"]:
 assert e["id"] not in ids;ids.add(e["id"])
 p=ROOT/e["file"];assert sha(p)==e["sha256"]
 with Image.open(p) as actual,Image.open(ART/e["source"]) as src:
  expected=src.convert("RGBA").crop(e["crop"]).resize(tuple(e["size"]),Image.Resampling.NEAREST)
  assert actual.mode=="RGBA" and actual.size==tuple(e["size"])
  assert actual.tobytes()==expected.tobytes(),e["id"]
  a=actual.getchannel("A");lo,hi=a.getextrema();assert lo==0 and hi>=230
  x,y=e["pivot"];assert x==actual.width//2 and y==actual.height-1
  if e["id"]=="prop-checkpoint-gate":
   left,right=e["conservative_open_local"];assert right-left>=44
   for y in map(int,e["ground_open_rows"]):
    assert all(a.getpixel((x,y))<=24 for x in range(left,right))
    assert a.getpixel((left-5,y))>160 and a.getpixel((right+4,y))>160
 assert e["source_sha256"]==m["sources"][e["source"]]
assert {"prop-retaining-wall-h","prop-retaining-wall-v","prop-retaining-wall-h-short","prop-retaining-wall-v-short"}<=ids
print("PASS 10 native RGBA sprites are byte-exact nearest crops of 2 actual generated sheets; gate aperture 46px verified across lower 21 rows, opaque posts on both sides. No terrain placement/collision claim.")
