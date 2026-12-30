#!/usr/bin/env python3
"""Crop actual generated stationary player cels; no authored motion or pixels."""
from PIL import Image
from pathlib import Path
import hashlib,json
ROOT=Path(__file__).resolve().parents[3]
ART=ROOT/"art/source/player-postures";OUT=ROOT/"web/assets";OUT.mkdir(exist_ok=True,parents=True)
source=ART/"player-seated-sheet.png";im=Image.open(source).convert("RGBA")
rows=["down","left","right","up"];actions=["meditate","rest"];cell=(32,40);pivot=(16,38)
rects=[[[190,141,373,402],[601,141,778,408]],
 [[190,509,359,755],[604,509,755,757]],
 [[206,862,374,1106],[617,862,770,1109]],
 [[190,1221,374,1457],[609,1221,772,1464]]]
out=Image.new("RGBA",(64,160));poses=[]
for row,direction in enumerate(rows):
 for col,action in enumerate(actions):
  rect=rects[row][col];crop=im.crop(rect)
  size=tuple(round(v/10) for v in crop.size)
  scaled=crop.resize(size,Image.Resampling.NEAREST)
  ox=pivot[0]-size[0]//2;oy=pivot[1]-size[1]
  out.paste(scaled,(col*32+ox,row*40+oy))
  alpha=scaled.getchannel("A");assert alpha.getbbox() and alpha.getextrema()[0]==0
  poses.append(dict(action=action,facing=direction,row=row,column=col,source_crop=rect,scaled_size=list(size),cell_offset=[ox,oy]))
dest=OUT/"swordsman-seated.png";out.save(dest)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
manifest=dict(schema_version=1,source="art/source/player-postures/player-seated-sheet.png",source_sha256=sha(source),reference="web/assets/swordsman.png (existing player identity)",generated_with="OpenAI built-in ImageGen",processing="exact crop, consistent 1:10 nearest-neighbor resize and transparent cell placement; no drawn pixels",file="web/assets/swordsman-seated.png",sha256=sha(dest),cell=list(cell),feet=list(pivot),rows=rows,columns=actions,poses=poses)
(OUT/"player-postures-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("8 authored stationary player poses; 64x160 RGBA",sha(dest))
