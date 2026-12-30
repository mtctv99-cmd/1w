"""Crop/scale actual generated poses; no procedural character imagery."""
from pathlib import Path
from PIL import Image, ImageFilter
import json
p=Path(__file__).resolve().parent.parent
im=Image.open(p/'art/source/player-sword-attack-sheet.png').convert('RGBA')
# Asymmetric cells leave the extended blade intact. Source foot anchors are
# read from the actual boot positions, not the often much wider blade bounds.
rows=[0,308,600,892,1246]
cols=[0,315,590,969,1263]
feet=[
 [(180,286),(480,284),(780,279),(1088,284)],
 [(174,578),(480,574),(807,576),(1093,579)],
 [(164,863),(468,864),(748,862),(1083,862)],
 [(172,1199),(468,1200),(759,1197),(1080,1200)],
]
scale=[33/262,32/247,30/239,33/267]
cell=64
pivot=(32,46)
atlas=Image.new('RGBA',(cell*4,cell*4))
entries=[]
for r in range(4):
 for c in range(4):
  x0,y0,x1,y1=cols[c],rows[r],cols[c+1],rows[r+1]
  t=im.crop((x0,y0,x1,y1))
  a=t.getchannel('A').filter(ImageFilter.MedianFilter(3))
  bbox=a.point(lambda n:255 if n>120 else 0).getbbox()
  t.putalpha(a.point(lambda n:0 if n<80 else 255 if n>=250 else n))
  t=t.crop(bbox)
  f=scale[r]
  w,h=(max(1,round(t.width*f)),max(1,round(t.height*f)))
  t=t.resize((w,h),Image.Resampling.NEAREST)
  sx,sy=feet[r][c]
  px=pivot[0]-round((sx-x0-bbox[0])*f)
  py=pivot[1]-round((sy-y0-bbox[1])*f)
  assert 0<=px and 0<=py and px+w<=cell and py+h<=cell, (r,c,px,py,w,h)
  atlas.alpha_composite(t,(c*cell+px,r*cell+py))
  entries.append({'row':r,'col':c,'sourceBounds':[x0+bbox[0],y0+bbox[1],x0+bbox[2],y0+bbox[3]],'sourceFeet':[sx,sy],'rowScale':f})
atlas.save(p/'web/assets/swordsman-strike.png')
(p/'art/source/player-sword-attack-anchors.json').write_text(json.dumps({'cell':[64,64],'pivot':list(pivot),'rows':['down','left','right','up'],'frames':['windup','contact','follow-through','recovery'],'source':'player-sword-attack-sheet.png','entries':entries},indent=2)+'\n')
bg=Image.new('RGBA', atlas.size,(57,70,49,255))
bg.alpha_composite(atlas)
bg.resize((768,768),Image.Resampling.NEAREST).save(p/'art/strike-preview.png')
