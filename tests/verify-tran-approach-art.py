"""Verify native ImageGen sprites independently of placement/runtime QA."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image

parser=argparse.ArgumentParser()
parser.add_argument("root", nargs="?",type=Path,default=Path(__file__).resolve().parents[1])
root=parser.parse_args().root
m=json.loads((root/"web/assets/tran-approach-art-manifest.json").read_text())
sha=lambda p: hashlib.sha256((root/p).read_bytes()).hexdigest()
expected={
    "village-tran-gate-post":([28,42],[12,10]),
    "village-tran-market-stall":([64,52],[48,24]),
}
assert {e["kind"] for e in m["entries"]}==set(expected) and len(m["entries"])==2
for e in m["entries"]:
    key=e["kind"]
    assert sha(e["source"])==e["source_sha256"] and sha(e["file"])==e["sha256"],key
    src=Image.open(root/e["source"])
    n=Image.open(root/e["file"])
    assert src.mode=="RGBA" and list(src.size)==e["source_size"],key
    assert n.mode=="RGBA" and (e["native"],e["block_size"])==expected[key],key
    assert list(n.size)==e["native"],key
    x0,y0,x1,y1=e["crop"]; w,h=n.size
    assert 0<=x0<x1<=src.width and 0<=y0<y1<=src.height and (x1-x0)*h==(y1-y0)*w,key
    raw=src.crop(e["crop"]).resize(n.size,Image.Resampling.NEAREST)
    exact=[(r,g,b,255) if a>=128 else (0,0,0,0) for r,g,b,a in raw.getdata()]
    assert list(n.getdata())==exact,key
    assert {a for r,g,b,a in n.getdata()}=={0,255},key
    assert e["pivot"]==[w//2,h-1] and w==e["art_width"],key
    assert list(n.getbbox())==e["visible_bbox"],key
    if key=="village-tran-gate-post":
        # Opaque stone footing is exactly 12px wide centered at pixel14.
        assert n.getchannel("A").crop((0,40,w,41)).getbbox()==(8,0,20,1),key
        assert n.getchannel("A").crop((0,41,w,42)).getbbox() is None,key
        assert n.getbbox()[3]-n.getbbox()[1]>=h*.9,key
    else:
        # Transparent gap under the canopy is genuinely open.
        assert n.getchannel("A").crop((21,21,43,25)).getextrema()==(0,0),key
        assert n.getbbox()[2]-n.getbbox()[0]>=w*.9,key
    print(f"PASS {key}: exact source transform, alpha, native {w}×{h}, pivot {e['pivot']}, blocker allowance {e['block_size']}")
print("PASS both generated props. Actual engine and in-world visuals require independent QA.")
