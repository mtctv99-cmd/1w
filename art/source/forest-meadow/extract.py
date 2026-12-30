#!/usr/bin/env python3
"""Crop, normalize and validate actual ImageGen terrain/environment artwork."""
from pathlib import Path
import json,hashlib
from PIL import Image, ImageOps, ImageChops
import numpy as np

ROOT=Path(__file__).resolve().parent;SRC=ROOT/"source";DST=ROOT/"assets";QA=ROOT/"qa"
DST.mkdir(exist_ok=True);QA.mkdir(exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
CONFIG=json.loads((ROOT/"crop-plan.json").read_text()) if (ROOT/"crop-plan.json").exists() else {}

def blend_edge(im,feather=4):
    # Same narrow opposing-edge normalization algorithm as the current game
    # terrain pack; only blends actual source pixels, not new painted graphics.
    pix=im.load()
    def mix(p,q,amount):
        a,b=pix[p],pix[q];mid=tuple((x+y+1)//2 for x,y in zip(a,b))
        pix[p]=tuple(round(x+(m-x)*amount) for x,m in zip(a,mid))
        pix[q]=tuple(round(x+(m-x)*amount) for x,m in zip(b,mid))
    for x in range(feather):
        for y in range(im.height):mix((x,y),(im.width-1-x,y),(1-x/feather)**2)
    for y in range(feather):
        for x in range(im.width):mix((x,y),(x,im.height-1-y),(1-y/feather)**2)
    return im

def mean(im):return np.asarray(im.convert("RGB"),dtype=float).mean((0,1))
def normalize_color(im,target):
    a=np.asarray(im.convert("RGB"),dtype=float)
    # Shift each channel's average, preserving generated pixel variation.
    delta=np.asarray(target)-a.mean((0,1))
    return Image.fromarray(np.clip(np.rint(a+delta),0,255).astype(np.uint8),"RGB"),delta.tolist()
def save(im,name,source,rect,info):
    out=DST/f"{name}.png";im.save(out,optimize=True)
    check=Image.open(out);assert check.mode==im.mode and check.tobytes()==im.tobytes()
    return {"id":name,"file":out.name,"width":im.width,"height":im.height,"mode":im.mode,"source":f"source/{source}","source_rect_xyxy":list(rect),"sha256":sha(out),"rendering":"nearest-neighbor","collision":"visual only; actual content owns collision and resource semantics",**info}
def crop_ground(im):
    names=["meadow","forest-floor","scree","forest-edge"];w,h=im.size
    result={};rects={}
    margin=max(8,min(w,h)//32)
    for i,n in enumerate(names):
        c=i%2;r=i//2
        rect=(int(c*w/2)+margin,int(r*h/2)+margin,int((c+1)*w/2)-margin,int((r+1)*h/2)-margin)
        result[n]=ImageOps.fit(im.crop(rect).convert("RGB"),(64,64),method=Image.Resampling.BOX)
        rects[n]=rect
    return result,rects
def ground_records():
    source=SRC/"terrain-texture-atlas.png"
    if not source.exists():return []
    raw=Image.open(source);variants,rects=crop_ground(raw)
    ref_mean=mean(Image.open(SRC/"grass-reference.png"))
    # Preserve the established village grass hue at the seam without copying
    # any reference texture into the image. Intermediate tile is a separate
    # generated image normalized toward the midpoint of actual ground tones.
    targets={"meadow":ref_mean*.9+mean(variants["meadow"])*.1}
    targets["forest-edge"]=targets["meadow"]*.52+mean(variants["forest-floor"])*.48
    records=[]
    for n,im in variants.items():
        delta=[0.,0.,0.]
        if n in targets:im,delta=normalize_color(im,targets[n])
        im=blend_edge(im)
        assert not ImageChops.difference(im.crop((0,0,1,64)),im.crop((63,0,64,64))).getbbox()
        assert not ImageChops.difference(im.crop((0,0,64,1)),im.crop((0,63,64,64))).getbbox()
        records.append(save(im,n,source.name,rects[n],{"type":"repeating-ground","tileable_x":True,"tileable_y":True,"world_repeat_px":64,"color_delta":delta,"mean_rgb":mean(im).round(2).tolist(),"edge_feather_px":4}))
    return records

def cuts(mask,n,axis):
    proj=mask.sum(axis=axis);length=len(proj);out=[0]
    for k in range(1,n):
        target=length*k/n;span=length/n*.28
        lo=max(out[-1]+1,int(target-span));hi=min(length-1,int(target+span))
        out.append(min(range(lo,hi+1),key=lambda q:(proj[max(0,q-2):q+3].sum(),abs(q-target))))
    return out+[length]
def prop_records(name,rows,cols,spec):
    src=SRC/name
    if not src.exists():return []
    im=Image.open(src).convert("RGBA");mask=np.asarray(im.getchannel("A"))>24
    assert np.asarray(im.getchannel("A")).min()==0 and np.asarray(im.getchannel("A")).max()>240,(name,"missing genuine alpha")
    config=CONFIG.get(name,{})
    ys=config.get("y",cuts(mask,rows,axis=1));out=[]
    for r in range(rows):
        xs=config.get("xs",{}).get(str(r),cuts(mask[ys[r]:ys[r+1]],cols,axis=0))
        for c in range(cols):
            n,w,h=spec[r*cols+c]
            rect=(xs[c],ys[r],xs[c+1],ys[r+1]);crop=im.crop(rect)
            alpha=crop.getchannel("A").point(lambda a:0 if a<24 else 255 if a>=245 else a)
            m=np.asarray(alpha)>0
            if m.sum()<100 or max(m[0].sum(),m[-1].sum(),m[:,0].sum(),m[:,-1].sum())>4:
                print("REJECT",name,n,"clip or empty");continue
            box=alpha.getbbox();crop.putalpha(alpha);crop=crop.crop(box)
            factor=min((w-2)/crop.width,(h-2)/crop.height)
            cw=max(1,round(crop.width*factor));ch=max(1,round(crop.height*factor))
            resized=crop.resize((cw,ch),Image.Resampling.NEAREST)
            final=Image.new("RGBA",(w,h));final.alpha_composite(resized,(w//2-cw//2,h-1-ch))
            actual=(rect[0]+box[0],rect[1]+box[1],rect[0]+box[2],rect[1]+box[3])
            a=np.asarray(final.getchannel("A"));assert a.min()==0 and a.max()>=245
            assert not a[0].any() and not a[-1].any() and not a[:,0].any() and not a[:,-1].any()
            out.append(save(final,n,name,actual,{"type":"transparent-prop","anchor_xy":[w//2,h-1],"visual_coverage":round((a>16).mean(),3),"uniform_scale":factor}))
    return out

def main():
    records=ground_records()
    records+=prop_records("foliage-prop-atlas.png",2,4,[
      ("meadow-clump",18,14),("meadow-flower-patch",24,16),("forest-mushrooms",19,16),("forest-root-edge",38,22),
      ("forest-pine",37,45),("forest-broadleaf",43,40),("forest-pine-cluster",60,56),("forest-tree-cluster",60,49)])
    records+=prop_records("rock-river-prop-atlas.png",2,3,[
      ("forest-rock-cluster",40,28),("forest-boulder",32,26),("forest-leaf-cover",25,20),
      ("forest-scree-patch",24,16),("forest-riverbank",40,64),("forest-waterfall",72,96)])
    manifest={"schema_version":1,"source_method":"Built-in ImageGen original atlas artwork. Deterministic crop, resize, narrow opposing-edge normalization, limited ground tone registration; no programmatically drawn art.","sources":[{"file":f"source/{p.name}","sha256":sha(p),"dimensions":list(Image.open(p).size),"role":"existing continuity reference" if p.name=="grass-reference.png" else "original generated source"} for p in sorted(SRC.glob("*.png"))],"assets":records}
    (DST/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    # Actual cropped pixels repeated for visual seam inspection (internal QA).
    ground=[x for x in records if x["type"]=="repeating-ground"];props=[x for x in records if x["type"]=="transparent-prop"]
    if ground:
        im=Image.new("RGB",(128*len(ground),128))
        for i,a in enumerate(ground):
            p=Image.open(DST/a["file"])
            for dx in [0,64]:
                for dy in [0,64]:im.paste(p,(i*128+dx,dy))
        im.resize((im.width*2,im.height*2),Image.Resampling.NEAREST).save(QA/"terrain-repeat-contact.png")
    if props:
        cols=7;im=Image.new("RGB",(96*cols,112*((len(props)+cols-1)//cols)),"#708756")
        for i,a in enumerate(props):
            p=Image.open(DST/a["file"]);x=i%cols*96+48-p.width//2;y=i//cols*112+102-p.height
            im.paste(p,(x,y),p)
        im.resize((im.width*2,im.height*2),Image.Resampling.NEAREST).save(QA/"props-contact.png")
    print("Built",len(records),"actual assets:",[(a["id"],a["width"],a["height"]) for a in records])
if __name__=="__main__":main()
