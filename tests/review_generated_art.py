#!/usr/bin/env python3
"""Independent review of actual architecture/boar runtime bitmaps and source provenance.
Does not alter sources or create art. JSON output is pixel/hash evidence only,
not approval of placement, actor state, screenshot, device, or release.
"""
import argparse,hashlib,json,sys,collections
from pathlib import Path
from PIL import Image
P=argparse.ArgumentParser();P.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1]);P.add_argument("--kind",choices=("architecture","boar"),required=True);A=P.parse_args();R=A.root.resolve();errors=[];records=[];details={}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def check(ok,msg):
 if not ok:errors.append(msg)
def file(rel):
 p=(R/rel).resolve();assert p.is_relative_to(R) and p.is_file(),rel;return p
def verify_hash(rel,digest):
 p=file(rel);check(sha(p)==digest,"hash "+rel);return p
def record(rp,sp,a,b):
 records.append(dict(runtime_path=rp,runtime_sha256=a,source_path=sp,source_sha256=b,review_scope="source_hash_pixel_provenance_only",placement_visual_status="pending_actual_browser_review"))
def architecture():
 m=json.loads(file("web/assets/world-architecture-manifest.json").read_text());base="art/source/world-architecture/"
 for n,h in m["sources"].items():verify_hash(base+n,h)
 unique=set()
 for e in m["entries"]:
  key=e["id"];check(key not in unique,"duplicate art "+key);unique.add(key)
  sp=base+e["source"];rp=e["file"]
  src=verify_hash(sp,e["source_sha256"]);out=verify_hash(rp,e["sha256"]);check(e["source_sha256"]==m["sources"][e["source"]],"source record hash "+key)
  with Image.open(src) as s,Image.open(out) as im:
   check(im.mode=="RGBA" and list(im.size)==e["size"],"dimensions "+key)
   x0,y0,x1,y1=e["crop"];check(0<=x0<x1<=s.width and 0<=y0<y1<=s.height,"source crop outside "+key)
   expected=s.convert("RGBA").crop(e["crop"]).resize(im.size,Image.Resampling.NEAREST)
   check(im.tobytes()==expected.tobytes(),"non-source pixels "+key)
   check(e["pivot"]==[im.width//2,im.height-1],"pivot "+key)
   alpha=im.getchannel("A");check(alpha.getextrema()[0]==0 and alpha.getextrema()[1]>=230,"alpha "+key)
   if key=="prop-checkpoint-gate":
    l,r=e["conservative_open_local"];rows=sorted(map(int,e["ground_open_rows"]))
    for y in rows:
     check(all(alpha.getpixel((x,y))<=24 for x in range(l,r)),f"gate blocked pixels row {y}")
     check(alpha.getpixel((l-5,y))>160 and alpha.getpixel((r+4,y))>160,f"gate post transparency row {y}")
    details["checkpoint_gate"]={"open_width_px":r-l,"checked_rows":len(rows),"orientation":e["orientation"],"actual_collider_and_placement":"pending scene/browser"}
  record(rp,sp,e["sha256"],e["source_sha256"])
 details["declared_orientation"]={e["id"]:e["orientation"] for e in m["entries"]}
 low_manifest=R/"web/assets/low-checkpoint-gate-manifest.json"
 if low_manifest.is_file():
  e=json.loads(low_manifest.read_text());sp,rp=e["source"],e["file"]
  src=verify_hash(sp,e["source_sha256"]);out=verify_hash(rp,e["sha256"])
  verify_hash("web/assets/prop-checkpoint-gate.png",e["reference_sha256"])
  with Image.open(src) as source,Image.open(out) as im:
   check(im.mode=="RGBA" and im.size==(120,60)==tuple(e["size"]),"low gate dimension")
   expected=source.convert("RGBA").crop(e["crop"]).resize(im.size,Image.Resampling.NEAREST)
   check(im.tobytes()==expected.tobytes(),"low gate pixel provenance")
   check(e["pivot"]==[60,59] and e["orientation"]=="east-west span, south-front","low gate pivot/orientation")
   alpha=im.getchannel("A");l,r=e["conservative_open_local"];rows=list(map(int,e["ground_open_rows"]))
   check(alpha.getextrema()==(0,255) and r-l>=46 and len(rows)>=21,"low gate alpha/aperture")
   for y in rows:
    check(all(alpha.getpixel((x,y))<=24 for x in range(l,r)),f"low gate passage row {y}")
    check(alpha.getpixel((l-5,y))>160 and alpha.getpixel((r+4,y))>160,f"low gate post row {y}")
   details["low_checkpoint_gate"]={"open_width_px":r-l,"checked_rows":len(rows),"orientation":e["orientation"],"size":e["size"],"pivot":e["pivot"],"actual_collider_and_placement":"pending integrated scene/browser"}
  record(rp,sp,e["sha256"],e["source_sha256"])
 proportional=R/"web/assets/west-proportional-architecture-manifest.json"
 if proportional.is_file():
  m=json.loads(proportional.read_text());base="art/source/world-architecture-proportional/"
  for f,d in m["sources"].items():verify_hash(base+f,d)
  for e in m["entries"]:
   sp=base+e["source"];rp=e["file"];src=verify_hash(sp,e["source_sha256"]);out=verify_hash(rp,e["sha256"])
   check(e["source_sha256"]==m["sources"][e["source"]],"proportional source hash "+rp)
   with Image.open(src) as source,Image.open(out) as im:
    expected=source.convert("RGBA").crop(e["source_crop"]).resize(tuple(e["native"]),Image.Resampling.NEAREST)
    check(im.mode=="RGBA" and im.size==tuple(e["native"]) and im.tobytes()==expected.tobytes(),"proportional exact source pixels "+rp)
    check(e["pivot"]==[im.width//2,im.height-1],"proportional foot pivot "+rp)
    details[e["id"]]={"native":list(im.size),"door_rect_declared":e["door_rect_native"],"footprint":e["footprints"],"placement_visual_status":"pending actual browser, independent door measurement separate"}
   record(rp,sp,e["sha256"],e["source_sha256"])
 return
def boar():
 src_manifest="art/source/monster-boar/manifest.json";m=json.loads(file(src_manifest).read_text());runtime_manifest="web/assets/monster-animations/manifest.json"
 check(file(src_manifest).read_bytes()==file(runtime_manifest).read_bytes(),"runtime/source metadata drift")
 for p,h in m["references"].items():verify_hash(p,h)
 check(m["rows"]==["down","left","right","up"] and m["frame_width"]==48 and m["frame_height"]==40 and m["anchor"]==[24,34],"unexpected boar row/cell/pivot contract")
 check(m["move_columns"]==["idle","stride_a","stride_b","stride_c"],"walk column contract")
 check(m["combat_columns"]==["release","follow_through","recovery","hurt"],"combat column contract")
 check(m["timing"]["attack_duration_s"]==.35 and m["timing"]["hurt_duration_s"]==.22,"visual post-event lifetime")
 for a in m["assets"]:
  rp,sp=a["file"],a["source"];rt=verify_hash(rp,a["sha256"]);src=verify_hash(sp,a["source_sha256"])
  width,height=m["frame_width"],m["frame_height"]
  distinct=[];boxes=[]
  with Image.open(src) as source,Image.open(rt) as atlas:
   check(source.mode=="RGBA" and atlas.mode=="RGBA","alpha mode "+rp)
   check(atlas.size==(4*width,4*height)==(a["width"],a["height"]),"atlas dimensions "+rp)
   check(len(a["cels"])==16,"cel metadata count "+rp)
   cells=set()
   for c in a["cels"]:
    row,col=c["row"],c["col"];cells.add((row,col));check(c["direction"]==m["rows"][row],"row mismatch "+rp)
    rect=(round(col*source.width/4),round(row*source.height/4),round((col+1)*source.width/4),round((row+1)*source.height/4))
    check(tuple(c["source_rect"])==rect,"unexpected source cel "+rp)
    raw=source.crop(rect).convert("RGBA");alpha=raw.getchannel("A").point(lambda a:a if a>=32 else 0);raw.putalpha(alpha);box=alpha.getbbox()
    check(box is not None and list(box)==c["source_alpha_bbox"],"source alpha bbox "+rp)
    check(box is not None and box[0]>5 and box[1]>5 and box[2]<raw.width-5 and box[3]<raw.height-5,"source cell bleed "+rp)
    check(c["source_scale"]==m["scale"],"per-frame scale drift "+rp)
    scaled=raw.resize((round(raw.width*m["scale"]),round(raw.height*m["scale"])),Image.Resampling.NEAREST)
    bb=scaled.getchannel("A").getbbox();offset=(m["anchor"][0]-round(scaled.width/2),m["anchor"][1]-bb[3])
    check(list(offset)==c["paste_offset"],"foot offset drift "+rp)
    expected=Image.new("RGBA",(width,height));expected.paste(scaled,offset)
    actual=atlas.crop((col*width,row*height,(col+1)*width,(row+1)*height));b=actual.getchannel("A").getbbox()
    check(b is not None and list(b)==c["output_alpha_bbox"] and b[3]==m["anchor"][1],"foot anchor "+rp)
    check(actual.getchannel("A").tobytes()==expected.getchannel("A").tobytes(),"alpha bleed or changed sprite "+rp)
    check(all(px==py for px,py in zip(actual.getdata(),expected.getdata()) if px[3] or py[3]),"visible pixel provenance "+rp)
    boxes.append(b);distinct.append(hashlib.sha256(bytes(actual.getchannel("A").tobytes())+b''.join(bytes(p[:3]) for p in actual.getdata() if p[3])).hexdigest())
   check(cells=={(r,c) for r in range(4) for c in range(4)},"missing cel positions "+rp)
   details[rp]={"distinct_visible_cels":len(set(distinct)),"foot_anchor_bottom":sorted(set(b[3] for b in boxes if b)),"source_dimensions":source.size,"runtime_dimensions":atlas.size}
   check(len(set(distinct))==16,"duplicate visible cels "+rp)
  record(rp,sp,a["sha256"],a["source_sha256"])
try:
 if A.kind=="architecture":architecture()
 else:boar()
except Exception as e:errors.append(str(e))
print(json.dumps({"result":"REJECT" if errors else "PIXEL_PROVENANCE_PASS_VISUAL_PENDING","assets":records,"details":details,"errors":errors},indent=2))
sys.exit(bool(errors))
