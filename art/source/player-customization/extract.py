#!/usr/bin/env python3
"""Reproducible original generated cels, nearest-only source crops and transparent padding.
Connected-component grouping separates real cels when an extended sword crosses nominal
grid columns; fixed sheet scales avoid per-frame character resizing."""
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import label,find_objects
import hashlib,json
ROOT=Path(__file__).resolve().parents[3];ART=ROOT/"art/source/player-customization";OUT=ROOT/"web/assets/player-customization"
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
rows=["down","left","right","up"];records=[]
def components(path,cols,nrows):
 im=Image.open(path).convert("RGBA");alpha=np.array(im.getchannel("A"))
 lab,n=label(alpha>64,structure=np.ones((3,3)));counts=np.bincount(lab.ravel());objs=find_objects(lab)
 boxes=[]
 for i,s in enumerate(objs):
  if s is None or counts[i+1]<300:continue
  yy,xx=s;boxes.append((xx.start,yy.start,xx.stop,yy.stop))
 assert len(boxes)==cols*nrows,(path.name,len(boxes))
 # Components sorted by top Y, then horizontal center within each row.
 boxes.sort(key=lambda b:b[1])
 grid=[sorted(boxes[i*cols:(i+1)*cols],key=lambda b:(b[0]+b[2])/2) for i in range(nrows)]
 for row in grid:
  for aa,bb in zip(row,row[1:]):assert aa[2]<=bb[0],(path.name,aa,bb)
 return im,alpha,grid
