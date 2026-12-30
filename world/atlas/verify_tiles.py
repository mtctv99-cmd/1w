#!/usr/bin/env python3
"""Verify generated pixels, overlap, dimensions, source hashes, and exact geography masks."""
import argparse, hashlib,json,math,random
from pathlib import Path
import numpy as np
from PIL import Image

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def contains(p,poly):
    x,y=p;inside=False
    for a,b in zip(poly,poly[1:]+poly[:1]):
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return inside
def distance(p,poly):
    out=float("inf")
    for a,b in zip(poly,poly[1:]+poly[:1]):
        vx,vy=b[0]-a[0],b[1]-a[1];n=vx*vx+vy*vy
        t=max(0,min(1,((p[0]-a[0])*vx+(p[1]-a[1])*vy)/n)) if n else 0
        out=min(out,math.hypot(p[0]-a[0]-t*vx,p[1]-a[1]-t*vy))
    return out

p=argparse.ArgumentParser();p.add_argument("--world",required=True,type=Path);p.add_argument("--art",required=True,type=Path);p.add_argument("--master",required=True,type=Path);p.add_argument("--out",required=True,type=Path);p.add_argument("--qa-dir",type=Path);a=p.parse_args()
m=json.loads((a.out/"manifest.json").read_text());world=json.loads(a.world.read_text())
assert m["world_sha256"]==digest(a.world) and m["generated_source_sha256"]==digest(a.art)
assert m["master_sha256"]==digest(a.master)
assert m["bounds"]==world["coordinate_system"]["bounds"]
x0,y0,x1,y1=m["bounds"];polys=[world["continent"]["coastline"],*[i["polygon"] for i in world["islands"]]]
g=m["gutter"];samples=seams=tiles=0
for l in m["levels"]:
    w,h=l["width"],l["height"]
    mask=np.asarray(Image.open((a.qa_dir or a.out/"qa")/f"landmask-{l['level']}.png"))
    assert mask.shape==(h,w)
    rng=random.Random(7123+l["level"])
    u,v=(x1-x0)/w,(y1-y0)/h
    for _ in range(6000):
        px=rng.randrange(w);py=rng.randrange(h);pt=(x0+(px+.5)*u,y0+(py+.5)*v)
        # PIL's documented raster edge quantization may differ by <1.5 pixels.
        if any(distance(pt,poly)<1.5*math.hypot(u,v) for poly in polys):continue
        land=any(contains(pt,poly) for poly in polys)
        assert bool(mask[py,px])==land,(l["level"],pt)
        samples+=1
    for place in world["locations"]:
        x,y=place["world_position"];px=int((x-x0)/u);py=int((y-y0)/v)
        assert bool(mask[py,px]),place["id"]
    by={(t["x"],t["y"]):t for t in l["tiles"]}
    assert len(by)==l["columns"]*l["rows"]
    def load(t):return np.asarray(Image.open(a.out/t["path"]).convert("RGB"))
    for (x,y),t in by.items():
        path=a.out/t["path"];assert path.stat().st_size==t["bytes"] and digest(path)==t["sha256"]
        im=load(t);assert im.shape==(t["height"]+2*g,t["width"]+2*g,3)
        if (x+1,y) in by:
            assert np.array_equal(im[:,-2*g:],load(by[x+1,y])[:,:2*g]),(l["level"],x,y,"horizontal")
            seams+=1
        if (x,y+1) in by:
            assert np.array_equal(im[-2*g:,:],load(by[x,y+1])[:2*g,:]),(l["level"],x,y,"vertical")
            seams+=1
        tiles+=1
print(f"PASS: {tiles} actual tile hashes/dimensions, {seams} exact shared pixel gutters, {samples} independently classified world samples, all {len(world['locations'])} original landmarks on land at each LOD.")
