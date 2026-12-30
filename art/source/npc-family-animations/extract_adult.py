#!/usr/bin/env python3
"""Pack genuine generated sprites with native-game foot anchors; no code-drawn art."""
import json,hashlib,math
from pathlib import Path
from PIL import Image
import numpy as np

ROOT=Path(__file__).resolve().parent
SRC=ROOT/"source";DST=ROOT.parents[2]/"web/assets/npc-animations";QA=ROOT/"qa"
W,H,COLS=48,56,8;ANCHOR=(24,49)
ROLES=["villager","herbalist","guard","wanderer"]
DIRS=["down","left","right","up"]
ACTIONS=["idle","walk_a","walk_b","run_a","run_b","leap"]
# Per-sheet optional manual crop overrides; every source frame provenance is retained.
CONFIG=json.loads((ROOT/"crop-plan.json").read_text()) if (ROOT/"crop-plan.json").exists() else {}
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()

def bounds(mask,n,axis=0):
    # Choose empty valleys near nominal equal-grid positions; centered on
    # actual alpha rather than trusting the generator's exact crop boundaries.
    proj=mask.sum(axis=axis);length=len(proj)
    out=[0]
    for k in range(1,n):
        target=length*k/n;span=length/n*.28
        lo=max(out[-1]+1,int(target-span));hi=min(length-1,int(target+span))
        j=min(range(lo,hi+1),key=lambda q:(proj[max(0,q-2):q+3].sum(),abs(q-target)))
        out.append(j)
    return out+[length]

def load_sheet(name,rows,cols):
    file=SRC/f"{name}.png"
    if not file.exists():return None
    im=Image.open(file).convert("RGBA")
    alpha=np.asarray(im)[:,:,3]
    assert alpha.min()==0 and alpha.max()>240,name+" is not genuine transparent artwork"
    mask=alpha>16
    splits=CONFIG.get(name,{})
    y=splits.get("y",bounds(mask,rows,axis=1))
    assert len(y)==rows+1
    result=[]
    for r in range(rows):
        x=splits.get("xs",{}).get(str(r),bounds(mask[y[r]:y[r+1]],cols,axis=0))
        assert len(x)==cols+1
        cells=[]
        for c in range(cols):
            box=(x[c],y[r],x[c+1],y[r+1])
            sub=im.crop(box)
            a=np.asarray(sub.getchannel("A"));visible=a>16
            if visible.sum()<50:
                print("MISSING",name,r,c);cells.append(None);continue
            yy,xx=np.where(visible)
            bb=(int(xx.min()),int(yy.min()),int(xx.max())+1,int(yy.max())+1)
            # Reject crops cut at substantial alpha; tool sometimes miscounts columns.
            edge=max(visible[0,:].sum(),visible[-1,:].sum(),visible[:,0].sum(),visible[:,-1].sum())
            if edge>4:
                print("CLIPPED",name,r,c,"edge",edge);cells.append(None);continue
            crop=sub.crop(bb)
            p=(box[0]+bb[0],box[1]+bb[1],box[0]+bb[2],box[1]+bb[3])
            cells.append({"image":crop,"box":p,"sheet":name,"row":r,"col":c})
        result.append(cells)
    return result

def pack_cell(source,scale,airborne=0):
    src=source["image"]
    w=max(1,round(src.width*scale));h=max(1,round(src.height*scale))
    # Uniform source-scale within sheet, with role-compatible upright height.
    # No nonuniform rescaling or procedural art. Reject any sprite whose
    # dimensions cannot fit the authored fixed pivot/cell without clipping.
    if w>W-2 or h>ANCHOR[1]-airborne:
        print("TOO LARGE",source["sheet"],source["row"],source["col"],(w,h));return None
    out=Image.new("RGBA",(W,H))
    img=src.resize((w,h),Image.Resampling.NEAREST)
    x=ANCHOR[0]-w//2;y=ANCHOR[1]-h-airborne
    out.alpha_composite(img,(x,y))
    return out

