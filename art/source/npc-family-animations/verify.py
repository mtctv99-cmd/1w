#!/usr/bin/env python3
"""Validate actual production atlases and exact ImageGen crop provenance."""
from pathlib import Path
import json,hashlib
from PIL import Image
import numpy as np
R=Path(__file__).resolve().parent
ASSETS=R.parents[2]/"web/assets/npc-animations"
m=json.loads((ASSETS/"manifest.json").read_text())
W,H=m["frame_width"],m["frame_height"];cols=m["columns"];ax,ay=m["anchor"]
assert (W,H,cols,ax,ay)==(48,56,8,24,49)
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
variant_count=frame_count=seq_count=source_count=0
for path,meta in m["sources"].items():
    p=R/path
    assert digest(p)==meta["sha256"]
    im=Image.open(p)
    assert list(im.size)==meta["size"] and im.mode=="RGBA" and im.getchannel("A").getextrema()[0]==0
    source_count+=1
    im.close()
for role,v in m["variants"].items():
    atlas=Image.open(ASSETS/v["file"])
    assert atlas.mode=="RGBA" and atlas.width==cols*W and atlas.height%H==0
    assert [atlas.width,atlas.height]==[v["width"],v["height"]]
    assert digest(ASSETS/v["file"])==v["sha256"]
    assert v["frame_count"]==len(v["frame_provenance"])
    hashes={}
    for i,frame in enumerate(v["frame_provenance"]):
        assert frame["frame"]==i
        x=i%cols*W;y=i//cols*H
        actual=atlas.crop((x,y,x+W,y+H))
        alpha=np.asarray(actual.getchannel("A"))
        assert alpha.max()>240 and alpha.min()==0
        assert not alpha[0].any() and not alpha[-1].any() and not alpha[:,0].any() and not alpha[:,-1].any(),(role,i,"clipped")
        yy,xx=np.where(alpha>16)
        assert yy.max()<ay and 1<=xx.min()<=xx.max()<W-1
        src=Image.open(R/frame["source"]).convert("RGBA").crop(tuple(frame["source_rect"]))
        w=round(src.width*frame["scale"]);h=round(src.height*frame["scale"])
        exp=Image.new("RGBA",(W,H));exp.alpha_composite(src.resize((w,h),Image.Resampling.NEAREST),(ax-w//2,ay-h-frame["airborne_offset"]))
        assert actual.tobytes()==exp.tobytes(),(role,i,"pixel provenance")
        hashes[i]=hashlib.sha256(actual.tobytes()).hexdigest()
        frame_count+=1
    for action,dirs in v["animations"].items():
        for d,seq in dirs.items():
            assert d in ["down","left","right","up"]
            assert seq["fps"]>0 and isinstance(seq["loop"],bool)
            assert seq["frames"] and all(i in hashes for i in seq["frames"])
            distinct=len({hashes[i] for i in seq["frames"]})
            if len(seq["frames"])>1:assert distinct>=2,(role,action,d,"non-animated duplicate")
            if action=="jump": assert not seq["loop"] and any(v["frame_provenance"][i]["airborne_offset"]>0 for i in seq["frames"])
            if action=="work_smith":assert distinct>=(3 if role=="guard" else 2)
            seq_count+=1
    if role=="infant-male":
        assert set(v["animations"])=={"carried"}
        assert set(v["animations"]["carried"])=={"down","left","right","up"}
        assert v["dependent_only"] and v["native_upright_height"]==13
    else:
        required=["idle","walk"] if role=="elder-male" else ["idle","walk","run","jump"]
        for a in required:
            assert set(v["animations"][a])=={"down","left","right","up"},(role,a)
        assert "down" in v["animations"]["rest"]
        if role=="child-female":
            assert "work" not in v["animations"] and {"play","learn","eating"}<=set(v["animations"])
            assert v["native_upright_height"]==25
        if role=="elder-male":
            assert {"run","jump","work"}.isdisjoint(v["animations"]) and {"talk","eating"}<=set(v["animations"])
            assert v["native_upright_height"]==33
        if role=="adult-female-cook":assert "work_cook" in v["animations"]
        if role=="youth-male-apprentice":assert {"work_smith","learn","eating"}<=set(v["animations"])
        if role=="herbalist":
            for a in ["carry_idle","carry_walk"]:assert set(v["animations"][a])=={"down","left","right","up"}
    print(role, v["frame_count"],"real poses",", ".join(f"{a}:{'/'.join(ds)}" for a,ds in v["animations"].items()))
    variant_count+=1
expected={"villager","herbalist","guard","wanderer","adult-female-cook","child-female","elder-male","youth-male-apprentice","infant-male"}
assert set(m["variants"])==expected
assert m["appearance_aliases"]=={"adult-male-villager":"villager","adult-female-herbalist":"herbalist","adult-male-guard":"guard"}
assert variant_count==9 and source_count>=13
print(f"PASS: {variant_count} role atlases, {source_count} genuine source files, {frame_count} verified pixel-exact authored poses with transparent/feet anchors, {seq_count} registered directional sequences.")
