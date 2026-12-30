#!/usr/bin/env python3
"""Exact source crop+nearest downsize of original ImageGen village art.
No drawn decoration or sprites. Service crop has small transparent alignment
padding to center genuine door relative to physical ground collider."""
from pathlib import Path
from PIL import Image
import json,hashlib
ROOT=Path(__file__).resolve().parents[3];ART=ROOT/"art/source/village-proportional";OUT=ROOT/"web/assets"
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
rows=[
 dict(art_key="village-home-modest-proportional",source="homes-clean-source.png",crop=[126,143,728,646],native=[148,124],footprint=[144,112],floor=[128,96],door=[65,67,87,107],building_ids=["home_a","home_c","home_d","home_f"],visible_storeys=1,reference="home_a and home_b existing original art; cleaned white halo using ImageGen edit"),
 dict(art_key="village-home-family-proportional",source="homes-clean-source.png",crop=[1097,82,2042,650],native=[180,108],footprint=[176,128],floor=[160,112],door=[77,59,103,94],building_ids=["home_b","home_e"],visible_storeys=1,reference="home_a and home_b existing original reference; broader family home distinct genuine left/right sheet"),
 dict(art_key="village-herb-proportional",source="services-source.png",crop=[15,41,949,716],native=[180,130],footprint=[176,144],floor=[160,128],door=[74,79,99,116],building_ids=["apothecary"],visible_storeys=1,reference="existing generated building-herb; genuine side shop detail; transparent left padding aligns door"),
 dict(art_key="village-forge-proportional",source="services-source.png",crop=[990,41,1919,722],native=[180,132],footprint=[176,144],floor=[160,128],door=[75,77,102,118],building_ids=["forge"],visible_storeys=1,reference="existing generated building-forge; distinguish furnace from door; transparent left padding aligns door"),
 dict(art_key="village-tea-proportional",source="public-source.png",crop=[117,7,1036,803],native=[212,184],footprint=[208,176],floor=[192,160],upper_floors=[[192,160],[160,112]],door=[90,127,124,171],building_ids=["tea"],visible_storeys=2,attic="visible dormer under actual pitched roof; reduced 160×112 attic floor, not third full exterior storey",reference="existing generated building-tea original identity"),
 dict(art_key="village-shrine-proportional",source="shrine-proportional-source.png",crop=[36,115,1311,1082],native=[148,112],footprint=[144,112],floor=[128,96],door=[62,56,86,88],building_ids=["sect_shrine"],visible_storeys=1,reference="existing generated building-shrine; separate wider hall generated to avoid tall roof and obstructed altar silhouette")
]
for e in rows:
 src=ART/e["source"];p=OUT/("building-"+e["art_key"]+".png")
 im=Image.open(src).convert("RGBA").crop(e["crop"]).resize(tuple(e["native"]),Image.Resampling.NEAREST);im.save(p)
 w,h=e["native"];l,t,r,b=e["door"];d=im.crop(e["door"]);a=d.getchannel("A")
 minw,minh=(20,30) if e["art_key"].startswith("village-home") else (24,32)
 assert r-l>=minw and b-t>=minh and abs((l+r)/2-w/2)<=4
 assert a.getextrema()[0]>=170 and max(max(rgb[:3]) for rgb in d.get_flattened_data())<120
 assert im.getchannel("A").getextrema()[0]==0
 e.update(file=str(p.relative_to(ROOT)),sha256=sha(p),source_sha256=sha(src),pivot=[w//2,h-1],door_size=[r-l,b-t],door_center_offset=(l+r)/2-w/2,orientation="south front top-down 3/4",status="unpublished proportional village candidate",door_annotation="Conservative actual opaque dark recessed entrance checked pixel alpha>=170; maxRGB<120. Visual aperture only; F interaction actual collider remains Rust.")
 print(e["art_key"],e["native"],e["door_size"],e["door_center_offset"],e["sha256"][:12])
manifest={"schema_version":1,"generation":"OpenAI built-in ImageGen, original and cleanup/edit retained","processing":"source crop + nearest-only native resize, transparent pad via actual source region; no drawn decorative pixels","scale":"16px tile; adult visible32 px reference","sources":{p.name:sha(p) for p in ART.glob("*.png")},"entries":rows}
(OUT/"village-proportional-architecture-manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
