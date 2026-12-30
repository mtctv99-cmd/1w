#!/usr/bin/env python3
"""Crop and pack original ImageGen combat/loot sprites, never draw replacement art."""
import json,hashlib,math
from pathlib import Path
import numpy as np
from PIL import Image
R=Path(__file__).resolve().parent;SRC=R/"source";DST=R/"assets";QA=R/"qa"
DST.mkdir(exist_ok=True);(DST/"ui").mkdir(exist_ok=True);QA.mkdir(exist_ok=True)
CONFIG=json.loads((R/"crop-plan.json").read_text()) if (R/"crop-plan.json").exists() else {}
DIRS=["down","left","right","up"]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def splits(mask,n,axis):
    proj=mask.sum(axis=axis);length=len(proj);cuts=[0]
    for k in range(1,n):
        t=length*k/n;s=length/n*.28;left=max(cuts[-1]+1,int(t-s));right=min(length-1,int(t+s))
        cuts.append(min(range(left,right+1),key=lambda q:(proj[max(0,q-2):q+3].sum(),abs(q-t))))
    return cuts+[length]
def clean_alpha(im):
    return im.getchannel("A").point(lambda a:0 if a<24 else 255 if a>=245 else a)
def load_sheet(name,rows,cols):
    p=SRC/f"{name}.png"
    if not p.exists():return None
    raw=Image.open(p).convert("RGBA");mask=np.asarray(raw.getchannel("A"))>24
    assert raw.getchannel("A").getextrema()[0]==0 and raw.getchannel("A").getextrema()[1]>=240,(name,"missing genuine alpha")
    conf=CONFIG.get(name,{})
    ys=conf.get("y",splits(mask,rows,1));result=[]
    for row in range(rows):
        xs=conf.get("xs",{}).get(str(row),splits(mask[ys[row]:ys[row+1]],cols,0));cells=[]
        for col in range(cols):
            rect=(xs[col],ys[row],xs[col+1],ys[row+1]);crop=raw.crop(rect)
            a=clean_alpha(crop);m=np.asarray(a)>0
            if m.sum()<20 or max(m[0].sum(),m[-1].sum(),m[:,0].sum(),m[:,-1].sum())>4 or [row,col] in conf.get("reject",[]):
                print("REJECT",name,row,col,"empty/clipped/rejected");cells.append(None);continue
            crop.putalpha(a);bbox=a.getbbox();sprite=crop.crop(bbox)
            cells.append({"art":sprite,"rect":(rect[0]+bbox[0],rect[1]+bbox[1],rect[0]+bbox[2],rect[1]+bbox[3]),"source":f"source/{p.name}","row":row,"col":col})
        result.append(cells)
    return result
def record(name,im,source,meta):
    p=DST/name;p.parent.mkdir(exist_ok=True);im.save(p,optimize=True)
    check=Image.open(p);assert check.mode=="RGBA" and check.tobytes()==im.tobytes()
    return {"id":Path(name).stem,"file":name,"width":im.width,"height":im.height,"mode":im.mode,"sha256":sha(p),"source":source,"rendering":"nearest-neighbor",**meta}
def scaled_cell(s,dim,anchor,placement,scale=None):
    art=s["art"];w,h=dim;ax,ay=anchor
    if scale is None:scale=min((w-2)/art.width,(h-2)/art.height)
    cw=max(1,round(art.width*scale));ch=max(1,round(art.height*scale))
    if placement=="body":
        # Grounded lower-body pixels estimate planted-foot x. Don't center
        # extended fist/kicking limb bbox as the player's world position.
        a=np.asarray(art.getchannel("A"))>24
        lo=max(0,math.floor(art.height*.78));yy,xx=np.nonzero(a[lo:])
        pivot=float(np.median(xx)) if len(xx) else (art.width-1)/2
        x=ax-round((pivot+.5)*scale);y=ay-ch
    elif placement=="bottom":x=ax-cw//2;y=ay-ch
    else:x=ax-cw//2;y=ay-ch//2
    pos=[x,y]
    if x<1 or y<1 or x+cw>w-1 or y+ch>h-1:
        raise ValueError((s["source"],s["row"],s["col"],"scaled frame clipped",cw,ch,pos,dim))
    out=Image.new("RGBA",dim);out.alpha_composite(art.resize((cw,ch),Image.Resampling.NEAREST),pos)
    a=np.asarray(out.getchannel("A"));assert a.min()==0 and a.max()>=240
    assert not a[0].any() and not a[-1].any() and not a[:,0].any() and not a[:,-1].any()
    return out,{"source_rect_xyxy":list(s["rect"]),"source_row":s["row"],"source_col":s["col"],"scale":scale,"placement_xy":pos,"scaled_dims":[cw,ch]}
