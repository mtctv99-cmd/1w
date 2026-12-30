"""Original ImageGen assets cropped/resampled at native runtime size only."""
from pathlib import Path
from PIL import Image
import json,hashlib
ROOT=Path(__file__).resolve().parents[3];ART=ROOT/"art/source/world-architecture-proportional";OUT=ROOT/"web/assets"
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
rows=[
 {"id":"building-waystation-proportional","source":"waystation-proportional-source.png","source_crop":[17,56,1358,1107],"native":[132,104],"footprints":[128,96],"floor":[112,80],"door_rect_native":[54,55,78,87],"pivot":[66,103],"entry_x_offset":0,"building_id":"tay_lo_tinh_quan","kind":"waystation-proportional","reference":"building-waystation.png of prior authentic architecture kit","orientation":"front south, 3/4 top-down"},
 {"id":"building-guest-house-west-proportional","source":"lodge-proportional-door-edited.png","source_crop":[6,7,1480,1052],"native":[180,128],"footprints":[176,128],"floor":[160,112],"door_rect_native":[79,84,109,116],"pivot":[90,127],"entry_x_offset":4,"building_id":"tay_lo_guest_house","kind":"guest-house-west-proportional","reference":"building-home_a.png style reference; initial actual lodge-proportional-source.png was edited by ImageGen to make dark interior opaque","orientation":"front south, 3/4 top-down"}
]
for e in rows:
 src=ART/e["source"];im=Image.open(src).convert("RGBA").crop(e["source_crop"]).resize(tuple(e["native"]),Image.Resampling.NEAREST)
 p=OUT/(e["id"]+".png");im.save(p);e["file"]=str(p.relative_to(ROOT)); e["sha256"]=sha(p);e["source_sha256"]=sha(src)
 d=im.crop(e["door_rect_native"]);a=d.getchannel("A")
 assert a.getextrema()[0]>=170
 assert max(max(p[:3]) for p in d.getdata())<120
 e["door_annotation"]="conservative opaque dark visual recess inspected and pixel threshold verified; F doorway teleport, not alpha gate"
 e["status"]="unpublished new West proportional candidate"
 print(e["id"],e["native"],"door",e["door_rect_native"],"sha",e["sha256"])
manifest={"schema_version":1,"generated_with":"OpenAI built-in ImageGen","scale":"16px tile, adult32px visible; actual fixture/floor and building ground footprint separate from roof","operation":"exact source crop and nearest-neighbor native resize; no new drawn pixel","sources":{p.name:sha(p) for p in ART.glob("*.png")},"entries":rows}
(OUT/"west-proportional-architecture-manifest.json").write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
