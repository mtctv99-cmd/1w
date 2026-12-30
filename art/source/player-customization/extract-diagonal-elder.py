#!/usr/bin/env python3
"""Extract original ImageGen cels using connected components, nearest resize, transparent padding.
No generated/recolored/flipped drawing pixels; original cardinal files are untouched."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import label,find_objects
import hashlib,json
ROOT=Path(__file__).resolve().parents[3]
ART=ROOT/"art/source/player-customization"
OUT=ROOT/"web/assets/player-customization"
OUT.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
ROWS=["down_right","down_left","up_right","up_left"]
PRE="elder-diag-"
records=[]
def sources(name,cols,rows):
 p=ART/(PRE+name+"-source.png")
 im=Image.open(p).convert("RGBA");a=np.array(im.getchannel("A"))
 lab,n=label(a>64,structure=np.ones((3,3)));counts=np.bincount(lab.ravel());boxes=[]
 for i,s in enumerate(find_objects(lab)):
  if s is None or counts[i+1]<300:continue
  y,x=s;boxes.append((x.start,y.start,x.stop,y.stop))
 assert len(boxes)==cols*rows,(p.name,len(boxes))
 boxes.sort(key=lambda b:b[1])
 out=[sorted(boxes[i*cols:(i+1)*cols],key=lambda b:(b[0]+b[2])/2) for i in range(rows)]
 for row in out:
  for b,c in zip(row,row[1:]): assert b[2]<c[0],(p.name,b,c)
 return p,im,a,out
def add(canvas,cell,src,b,row,col,scale,anchor):
 p,im,a,_=src;x0,y0,x1,y1=b
 band=max(y0,y1-max(5,(y1-y0)//10))
 sy,sx=np.where(a[band:y1,x0:x1]>64);assert len(sx)>0
 foot=(x0+(np.percentile(sx,10)+np.percentile(sx,90))/2,y1)
 crop=[max(0,x0-2),max(0,y0-2),min(im.width,x1+2),min(im.height,y1+2)]
 raw=im.crop(crop);dw,dh=max(1,round(raw.width*scale)),max(1,round(raw.height*scale))
 sprite=raw.resize((dw,dh),Image.Resampling.NEAREST)
 fx=round((foot[0]-crop[0])*dw/raw.width);fy=round((foot[1]-crop[1])*dh/raw.height)
 ox,oy=anchor[0]-fx,anchor[1]-fy
 assert 0<=ox and 0<=oy and ox+dw<=cell[0] and oy+dh<=cell[1],(p.name,b,foot,ox,oy,dw,dh)
 canvas.paste(sprite,(col*cell[0]+ox,row*cell[1]+oy))
 return dict(facing=ROWS[row],row=row,column=col,source=p.name,source_crop=crop,source_feet=[round(foot[0],3),foot[1]],scale=scale,scaled_size=[dw,dh],offset=[ox,oy])
def write(name,im,cell,anchor,fs):
 p=OUT/(PRE+name+".png");im.save(p)
 assert len(fs)==16
 signatures=[]
 for r in range(4):
  row=[]
  for c in range(4):
   a=im.crop((c*cell[0],r*cell[1],(c+1)*cell[0],(r+1)*cell[1]))
   bbox=a.getchannel("A").point(lambda x:255 if x>64 else 0).getbbox()
   assert bbox and bbox[0]>=0 and bbox[1]>=0 and bbox[2]<=cell[0] and bbox[3]<=cell[1] and abs(bbox[3]-anchor[1])<=2,(name,r,c,bbox)
   assert bbox[2]-bbox[0]>=9 and bbox[3]-bbox[1]>=14,(name,r,c,bbox)
   sig=hashlib.sha256(a.tobytes()).hexdigest()
   assert sig not in row,(name,r,c,"duplicate frame")
   row.append(sig);signatures.append(sig)
 assert len(set(signatures))==16,(name,"duplicate cels globally")
 records.append(dict(id=PRE+name,file=str(p.relative_to(ROOT)),sha256=sha(p),cell=list(cell),anchor=list(anchor),rows=ROWS,columns=4,frames=fs))
walk=sources("walk",4,4)
im=Image.new("RGBA",(128,160));fs=[]
for r in range(4):
 for c in range(4):fs.append(add(im,(32,40),walk,walk[3][r][c],r,c,.12,(16,38)))
write("walk",im,(32,40),(16,38),fs)
sd=sources("strike-dash",8,4);melee=sources("melee",8,4);nw=sources("nw-corrections",4,3)
for name,src,start,nwrow in [("strike",sd,0,0),("dodge",sd,4,None),("punch",melee,0,1),("kick",melee,4,2)]:
 im=Image.new("RGBA",(256,256));fs=[]
 for r in range(4):
  for c in range(4):
   if r==3 and nwrow is not None:fs.append(add(im,(64,64),nw,nw[3][nwrow][c],r,c,.115,(32,46)))
   else:fs.append(add(im,(64,64),src,src[3][r][start+c],r,c,.18,(32,46)))
 write(name,im,(64,64),(32,46),fs)
sources_manifest={p.name:sha(p) for p in sorted(ART.glob(PRE+"*-source.png"))}
manifest=dict(schema_version=1,preset_id="male_elder_taoist",generation="OpenAI built-in ImageGen",source_processing="component crops, fixed nearest-neighbor scales, transparent anchor padding only",base_commit="b7dc95da0070c77a1b2bded69c14ecc42f02420e",sources=sources_manifest,rows=ROWS,assets=records,status="diagonal_ground_assets_candidate",notes="All 80 source-derived diagonal cels; NW strike/punch/kick replaced with upper-left-facing corrected original generation. Existing cardinal, mount and posture assets unchanged; mount/posture diagonal fallback in renderer may use corresponding same identity cardinal.")
p=OUT/"elder-diagonal-manifest.json";p.write_text(json.dumps(manifest,indent=2)+"\n")
print("PASS",sum(len(r["frames"]) for r in records),"unique original cels, fixed anchor and cell coverage; manifest",sha(p))