def body(name):
    cells=load_sheet(name,4,4)
    if cells is None:return None
    if any(c is None for row in cells for c in row):
        print("INCOMPLETE",name,"not packing 4-direction animation");return None
    # Source scale constant across the entire sheet; base recovery pose ~33px
    # matches existing 32×40 Vân Du upright height (30–33 opaque px).
    scale=33/float(np.median([row[3]["art"].height for row in cells]))
    out=Image.new("RGBA",(256,256));frames=[];directions={}
    for r,d in enumerate(DIRS):
        hashes=set()
        for c,s in enumerate(cells[r]):
            fr,meta=scaled_cell(s,(64,64),(32,46),"body",scale)
            hashes.add(hashlib.sha256(fr.tobytes()).hexdigest());out.alpha_composite(fr,(c*64,r*64))
            frames.append({"index":r*4+c,"direction":d,"phase":(["windup","contact","follow_through","recovery"] if name!="dash" else ["load","launch","stride","recovery"])[c],**meta})
        assert len(hashes)==4,(name,d,"duplicate frame")
        directions[d]={"frames":[r*4+j for j in range(4)],"fps":12 if name=="dash" else 10,"loop":False}
    return record(f"swordsman-{name}.png",out,cells[0][0]["source"],{"type":"body-animation","frame_width":64,"frame_height":64,"columns":4,"rows":4,"anchor_xy":[32,46],"directions":directions,"frames":frames})
def singles(sheet,rows,cols,spec):
    cells=load_sheet(sheet,rows,cols)
    if cells is None:return []
    records=[]
    for i,(file,w,h,placement) in enumerate(spec):
        s=cells[i//cols][i%cols]
        if not s:continue
        anchor=(w//2,h-1) if placement=="bottom" else (w//2,h//2)
        # Bottom y h-1 gives one empty bottom pixel. Fit sprite to allow
        # exact inward top/side gutters (native center anchor for UI).
        fr,meta=scaled_cell(s,(w,h),anchor,placement)
        records.append(record(file,fr,s["source"],{"type":"ground-prop" if placement=="bottom" else "inventory-icon","anchor_xy":list(anchor),"collision":"visual only; domain owns actual drop/corpse semantics",**meta}))
    return records
def effect():
    cells=load_sheet("impact",1,3)
    if not cells or any(s is None for s in cells[0]):return None
    scale=min(38/max(s["art"].width for s in cells[0]),38/max(s["art"].height for s in cells[0]))
    out=Image.new("RGBA",(192,64));frames=[];hashes=set()
    for c,s in enumerate(cells[0]):
        fr,meta=scaled_cell(s,(64,64),(32,32),"center",scale)
        out.alpha_composite(fr,(c*64,0));hashes.add(hashlib.sha256(fr.tobytes()).hexdigest())
        frames.append({"index":c,"phase":["contact","expansion","fade"][c],**meta})
    assert len(hashes)==3
    return record("fx-unarmed-impact.png",out,cells[0][0]["source"],{"type":"effect-animation","frame_width":64,"frame_height":64,"columns":3,"rows":1,"anchor_xy":[32,32],"fps":14,"loop":False,"frames":frames,"visual_only":True})
def main():
    assets=[]
    for n in ["punch","kick","dash"]:
        a=body(n)
        if a:assets.append(a)
    assets+=singles("icons",2,5,[(f"ui/{n}.png",40,40,"center") for n in [
      "item-boar_meat","item-boar_bone","item-boar_tusk","item-spirit_stone","item-demon_core",
      "icon-storage-pouch","icon-storage-ring","icon-storage-space","icon-punch","icon-kick"]])
    assets+=singles("ground",2,2,[("ground-loot.png",24,20,"bottom"),("ground-spirit-stone.png",20,18,"bottom"),("ground-equipment.png",40,22,"bottom"),("corpse-boar.png",44,28,"bottom")])
    a=effect()
    if a:assets.append(a)
    manifest={"schema_version":1,"source_method":"Built-in ImageGen original pixel art; deterministic alpha trim, crop, fixed anchor and uniform nearest-neighbor resizing only.","sources":[{"file":f"source/{p.name}","sha256":sha(p),"dimensions":list(Image.open(p).size)} for p in sorted(SRC.glob("*.png"))],"assets":assets}
    (DST/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    # Actual contact sheets on neutral QA surface, not runtime art.
    for a in assets:
        if a["type"] not in ("body-animation","effect-animation"):continue
        im=Image.open(DST/a["file"]);q=Image.new("RGB",im.size,"#3b4b3f");q.paste(im,mask=im.getchannel("A"));q.resize((im.width*2,im.height*2),Image.Resampling.NEAREST).save(QA/f"{a['id']}-contact.png")
    singles_= [a for a in assets if a["type"] in ["ground-prop","inventory-icon"]]
    if singles_:
        cols=5;out=Image.new("RGB",(64*cols,64*math.ceil(len(singles_)/cols)),"#3b4b3f")
        for i,a in enumerate(singles_):
            im=Image.open(DST/a["file"]);out.paste(im,(i%cols*64+32-im.width//2,i//cols*64+32-im.height//2),im)
        out.resize((out.width*2,out.height*2),Image.Resampling.NEAREST).save(QA/"loot-contact.png")
    print("Built",len(assets),"assets",[(a["file"],a["width"],a["height"]) for a in assets])
if __name__=="__main__":main()
