from pathlib import Path
from PIL import Image
import json,hashlib
ROOT=Path(__file__).resolve().parents[3]
source=ROOT/"art/source/world-architecture/low-checkpoint-gate-source.png"
ref=ROOT.parent/"1w-world-architecture-next/web/assets/prop-checkpoint-gate.png"
out=ROOT/"web/assets/prop-checkpoint-gate-low.png"
crop=[298,267,1368,765]
with Image.open(source) as im: Image.Image.save(im.convert("RGBA").crop(crop).resize((120,60),Image.Resampling.NEAREST),out)
alpha=Image.open(out).getchannel("A"); intervals={}
for y in range(36,57):
 assert alpha.getpixel((60,y))<=24
 l=r=60
 while l>0 and alpha.getpixel((l-1,y))<=24:l-=1
 while r<119 and alpha.getpixel((r+1,y))<=24:r+=1
 intervals[str(y)]=[l,r+1]
 assert all(alpha.getpixel((x,y))<=24 for x in range(37,83))
 assert alpha.getpixel((32,y))>160 and alpha.getpixel((87,y))>160
opening=[max(v[0] for v in intervals.values()),min(v[1] for v in intervals.values())]
assert opening==[37,83]
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest={"schema_version":1,"status":"optional_visual_alternate_not_approved_for_runtime","id":"prop-checkpoint-gate-low","replace_candidate":"prop-checkpoint-gate","generated_with":"OpenAI built-in ImageGen; referenced existing art, not composited/programmatically drawn","reference":"prop-checkpoint-gate.png from approved architecture kit","reference_sha256":sha(ref),"source":str(source.relative_to(ROOT)),"source_sha256":sha(source),"crop":crop,"processing":"crop and nearest-neighbor native 120×60 resize; source aspect slightly corrected from 2.15 to 2.0 to fit low gate design; no added pixel","file":str(out.relative_to(ROOT)),"sha256":sha(out),"size":[120,60],"alpha":True,"pivot":[60,59],"orientation":"east-west span, south-front","anchor_candidate":[706,344],"conservative_open_local":opening,"ground_open_rows":intervals,"world_open_conservative":[683,729],"geometry":"same existing gate footprint and center opening, two post colliders unchanged; no scene edits"}
(ROOT/"web/assets/low-checkpoint-gate-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("Alternating gate native dimensions=120×60, anchor=60,59, measured alpha opening=46 across lower21 rows; SHA",sha(out))
