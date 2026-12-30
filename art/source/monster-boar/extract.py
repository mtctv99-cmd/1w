#!/usr/bin/env python3
"""Reproduce original ImageGen boar cels: uniform nearest-neighbor scale, clean alpha, stable ground point. No pixel drawing."""
from pathlib import Path
from PIL import Image
import hashlib,json
S=Path(__file__).resolve().parent;ROOT=S.parents[2];OUT=ROOT/'web/assets/monster-animations'
OUT.mkdir(exist_ok=True,parents=True)
W,H=48,40;PIVOT=(24,34);SCALE=2/15;DIR=['down','left','right','up'];SRCFILES=['boar-move.png','boar-combat.png'];OUTPUTS=['boar-move.png','boar-combat.png']
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def clean(a):
 # Low-alpha isolated generation fringe only: retain source pixel RGB and original coverage above threshold.
 alpha=a.getchannel('A').point(lambda x:x if x>=32 else 0);a.putalpha(alpha);return Image.alpha_composite(Image.new("RGBA",a.size),a)
rows=[]
for src_name,out_name in zip(SRCFILES,OUTPUTS):
 p=S/src_name;im=Image.open(p).convert('RGBA');sw,sh=im.size;atlas=Image.new('RGBA',(W*4,H*4));cels=[]
 for r in range(4):
  for c in range(4):
   rect=(round(c*sw/4),round(r*sh/4),round((c+1)*sw/4),round((r+1)*sh/4));cell=clean(im.crop(rect));box=cell.getbbox();assert box
   assert 5<box[0]<box[2]<cell.width-5 and 5<box[1]<box[3]<cell.height-5,(r,c,box)
   # Scale each whole source cell to the same ratio, then anchor horizontal source center and visible bottom hoof.
   low=cell.resize((round(cell.width*SCALE),round(cell.height*SCALE)),Image.Resampling.NEAREST);bb=low.getbbox();assert bb
   offset=(PIVOT[0]-round(low.width/2),PIVOT[1]-bb[3]);assert 0<=offset[0]+bb[0]<offset[0]+bb[2]<=W and 0<=offset[1]+bb[1]<offset[1]+bb[3]<=H
   atlas.paste(low,(c*W+offset[0],r*H+offset[1]));cels.append({'row':r,'col':c,'direction':DIR[r],'source_rect':rect,'source_alpha_bbox':box,'output_alpha_bbox':[offset[0]+bb[0],offset[1]+bb[1],offset[0]+bb[2],offset[1]+bb[3]],'source_scale':SCALE,'paste_offset':offset})
 out=OUT/out_name;atlas.save(out,optimize=True);rows.append({'file':str(out.relative_to(ROOT)),'width':atlas.width,'height':atlas.height,'sha256':sha(out),'source':str(p.relative_to(ROOT)),'source_sha256':sha(p),'cels':cels})
meta={'schema_version':1,'species_id':'boar','display_name':'Sơn Trư','runtime_kind':'boar','generated_by':'OpenAI ImageGen built-in, original alpha source with project identity reference','references':{'web/assets/mob-boar.png':sha(ROOT/'web/assets/mob-boar.png')},'frame_width':W,'frame_height':H,'anchor':PIVOT,'rows':DIR,'move_columns':['idle','stride_a','stride_b','stride_c'],'combat_columns':['release','follow_through','recovery','hurt'],'timing':{'walk_fps':8,'attack_duration_s':.35,'attack_frame_thresholds_s':[0,.12,.24],'hurt_duration_s':.22},'scale':SCALE,'collision':'visual only; same authoritative Mob position/depth anchor and collider, no timing/damage change','assets':rows}
(S/'manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n');(OUT/'manifest.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
print('Extracted',[(a['file'],a['sha256']) for a in rows])