def lower_x(alpha,b,y=None):
 """Actual pixel support/foot centroid in low body band, not entire sword extent."""
 x0,y0,x1,y1=b
 y=y1 if y is None else y
 top=max(y0,y-max(5,(y1-y0)//10))
 sub=alpha[top:y,x0:x1]>64
 yy,xx=np.where(sub)
 assert len(xx),(b,top,y)
 return float(x0+(np.percentile(xx,10)+np.percentile(xx,90))/2)
def source(name,cols,nrows):return components(ART/("female-sage-"+name+"-source.png"),cols,nrows)
def add(atlas,cell,source_name,im,alpha,b,row,col,scale,anchor,foot=None):
 x0,y0,x1,y1=b
 foot=(lower_x(alpha,b),y1) if foot is None else foot
 crop=[max(0,x0-2),max(0,y0-2),min(im.width,x1+2),min(im.height,y1+2)]
 raw=im.crop(crop);dw=max(1,round(raw.width*scale));dh=max(1,round(raw.height*scale))
 sprite=raw.resize((dw,dh),Image.Resampling.NEAREST)
 fx=round((foot[0]-crop[0])*dw/raw.width);fy=round((foot[1]-crop[1])*dh/raw.height)
 ox=anchor[0]-fx;oy=anchor[1]-fy
 assert 0<=ox and 0<=oy and ox+dw<=cell[0] and oy+dh<=cell[1],(source_name,b,foot,ox,oy,dw,dh,cell)
 atlas.paste(sprite,(col*cell[0]+ox,row*cell[1]+oy))
 return {"facing":rows[row],"row":row,"column":col,"source":f"female-sage-{source_name}-source.png","source_crop":crop,"source_feet":[round(foot[0],3),foot[1]],"scale":scale,"scaled_size":[dw,dh],"offset":[ox,oy]}
def write(name,atlas,cell,anchor,frames):
 p=OUT/(name+".png");atlas.save(p);records.append({"id":name,"file":str(p.relative_to(ROOT)),"sha256":sha(p),"cell":list(cell),"anchor":list(anchor),"rows":rows,"columns":atlas.width//cell[0],"frames":frames})
# Walk = idle + 3 actual unique gait frames, 4 columns (legacy default is 3).
im,a,g=source("walk",4,4);atlas=Image.new("RGBA",(128,160));f=[]
for r in range(4):
 for c in range(4):f.append(add(atlas,(32,40),"walk",im,a,g[r][c],r,c,.128,(16,38)))
write("female-sage-walk",atlas,(32,40),(16,38),f)
# Meditate/rest, two true stationary cels per facing.
im,a,g=source("posture",2,4);atlas=Image.new("RGBA",(64,160));f=[]
for r in range(4):
 for c in range(2):f.append(add(atlas,(32,40),"posture",im,a,g[r][c],r,c,.09,(16,38)))
write("female-sage-posture",atlas,(32,40),(16,38),f)
# Each pair of action columns becomes a separate 4×4 atlas. Use same fixed
# sheet scale; crop avoids neighboring limb crossing nominal cells.
for src,actions in [("melee",("punch","kick")),("strike-dash",("strike","dodge"))]:
 im,a,g=source(src,8,4)
 for i,name in enumerate(actions):
  atlas=Image.new("RGBA",(256,256));f=[]
  for r in range(4):
   for c in range(4):
    b=g[r][i*4+c];f.append(add(atlas,(64,64),src,im,a,b,r,c,.19,(32,46)))
  write("female-sage-"+name,atlas,(64,64),(32,46),f)
# One composite female/horse body, same ground pivot as existing mount.
im,a,g=source("horse",4,4);atlas=Image.new("RGBA",(384,384));f=[]
for r in range(4):
 for c in range(4):
  b=g[r][c]
  # Horse ground center uses silhouette midpoint (both hooves) to avoid
  # moving rider anchor with alternating single supporting hoof.
  foot=((b[0]+b[2])/2,b[3])
  f.append(add(atlas,(96,96),"horse",im,a,b,r,c,.26,(48,76),foot))
write("female-sage-horse",atlas,(96,96),(48,76),f)
# Front/back sword from the real direction-corrected source; side cels
# from original composite. Platform contact at native y60, ground pivot y76.
im,a,g=source("flying",4,4);fb,balpha,bg=source("flying-fb",4,2);atlas=Image.new("RGBA",(384,384));f=[]
contact_fb=[[326,326,326,326],[780,780,780,780]]
for r in range(4):
 for c in range(4):
  if r in (0,3):
   rr=0 if r==0 else 1;b=bg[rr][c];fy=contact_fb[rr][c]
   fx=lower_x(balpha,b,fy);f.append(add(atlas,(96,96),"flying-fb",fb,balpha,b,r,c,.115,(48,60),(fx,fy)))
  else:
   b=g[r][c];fy=b[3]-23;fx=lower_x(a,b,fy)
   f.append(add(atlas,(96,96),"flying",im,a,b,r,c,.20,(48,60),(fx,fy)))
write("female-sage-flying-sword",atlas,(96,96),(48,76),f)
records[-1]["platform_anchor"]=[48,60];records[-1]["art_altitude_px"]=16
# Actual portrait, fit into existing 96×112 with transparent margins.
p=ART/"female-sage-portrait-source.png";im=Image.open(p).convert("RGBA")
b=im.getchannel("A").point(lambda x:255 if x>64 else 0).getbbox();crop=[max(0,b[0]-2),max(0,b[1]-2),min(im.width,b[2]+2),min(im.height,b[3]+2)]
raw=im.crop(crop);scale=min(92/raw.width,106/raw.height);dw,dh=round(raw.width*scale),round(raw.height*scale)
dst=Image.new("RGBA",(96,112));offset=[(96-dw)//2,112-dh-3];dst.paste(raw.resize((dw,dh),Image.Resampling.NEAREST),tuple(offset));out=OUT/"female-sage-portrait.png";dst.save(out)
manifest={"schema_version":1,"generation":"OpenAI built-in ImageGen","processing":"original component crops, fixed per-sheet nearest scales, transparent placement only; exact source anchors; no drawn decorative pixels","status":"asset_coverage_candidate_unpublished_requires_runtime_and_independent_visual_qa","sources":{p.name:sha(p) for p in ART.glob("*.png")},"preset":{"id":"female_adult_sage","body_id":"female_adult_sage","hair_id":"black_half_up_long","outfit_id":"sage_ivory_robe","apparent_age":"adult","sex":"female","stats_effect":"none","compatible_only":True},"legacy_default":{"id":"male_adult_van_du","body_id":"male_adult_van_du","hair_id":"black_topknot","outfit_id":"white_robe","preserve_existing_assets":True},"assets":records,"portrait":{"file":str(out.relative_to(ROOT)),"sha256":sha(out),"source":p.name,"source_crop":crop,"scaled_size":[dw,dh],"offset":offset},"coverage":{"idle_walk":"four dirs, idle+3 walk","posture":"meditate/rest 4 dirs","strike_punch_kick_dodge":"4 dirs ×4 actual phases each","horse_flying_sword":"4 dirs ×4 composite ride frames each","neutral_fx_skills":"same identity base as existing renderer for currently neutral body casts; no new weapon-specific action bodies claimed"}}
(OUT/"appearance-manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
print("Actual generated female",sum(len(r["frames"]) for r in records),"body/composite cels + portrait; ready visual QA, no runtime activation.")
