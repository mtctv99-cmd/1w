#!/usr/bin/env python3
"""Reproducible nearest-only crops from genuine built-in ImageGen sheets."""
from pathlib import Path
import hashlib, json
from PIL import Image
ROOT=Path(__file__).resolve().parents[3]
ART=ROOT/"art/source/world-architecture"
OUT=ROOT/"web/assets"
OUT.mkdir(parents=True,exist_ok=True)
A="foothill-architecture-sheet.png"
B="foothill-elevation-sheet.png"
# Exact source boxes retain alpha silhouette; resize nearest to natural pixel scale.
# Anchor coordinates are [x,y] in image pixels; existing renderer draws bottom center.
entries=[
 dict(id="building-waystation",source=A,crop=[35,25,778,601],size=[112,87],pivot=[56,86],orientation="south-front",placement="building",native_width=112,footprint=[112,82],entry=[0,15],status="next-slice-candidate",notes="Roof and front stairs extend beyond depth. Building base y290; POI front south x706,y305 in approved shifted candidate geometry. Never place a door at the roof."),
 dict(id="prop-checkpoint-gate",source=A,crop=[883,110,1409,567],size=[120,104],pivot=[60,103],orientation="east-west span, south-front",placement="decor",native_width=120,footprint=None,entry=[0,0],status="next-slice-candidate",notes="Open transparent passage. Never give one full-width collider. Separate post/wall blocks only; art at proposed x706,y344."),
 dict(id="prop-retaining-wall-h",source=A,crop=[109,770,711,942],size=[64,18],pivot=[32,17],orientation="east-west",placement="decor",native_width=64,footprint=[64,8],status="next-slice-candidate",notes="Foot-line anchor; repeat end-to-end only with authored continuous collision. Partial final segment use art_width proportional with exact block_size."),
 dict(id="prop-retaining-wall-v",source=A,crop=[1078,637,1172,1057],size=[14,64],pivot=[7,63],orientation="north-south",placement="decor",native_width=14,footprint=[14,64],status="next-slice-candidate",notes="Visual bottom-center anchor; collider center offset north by 32px. Existing Decor block_size is centered on x,y, so use explicit art offset or separate collider; do NOT place centered block at bottom anchor."),
 dict(id="prop-retaining-wall-h-short",source=A,crop=[109,770,410,942],size=[32,18],pivot=[16,17],orientation="east-west",placement="decor",native_width=32,footprint=[32,8],status="next-slice-candidate",notes="Exact left half of source long wall: no stretching, close remainder in perimeter."),
 dict(id="prop-retaining-wall-v-short",source=A,crop=[1078,637,1172,847],size=[14,32],pivot=[7,31],orientation="north-south",placement="decor",native_width=14,footprint=[14,32],status="next-slice-candidate",notes="Exact north half of source long wall, bottom anchor. Collider center offset north by 16px."),
 dict(id="prop-stone-stairs",source=B,crop=[104,90,531,414],size=[48,36],pivot=[24,35],orientation="ascending north",placement="decor",native_width=48,footprint=None,entry=[0,0],status="future-height-authority-only",notes="Only use after authoritative stair traversal and upper/lower connected surfaces. Art alone does not raise altitude."),
 dict(id="prop-retaining-ledge-h",source=B,crop=[660,157,1244,411],size=[64,28],pivot=[32,27],orientation="east-west south-facing cliff",placement="decor",native_width=64,footprint=None,status="future-height-authority-only",notes="Physical edge/occlusion must follow actual heightfield/collider; not a climbable slope until Rust supports it."),
 dict(id="building-watchtower",source=B,crop=[143,514,509,1156],size=[58,102],pivot=[29,101],orientation="south-front",placement="building",native_width=58,footprint=[52,42],entry=[0,14],status="future-fortification-kit",notes="Keep roof occlusion separate from low physical base. No playable watchtower until real interior or interaction exists."),
 dict(id="prop-foothill-rock-outcrop",source=B,crop=[749,871,1147,1065],size=[40,20],pivot=[20,19],orientation="south-front",placement="decor",native_width=40,footprint=[27,10],status="next-slice-optional",notes="Low rock, block the visible base only; use authored coordinates outside path/pond.")
]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
sources={s:sha(ART/s) for s in [A,B]}
for e in entries:
  with Image.open(ART/e["source"]) as im:
    crop=im.convert("RGBA").crop(e["crop"]).resize(tuple(e["size"]),Image.Resampling.NEAREST)
  p=OUT/(e["id"]+".png");crop.save(p)
  e["file"]="web/assets/"+p.name
  e["source_sha256"]=sources[e["source"]]
  e["sha256"]=sha(p)
  e["alpha"]=True
  lo,hi=crop.getchannel("A").getextrema();assert lo==0 and hi>=230
  print(e["id"],e["size"],crop.getchannel("A").getbbox(),e["sha256"][:12])
# Record actual transparent gate passage from source pixels at floor-level.
gate=next(e for e in entries if e["id"]=="prop-checkpoint-gate")
a=Image.open(OUT/"prop-checkpoint-gate.png").getchannel("A");w,h=a.size
def clear_interval(y):
 if a.getpixel((w//2,y))>24:return None
 l=w//2;r=w//2
 while l>0 and a.getpixel((l-1,y))<=24:l-=1
 while r<w-1 and a.getpixel((r+1,y))<=24:r+=1
 return [l,r+1]
gate["ground_open_rows"]={str(y):clear_interval(y) for y in range(h-24,h-3)}
assert all(v and v[1]-v[0]>=44 for v in gate["ground_open_rows"].values())
gate["conservative_open_local"]=[max(v[0] for v in gate["ground_open_rows"].values()),min(v[1] for v in gate["ground_open_rows"].values())]
manifest={"schema_version":1,"generation":"OpenAI built-in ImageGen","projection":"top-down 3/4 south-facing, 16px tile scale","processing":"lossless original retained; exact crop + nearest-neighbor resize only; no drawn decorative pixels","sources":sources,"entries":entries}
(OUT/"world-architecture-manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
print("gate conservative passage",gate["conservative_open_local"])