def main():
    DST.mkdir(exist_ok=True);QA.mkdir(exist_ok=True)
    manifest={"schema_version":1,"frame_width":W,"frame_height":H,"columns":COLS,"anchor":list(ANCHOR),"variants":{},"source":"Original generated ImageGen artwork. Fixed bottom-center world pivot; full skin sheets interchangeable."}
    manifest["sources"]={f"source/{p.name}":{"sha256":digest(p),"size":list(Image.open(p).size)} for p in sorted(SRC.glob("*.png"))}
    actions=load_sheet("actions",4,6)
    smith=load_sheet("smith",2,3)
    for role_i,role in enumerate(ROLES):
        loco=load_sheet(role,4,6)
        if not loco:continue
        idle_height=[row[0]["image"].height for row in loco if row[0]]
        if not idle_height:continue
        scale=36/float(np.median(idle_height))
        packed=[]; provenance=[]; index={}
        def add(key,src,factor,airborne=0):
            if not src:return None
            if "_"+str(src["sheet"]) in CONFIG.get("ignore",[]):
                return None
            if [src["row"],src["col"]] in CONFIG.get(src["sheet"],{}).get("reject",[]):
                return None
            cell=pack_cell(src,factor,airborne)
            if cell is None:return None
            idx=len(packed);packed.append(cell);index[key]=idx
            provenance.append({"frame":idx,"source":f"source/{src['sheet']}.png","source_rect":src["box"],"source_row":src["row"],"source_col":src["col"],"scale":factor,"airborne_offset":airborne,"pose":key})
            return idx
        for row,d in enumerate(DIRS):
            for c,action in enumerate(ACTIONS):
                add(f"{d}:{action}",loco[row][c],scale,7 if action=="leap" else 0)
        # Action sheet is an independently generated set. Normalize upright talk
        # pose height to role scale, then keep exact relative heights of all work/rest poses.
        if actions:
            ar=actions[role_i]
            stand=[ar[c]["image"].height for c in [3,4] if ar[c]]
            if stand:
                action_scale=36/float(np.median(stand))
                for c,name in enumerate(["work_a","work_b","rest","talk_a","talk_b","crouch"]):
                    add(f"down:{name}",ar[c],action_scale)
        if role=="guard" and smith:
            for row,d in enumerate(["down","left"]):
                row_src=smith[row];stand=row_src[2]
                if not stand:continue
                sc=36/stand["image"].height
                for c,name in enumerate(["smith_ready","smith_strike","smith_recover"]):
                    add(f"{d}:{name}",row_src[c],sc)
        if not packed:continue
        animations={}
        def seq(action,d,poses,fps,loop=True,min_unique=1):
            frames=[index[f"{d}:{p}"] for p in poses if f"{d}:{p}" in index]
            unique={hashlib.sha256(packed[i].tobytes()).hexdigest() for i in frames}
            # A sequence must really contain the claimed distinctive art.
            if len(unique)<min_unique:return
            animations.setdefault(action,{})[d]={"frames":frames,"fps":fps,"loop":loop}
        for d in DIRS:
            seq("idle",d,["idle"],2)
            if all(f"{d}:{p}" in index for p in ["walk_a","walk_b"]):
                seq("walk",d,["walk_a","idle","walk_b","idle"],8,min_unique=2)
            if all(f"{d}:{p}" in index for p in ["run_a","run_b"]):
                seq("run",d,["run_a","run_b"],11,min_unique=2)
            if f"{d}:leap" in index:
                seq("jump",d,["crouch","leap","crouch","idle"] if d=="down" else ["idle","leap","idle"],8,False,min_unique=2)
        if all("down:"+p in index for p in ["work_a","work_b"]):
            seq("work","down",["work_a","work_b"],3,min_unique=2)
            alias={"villager":"work_trade","herbalist":"work_gather","guard":"work_guard","wanderer":"work_labor"}[role]
            if "work" in animations:animations[alias]=animations["work"]
        seq("rest","down",["rest"],1)
        if all("down:"+p in index for p in ["talk_a","talk_b"]):
            seq("talk","down",["talk_a","talk_b"],3,min_unique=2)
        if role=="guard":
            for d in ["down","left"]:
                if all(f"{d}:{p}" in index for p in ["smith_ready","smith_strike","smith_recover"]):
                    seq("work_smith",d,["smith_ready","smith_strike","smith_recover"],5,min_unique=3)
        atlas=Image.new("RGBA",(COLS*W,math.ceil(len(packed)/COLS)*H))
        for i,cell in enumerate(packed):atlas.alpha_composite(cell,((i%COLS)*W,(i//COLS)*H))
        file=DST/f"npc-{role}.png";atlas.save(file,optimize=True)
        manifest["variants"][role]={"file":file.name,"sha256":digest(file),"width":atlas.width,"height":atlas.height,"frame_count":len(packed),"animations":animations,"frame_provenance":provenance}
        # Transparent original art on a neutral QA contact surface, never runtime art.
        contact=Image.new("RGB",atlas.size,"#3b4b3f");contact.paste(atlas,mask=atlas.getchannel("A"))
        contact.resize((atlas.width*2,atlas.height*2),Image.Resampling.NEAREST).save(QA/f"{role}-contact.png")
    (DST/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
    print(json.dumps({r:{a:list(ds) for a,ds in v["animations"].items()} for r,v in manifest["variants"].items()},indent=2))
if __name__=="__main__":main()
