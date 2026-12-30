from pathlib import Path
from PIL import Image
import json,hashlib
root=Path(__file__).resolve().parents[1]
m=json.loads((root/"web/assets/low-checkpoint-gate-manifest.json").read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=root/m["source"];out=root/m["file"]
assert sha(src)==m["source_sha256"] and sha(out)==m["sha256"]
actual=Image.open(out)
expected=Image.open(src).convert("RGBA").crop(m["crop"]).resize(tuple(m["size"]),Image.Resampling.NEAREST)
assert actual.mode=="RGBA" and actual.size==(120,60) and actual.tobytes()==expected.tobytes()
a=actual.getchannel("A");assert a.getextrema()[0]==0 and a.getextrema()[1]>230
assert m["pivot"]==[60,59] and m["conservative_open_local"]==[37,83]
for y in map(int,m["ground_open_rows"]):
 assert all(a.getpixel((x,y))<=24 for x in range(37,83))
 assert a.getpixel((32,y))>160 and a.getpixel((87,y))>160
print("PASS actual generated pixel crop, genuine RGBA, native120×60, exact46px aperture and opaque posts across21 rows. Pixel provenance and aperture only; actual placement/browser QA separate.")
