#!/usr/bin/env python3
"""Reconstruct original ImageGen diagonal body atlas cels by transparent alpha crops,
uniform source-sheet scaling (nearest-neighbor), and feet-pivot placement."""
from pathlib import Path
from PIL import Image
import hashlib,json
import numpy as np
from scipy.ndimage import label,find_objects
ROOT=Path(__file__).resolve().parents[3]
ART=ROOT/"art/source/player-customization"; OUT=ROOT/"web/assets/player-customization"
ROWS=["down_right","down_left","up_right","up_left"]
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def grid(source,cols):
    im=Image.open(ART/source).convert("RGBA")
    alpha=np.asarray(im.getchannel("A"))
    assert alpha.min()==0 and alpha.max()==255
    lab,n=label(alpha>64,structure=np.ones((3,3)))
    counts=np.bincount(lab.ravel());boxes=[]
    for i,s in enumerate(find_objects(lab)):
        if s is None or counts[i+1]<300:continue
        yy,xx=s
        boxes.append((xx.start,yy.start,xx.stop,yy.stop))
    assert len(boxes)==cols*4,(source,len(boxes))
    boxes.sort(key=lambda b:b[1]); rows=[sorted(boxes[r*cols:(r+1)*cols],key=lambda b:(b[0]+b[2])/2) for r in range(4)]
    for r in rows:
        for a,b in zip(r,r[1:]):assert a[2]<=b[0],(source,a,b)
    return im,alpha,rows

def crop_pose(im,a,b,cell,anchor,s):
    x0,y0,x1,y1=b
    cut=[max(0,x0-2),max(0,y0-2),min(im.width,x1+2),min(im.height,y1+2)]
    low=a[max(y0,y1-max(5,(y1-y0)//10)):y1,x0:x1]>64
    _,xs=np.where(low);assert len(xs)
    fx=float(x0+(np.percentile(xs,10)+np.percentile(xs,90))/2)
    fy=y1
    im=im.crop(cut)
    size=[round(im.width*s),round(im.height*s)]
    dst=im.resize(tuple(size),Image.Resampling.NEAREST)
    scaled_feet=[round((fx-cut[0])*size[0]/im.width),round((fy-cut[1])*size[1]/im.height)]
    off=[anchor[0]-scaled_feet[0],anchor[1]-scaled_feet[1]]
    assert 0<=off[0] and 0<=off[1] and off[0]+dst.width<=cell[0] and off[1]+dst.height<=cell[1],(b,off,size,cell)
    return dst,dict(source_bbox=list(b),source_crop=cut,source_feet=[round(fx,3),fy],scale=s,scaled_feet=scaled_feet,scaled_size=size,offset=off)

records=[]
for kind,source,cols,start,cell,anchor,scale in [
    ("walk","young-diag-walk-source.png",4,0,(32,40),(16,38),.127),
    ("punch","young-diag-melee-source.png",8,0,(64,64),(32,46),.18),
    ("kick","young-diag-melee-source.png",8,4,(64,64),(32,46),.18),
    ("strike","young-diag-strike-dash-source.png",8,0,(64,64),(32,46),.18),
    ("dodge","young-diag-dodge-source.png",4,0,(64,64),(32,46),.132),
]:
    im,a,g=grid(source,cols)
    atlas=Image.new("RGBA",(cell[0]*4,cell[1]*4))
    frames=[]
    for r in range(4):
        for c in range(4):
            pose,info=crop_pose(im,a,g[r][start+c],cell,anchor,scale)
            x=c*cell[0]+info["offset"][0];y=r*cell[1]+info["offset"][1]
            atlas.paste(pose,(x,y))
            tile=atlas.crop((c*cell[0],r*cell[1],(c+1)*cell[0],(r+1)*cell[1]))
            ib=tile.getchannel("A").point(lambda v:255 if v>64 else 0).getbbox();assert ib
            assert ib[0]>0 and ib[1]>0 and ib[2]<cell[0] and ib[3]<cell[1]
            assert abs(ib[3]-anchor[1])<=1,(kind,r,c,ib,anchor)
            frames.append(dict(facing=ROWS[r],row=r,column=c,source=source,**info,pixel_bounds=list(ib),tile_rgba_sha256=hashlib.sha256(tile.tobytes()).hexdigest()))
    assert len({f["tile_rgba_sha256"] for f in frames})==16
    output=OUT/f"young-diag-{kind}.png";atlas.save(output)
    # Reopen exact saved bytes.
    assert Image.open(output).tobytes()==atlas.tobytes()
    records.append(dict(id=output.stem,file=str(output.relative_to(ROOT)),sha256=sha(output),cell=list(cell),anchor=list(anchor),rows=ROWS,columns=4,frames=frames))
sources={p.name:sha(p) for p in sorted(ART.glob("young-diag-*-source.png"))}
manifest=dict(schema_version=1,generation="OpenAI built-in ImageGen, reference identity-conditioned new original diagonal poses",processing="alpha component crops; fixed per-sheet nearest-neighbor scales; transparent placement only; no rotated or procedurally drawn sprites",status="asset_coverage_candidate_pending_integrated_QA",preset_id="female_young_traveler",base="b7dc95da",sources=sources,assets=records,rows=ROWS,total_frames=sum(len(r["frames"]) for r in records),coverage="walk: idle + three unique gait poses; strike/punch/kick/dodge all four unique chronological action phases; posture/mounted separate existing cardinal fallback by renderer, not newly authored here")
(OUT/"young-diagonal-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("Verified",len(records),"atlases",manifest["total_frames"],"unique actual ImageGen frames; pivots and alpha bounds verified")
