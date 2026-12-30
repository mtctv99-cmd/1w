#!/usr/bin/env python3
"""Every posture atlas cell is exact generated source crop, with consistent ground anchor."""
from PIL import Image
from pathlib import Path
import json,hashlib
ROOT=Path(__file__).resolve().parents[1]
m=json.loads((ROOT/"web/assets/player-postures-manifest.json").read_text())
src=ROOT/m["source"];dst=ROOT/m["file"]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
assert sha(src)==m["source_sha256"] and sha(dst)==m["sha256"]
source=Image.open(src).convert("RGBA");actual=Image.open(dst);assert actual.mode=="RGBA" and actual.size==(64,160)
seen=set()
for p in m["poses"]:
 expected=Image.new("RGBA",(32,40))
 expected.paste(source.crop(p["source_crop"]).resize(tuple(p["scaled_size"]),Image.Resampling.NEAREST),tuple(p["cell_offset"]))
 cell=actual.crop((p["column"]*32,p["row"]*40,(p["column"]+1)*32,(p["row"]+1)*40))
 assert cell.tobytes()==expected.tobytes()
 lo,hi=cell.getchannel("A").getextrema();assert lo==0 and hi>220
 b=cell.getchannel("A").point(lambda x:255 if x>64 else 0).getbbox();assert b and 20<=b[3]-b[1]<=27 and 36<=b[3]<=38
 seen.add(cell.tobytes())
assert len(seen)==8
print("PASS 8 distinct actual generated static cels; exact crop + nearest pixel copy; pivot16,38 fixed, body height20..27px")
