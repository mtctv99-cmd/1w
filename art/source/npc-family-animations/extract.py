#!/usr/bin/env python3
"""Build unified adults + true age-specific skins and household action crops."""
from pathlib import Path
import hashlib,json,math
import numpy as np
from PIL import Image
import extract_adult as base
ROOT=Path(__file__).resolve().parent;SRC=ROOT/"source";DST=ROOT.parents[2]/"web/assets/npc-animations";QA=ROOT/"qa"
W,H,COLS=base.W,base.H,base.COLS;AX,AY=base.ANCHOR
DIRS=base.DIRS
AGES={"adult-female-cook":36,"child-female":25,"elder-male":33,"youth-male-apprentice":30}
ALIASES={"adult-male-villager":"villager","adult-female-herbalist":"herbalist","adult-male-guard":"guard"}

class Atlas:
    def __init__(self,role,v=None):
        self.role=role;self.cells=[];self.prov=[];self.index={};self.anim={}
        if v:
            im=Image.open(DST/v["file"]).convert("RGBA")
            for i in range(v["frame_count"]):
                x=i%COLS*W;y=i//COLS*H;self.cells.append(im.crop((x,y,x+W,y+H)))
            self.prov=v["frame_provenance"]
            self.index={p["pose"]:p["frame"] for p in self.prov}
            self.anim=v["animations"]
    def add(self,key,s,scale,air=0):
        if not s:return
        if [s["row"],s["col"]] in base.CONFIG.get(s["sheet"],{}).get("reject",[]):return
        cell=base.pack_cell(s,scale,air)
        if cell is None:return
        i=len(self.cells);self.cells.append(cell);self.index[key]=i
        self.prov.append({"frame":i,"source":f"source/{s['sheet']}.png","source_rect":s["box"],"source_row":s["row"],"source_col":s["col"],"scale":scale,"airborne_offset":air,"pose":key})
    def seq(self,a,d,poses,fps,loop=True,minimum=1):
        frames=[self.index[f"{d}:{p}"] for p in poses if f"{d}:{p}" in self.index]
        distinct={hashlib.sha256(self.cells[i].tobytes()).hexdigest() for i in frames}
        if len(distinct)<minimum:return
        self.anim.setdefault(a,{})[d]={"frames":frames,"fps":fps,"loop":loop}
    def alias(self,dst,src):
        if src in self.anim:self.anim[dst]=self.anim[src]
    def finish(self,extra=None):
        if not self.cells:return None
        im=Image.new("RGBA",(COLS*W,math.ceil(len(self.cells)/COLS)*H))
        for i,cell in enumerate(self.cells):im.alpha_composite(cell,((i%COLS)*W,(i//COLS)*H))
        f=DST/f"npc-{self.role}.png";im.save(f,optimize=True)
        contact=Image.new("RGB",im.size,"#3b4b3f");contact.paste(im,mask=im.getchannel("A"));contact.resize((im.width*2,im.height*2),Image.Resampling.NEAREST).save(QA/f"{self.role}-contact.png")
        return {"file":f.name,"sha256":base.digest(f),"width":im.width,"height":im.height,"frame_count":len(self.cells),"animations":self.anim,"frame_provenance":self.prov,"render_scale":1,**(extra or {})}
def medscale(frames,px,fallback=None):
    h=[s["image"].height for s in frames if s]
    return px/float(np.median(h)) if h else fallback
def main():
    # Adult extraction is repeated from original generated sheets, preserving exact base contract.
    base.main()
    path=DST/"manifest.json";m=json.loads(path.read_text())
    life=base.load_sheet("adult-life",3,6)
    carry=base.load_sheet("herbalist-carry",4,3)
    if life or carry:
        for row,role in enumerate(["villager","herbalist","guard"]):
            b=Atlas(role,m["variants"][role])
            if life:
                ar=life[row]
                names=[
                    ["farm_a","farm_b","harvest_a","harvest_b","transport_a","transport_b"],
                    ["feed_a","feed_b","eat_a","eat_b","cradle","serve"],
                    ["eat_a","eat_b","meal_a","meal_b","seated","adjust"]
                ][row]
                reference=[0,4,5] if row==0 else ([0,2,3,5] if row==1 else [0,1,2,3,5])
                sc=medscale([ar[i] for i in reference],36)
                if sc:
                    for c,n in enumerate(names):b.add(f"down:{n}",ar[c],sc)
                if role=="villager":
                    for a,poses in [("work_farm",["farm_a","farm_b"]),("work_harvest",["harvest_a","harvest_b"]),("work_transport",["transport_a","transport_b"])]:
                        b.seq(a,"down",poses,3,minimum=2)
                if role=="herbalist":
                    b.seq("feeding","down",["feed_a","feed_b"],3,minimum=2);b.seq("eating","down",["eat_a","eat_b"],3,minimum=2)
                    b.seq("deliver","down",["serve"],1)
                if role=="guard":
                    b.seq("eating","down",["eat_a","eat_b"],3,minimum=2);b.seq("deliver","down",["meal_a","meal_b"],3,minimum=2)
            if role=="herbalist" and carry:
                sc=medscale([r[0] for r in carry],36)
                if sc:
                    for i,d in enumerate(DIRS):
                        for c,n in enumerate(["carry_idle","carry_walk_a","carry_walk_b"]):b.add(f"{d}:{n}",carry[i][c],sc)
                        b.seq("carry_idle",d,["carry_idle"],1)
                        b.seq("carry_walk",d,["carry_walk_a","carry_idle","carry_walk_b","carry_idle"],6,minimum=2)
                    b.alias("carry","carry_idle")
            m["variants"][role]=b.finish()
    family=base.load_sheet("family-actions",4,6)
    for ri,(role,height) in enumerate(AGES.items()):
        elder=role=="elder-male"
        loco=base.load_sheet(role,4,4 if elder else 6)
        if not loco:continue
        sc=medscale([r[0] for r in loco],height);b=Atlas(role)
        if not sc:continue
        names=["idle","walk_a","walk_b","idle_alt"] if elder else base.ACTIONS
        for i,d in enumerate(DIRS):
            for c,n in enumerate(names):b.add(f"{d}:{n}",loco[i][c],sc,5 if n=="leap" else 0)
            b.seq("idle",d,["idle"],1)
            b.seq("walk",d,["walk_a","idle","walk_b","idle"],6 if elder else 8,minimum=2)
            if elder:continue
            b.seq("run",d,["run_a","run_b"],10,minimum=2)
            b.seq("jump",d,["idle","leap","idle"],8,False,minimum=2)
        if family:
            ar=family[ri]
            name_sets=[
                ["cook_a","cook_b","rest","eat_a","eat_b","serve"],
                ["play_a","play_b","rest","learn_a","learn_b","eat"],
                ["rest","eat_a","eat_b","talk_a","talk_b","idle_cane"],
                ["smith_a","smith_b","rest","learn_a","learn_b","eat"]
            ]
            refs=[[0,1,5],[0,1],[5],[0,1]][ri]
            scl=medscale([ar[i] for i in refs],height,sc)
            for c,n in enumerate(name_sets[ri]):b.add(f"down:{n}",ar[c],scl)
            if role=="adult-female-cook":
                b.seq("work_cook","down",["cook_a","cook_b"],3,minimum=2);b.alias("work","work_cook")
                b.seq("eating","down",["eat_a","eat_b"],3,minimum=2);b.seq("deliver","down",["serve"],1)
            elif role=="child-female":
                b.seq("play","down",["play_a","play_b"],5,minimum=2);b.seq("learn","down",["learn_a","learn_b"],2,minimum=2)
                b.seq("eating","down",["eat"],1)
            elif elder:
                b.seq("eating","down",["eat_a","eat_b"],2,minimum=2);b.seq("talk","down",["talk_a","talk_b"],2,minimum=2)
            else:
                b.seq("work_smith","down",["smith_a","smith_b"],4,minimum=2);b.alias("work","work_smith")
                b.seq("learn","down",["learn_a","learn_b"],2,minimum=2);b.seq("eating","down",["eat"],1)
            b.seq("rest","down",["rest"],1)
        v=b.finish({"age_group":"elder" if elder else "child" if role=="child-female" else "youth" if role=="youth-male-apprentice" else "adult","native_upright_height":height})
        if v:m["variants"][role]=v
    baby=base.load_sheet("infant-male",1,4)
    if baby:
        b=Atlas("infant-male");sc=medscale(baby[0],13)
        if sc:
            for i,d in enumerate(DIRS):
                b.add(f"{d}:carried",baby[0][i],sc)
                b.seq("carried",d,["carried"],1)
            v=b.finish({"age_group":"infant","dependent_only":True,"native_upright_height":13,"carry_offsets":{"down":[1,-13],"left":[-5,-13],"right":[5,-13],"up":[7,-16]}})
            if v:m["variants"]["infant-male"]=v
    m["appearance_aliases"]=ALIASES
    m["sources"]={f"source/{p.name}":{"sha256":base.digest(p),"size":list(Image.open(p).size)} for p in sorted(SRC.glob("*.png"))}
    path.write_text(json.dumps(m,ensure_ascii=False,indent=2)+"\n")
    print("Family manifest:",{k:(v["frame_count"],list(v["animations"])) for k,v in m["variants"].items()})
if __name__=="__main__":main()
