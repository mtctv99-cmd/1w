#!/usr/bin/env python3
"""Extract original generated diagonal Vân Du cels with stable registration.
Only original nearest-sampled RGB survives. A deterministic alpha-only edge
cleanup removes ImageGen transparency/key noise; no drawn or rotated poses.
Cardinal atlases remain separately untouched.
"""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import label, find_objects, binary_erosion
import hashlib,json
ROOT=Path(__file__).resolve().parents[3]
SRC=ROOT/'art/source/player-diagonal-vandu'; OUT=ROOT/'web/assets/player-customization'
ROWS=['down_right','down_left','up_right','up_left']; SCALES={'walk':.113,'strike':.132,'punch':.132,'kick':.129,'dodge':.134}
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()

def cleanup(im):
    v=np.array(im); a=v[:,:,3]; rgb=v[:,:,:3].astype(np.int32)
    support=a>=170
    # vivid key-color fringe is not part of this muted robe palette; only
    # remove near boundary. RGB of every retained pixel remains byte-exact.
    edge=~binary_erosion(support,structure=np.ones((3,3),bool), border_value=0)
    chroma=rgb.max(axis=2)-rgb.min(axis=2)
    key=(rgb.min(axis=2)<60)&(rgb.max(axis=2)>130)&(chroma>110)&edge
    keep=support&~key
    n,ct=label(keep,structure=np.ones((3,3),bool)); count=np.bincount(n.ravel()); count[0]=0
    assert ct and max(count)>100
    keep &= n==int(count.argmax())
    v[:,:,3]=np.where(keep,a,0)
    # Canonical transparent canvas padding; no visible colors added/edited.
    v[~keep]=0
    return Image.fromarray(v,'RGBA')

def extract(action,scale):
    path=SRC/f'{action}-source.png'; im=Image.open(path).convert('RGBA'); a=np.array(im.getchannel('A'))
    lab,n=label(a>170,structure=np.ones((3,3))); counts=np.bincount(lab.ravel()); boxes=[]
    for i,s in enumerate(find_objects(lab)):
      if s is None or counts[i+1]<300:continue
      yy,xx=s;boxes.append((xx.start,yy.start,xx.stop,yy.stop))
    boxes.sort(key=lambda b:b[1]); assert len(boxes)==16,(action,len(boxes))
    grid=[sorted(boxes[i*4:(i+1)*4],key=lambda b:(b[0]+b[2])/2) for i in range(4)]
    for row in grid:
      for left,right in zip(row,row[1:]):assert left[2]<right[0],(action,left,right)
    w,h=(32,40) if action=='walk' else (64,64); ax,ay=(16,38) if action=='walk' else (32,46)
    atlas=Image.new('RGBA',(w*4,h*4)); frames=[]
    for r,row in enumerate(grid):
      for c,b in enumerate(row):
        l,t,rr,bot=b; bh=bot-t
        # Walk/dash center between feet rather than snap to only lower stride
        # foot; use robust lower torso center. Attacks use planted foot band.
        if action in ('walk','dodge'):
          band=a[t+round(bh*.55):t+round(bh*.85),l:rr]>170
          method='lower-torso-center'
        else:
          band=a[max(t,bot-round(bh*.12)):bot,l:rr]>170
          method='planted-feet-band'
        ys,xs=np.where(band); assert len(xs)>0
        fx=l+(np.percentile(xs,10)+np.percentile(xs,90))/2; fy=bot
        crop=(max(0,l-2),max(0,t-2),min(im.width,rr+2),min(im.height,bot+2)); raw=im.crop(crop)
        dw,dh=round(raw.width*scale),round(raw.height*scale)
        sprite=cleanup(raw.resize((dw,dh),Image.Resampling.NEAREST))
        sx=round((fx-crop[0])*dw/raw.width);sy=round((fy-crop[1])*dh/raw.height)
        ox,oy=ax-sx,ay-sy;assert ox>=0 and oy>=0 and ox+dw<=w and oy+dh<=h,(action,b,ox,oy,dw,dh)
        atlas.paste(sprite,(c*w+ox,r*h+oy))
        frames.append({'facing':ROWS[r],'row':r,'column':c,'source':str(path.relative_to(ROOT)), 'source_crop':list(crop), 'source_support_anchor':[round(float(fx),3),fy], 'anchor_method_x':method,'scale':scale,'scaled_size':[dw,dh],'offset':[ox,oy]})
    path=OUT/f'van-du-diag-{action}.png';path.parent.mkdir(parents=True,exist_ok=True);atlas.save(path)
    return {'kind':action,'file':str(path.relative_to(ROOT)),'sha256':sha(path),'cell':[w,h],'anchor':[ax,ay],'rows':ROWS,'columns':4,'frames':frames}

if __name__=='__main__':
    records=[extract(action,s) for action,s in SCALES.items()]
    manifest={'schema_version':1,'appearance_id':'male_adult_van_du','rows':ROWS,'generation':'OpenAI built-in ImageGen, original new diagonal poses, no cardinal transformations','processing':'actual component source crop, fixed per-sheet nearest resize, alpha-only threshold 170 and vivid-color boundary cleanup plus disconnected matte removal, transparent padding; no new visible color pixels','status':'art candidate only, runtime/managed QA separate','walk_columns':4,'idle_column':0,'walk_sequence':[1,2,3],'sources':{str(p.relative_to(ROOT)):sha(p) for p in sorted(SRC.glob('*-source.png'))},'assets':records}
    (OUT/'van-du-diag-manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
    print('Generated exact native 5 atlases / 80 genuine diagonal cels')
