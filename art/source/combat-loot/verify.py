#!/usr/bin/env python3
"""Validate real generated combat/loot art hashes and pixel-level provenance."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image
from extract import clean_alpha
R=Path(__file__).resolve().parent;m=json.loads((R/"assets/manifest.json").read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
source={}
for s in m["sources"]:
 p=R/s["file"];assert sha(p)==s["sha256"]
 im=Image.open(p);assert list(im.size)==s["dimensions"] and im.mode=="RGBA"
 assert im.getchannel("A").getextrema()[0]==0
 source[s["file"]]=im.copy();im.close()
frames=0;poses=0;icons=0;props=0;fx=0
def pixel_check(actual,frame,asset):
    a=np.asarray(actual.getchannel("A"))
    assert a.min()==0 and a.max()>=240
    assert not a[0].any() and not a[-1].any() and not a[:,0].any() and not a[:,-1].any(),"frame clipped"
    raw=source[asset["source"]].crop(tuple(frame["source_rect_xyxy"])).convert("RGBA")
    raw.putalpha(clean_alpha(raw));w,h=frame["scaled_dims"]
    assert w==max(1,round(raw.width*frame["scale"])) and h==max(1,round(raw.height*frame["scale"]))
    expected=Image.new("RGBA",actual.size)
    expected.alpha_composite(raw.resize((w,h),Image.Resampling.NEAREST),tuple(frame["placement_xy"]))
    assert actual.tobytes()==expected.tobytes(),(asset["file"],frame.get("index"),"not original crop")
    return hashlib.sha256(actual.tobytes()).hexdigest(),a
for a in m["assets"]:
 p=R/"assets"/a["file"];im=Image.open(p)
 assert sha(p)==a["sha256"] and im.mode==a["mode"]=="RGBA" and list(im.size)==[a["width"],a["height"]]
 if a["type"] in ["body-animation","effect-animation"]:
    w,h,C=a["frame_width"],a["frame_height"],a["columns"]
    assert (w,h)==(64,64)
    assert im.size==(w*C,h*a["rows"])
    hs={}
    for i,f in enumerate(a["frames"]):
      assert f["index"]==i
      x=i%C*w;y=i//C*h
      fr=im.crop((x,y,x+w,y+h));digest,alpha=pixel_check(fr,f,a);hs[i]=digest
      if a["type"]=="body-animation":
        assert a["anchor_xy"]==[32,46] and not alpha[46:,:].any()
        assert f["direction"]==["down","left","right","up"][i//4]
        poses+=1
      else:assert a["anchor_xy"]==[32,32];fx+=1
      frames+=1
    if a["type"]=="body-animation":
      assert im.size==(256,256) and len(hs)==16 and len(set(hs.values()))>=12
      for i,d in enumerate(["down","left","right","up"]):
       seq=a["directions"][d]
       assert seq["frames"]==[i*4+j for j in range(4)] and not seq["loop"]
       assert len({hs[f] for f in seq["frames"]})==4
    else:assert im.size==(192,64) and len(set(hs.values()))==3 and not a["loop"]
 else:
    _,alpha=pixel_check(im,a,a)
    if a["type"]=="inventory-icon":
     assert im.size==(40,40) and a["anchor_xy"]==[20,20];icons+=1
    else:
     assert a["anchor_xy"]==[im.width//2,im.height-1];props+=1
 assert a["rendering"]=="nearest-neighbor"
required={"swordsman-punch.png","swordsman-kick.png","swordsman-dash.png","ground-loot.png","ground-spirit-stone.png","ground-equipment.png","corpse-boar.png",*[f"ui/{n}.png" for n in ["item-boar_meat","item-boar_bone","item-boar_tusk","item-spirit_stone","item-demon_core","icon-storage-pouch","icon-storage-ring","icon-storage-space","icon-punch","icon-kick"]]}
assert required<={a["file"] for a in m["assets"]}
assert poses==48 and icons==10 and props==4 and fx in [0,3]
print(f"PASS: {len(m['assets'])} runtime assets from {len(source)} actual generated source sheets; {poses} unique directional body poses, {fx} impact phases, {icons} inventory icons, {props} ground props; every alpha edge, hash, pixel crop and fixed pivot verified.")
