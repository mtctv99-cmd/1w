#!/usr/bin/env python3
"""Crop the 12 ImageGen source cels, clean alpha, scale to engine sheet.

No hand-drawn or procedural rabbit art. This is a reproducible pixel-art
conversion of the original generated directional animation sheet.
"""
from pathlib import Path
import hashlib
import json
import numpy as np
from PIL import Image
from scipy.ndimage import label

HERE = Path(__file__).resolve().parent
SOURCE = HERE / 'pet-rabbit-imagegen-source.png'
ROOT = HERE.parents[2]
OUT = ROOT / 'web/assets/pet-rabbit-walk.png'
SOURCE_SHA = 'd788255474c76427944f1f23b617f6e558a8ce0925880ab096f001b446624c08'

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

assert sha(SOURCE) == SOURCE_SHA, 'unexpected source bytes'
im = np.asarray(Image.open(SOURCE).convert('RGBA'))
assert im.shape == (1448, 1086, 4)
# Source has a bit of empty spacing drift between rows. These fixed boundaries
# fall in actual transparent gutters; no sprite is truncated.
ys = [0, 374, 690, 1000, 1448]
xs = [0, 360, 715, 1086]
patches = []
for r in range(4):
    for c in range(3):
        arr = im[ys[r]:ys[r+1], xs[c]:xs[c+1]].copy()
        cc, _ = label(arr[..., 3] >= 128, np.ones((3, 3)))
        counts = np.bincount(cc.ravel()); counts[0] = 0
        mask = cc == counts.argmax()
        yy, xx = np.where(mask)
        assert xx.min() > 0 and yy.min() > 0
        assert xx.max() < arr.shape[1] - 1 and yy.max() < arr.shape[0] - 1
        # Retain only the largest connected opaque region (the generated rabbit).
        # Threshold drops semi-transparent antialias/fringe and isolated specks.
        arr[~mask] = 0; arr[mask, 3] = 255
        bbox = (xs[c]+int(xx.min()),ys[r]+int(yy.min()),xs[c]+int(xx.max())+1,ys[r]+int(yy.max())+1)
        clipped = arr[yy.min():yy.max()+1, xx.min():xx.max()+1]
        patches.append((r,c,bbox,clipped))

scale = 20 / max(max(a.shape[:2]) for _,_,_,a in patches)
sheet = Image.new('RGBA',(72,96))
parts = []
for r,c,bbox,a in patches:
    height,width=a.shape[:2]
    dim=(max(1,round(width*scale)), max(1,round(height*scale)))
    # Shared scale avoids direction-specific stretching. Downsample the authored
    # pixels, binarize alpha, then reduce palette for crisp native 24px cells.
    small=np.array(Image.fromarray(a).resize(dim,Image.Resampling.BOX))
    opacity=small[...,3]>=128
    small[~opacity]=0; small[opacity,3]=255
    cropped=Image.fromarray(small)
    bbox2 = cropped.getchannel('A').getbbox()
    cropped=cropped.crop(bbox2)
    w,h=cropped.size
    x=(24-w)//2; y=22-h
    sheet.paste(cropped,(24*c+x,24*r+y))
    parts.append({'row':r,'column':c,'source_bbox':bbox,'runtime_bbox':[x,y,x+w,y+h], 'opaque_pixels':int(opacity.sum())})

raw=np.array(sheet)
opaque=raw[...,3]==255
colors=raw[opaque,:3]
# Learn one shared 20-color palette from the converted pixels, no replacement
# art or synthetic colors; map every visible pixel to its nearest palette color.
pal_img=Image.fromarray(colors[None,...],mode='RGB').quantize(colors=20,method=Image.Quantize.MEDIANCUT,dither=Image.Dither.NONE)
pal=pal_img.convert('RGB')
raw[opaque,:3]=np.array(pal)[0]
raw[~opaque]=0
OUT.parent.mkdir(parents=True,exist_ok=True)
Image.fromarray(raw).save(OUT,optimize=True)
manifest={
    'asset_id':'pet_rabbit', 'generator':'OpenAI ImageGen built-in original',
    'source':{'path':'art/source/equipment-025/pet-rabbit-imagegen-source.png','sha256':sha(SOURCE),'dimensions':[1086,1448]},
    'runtime':{'path':'web/assets/pet-rabbit-walk.png','sha256':sha(OUT),'dimensions':[72,96], 'cell_size':[24,24], 'rows':['down','left','right','up'],'columns':['idle','walk1','walk2'],'feet_anchor_y':22,'transparent_alpha':'binary 0/255','palette_colors':len(np.unique(raw[opaque,:3],axis=0))},
    'conversion':'Fixed transparent-gutter crops; largest connected opaque region; common isotropic scale with max extent 20 px; BOX sample to native pixels; binary alpha; one shared ImageGen-derived 20-color palette; centered and foot-bottom aligned. All 12 cels distinct; no duplicate or handdrawn art.',
    'frames':parts,
}
(HERE/'pet-rabbit-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print(json.dumps(manifest,indent=2,ensure_ascii=False))
