"""Extract genuine generated blink cels, preserving source pixels.
Clean only alpha below 64 (generator's transparent background noise),
crop identical 480x480 envelopes around actual ripple pivots and
nearest-resize to 64x64. No procedural drawing or painted pixels."""
from pathlib import Path
from PIL import Image
import hashlib,json
root=Path(__file__).resolve().parents[3]
source=Path(__file__).with_name('source-sheet.png')
out=root/'web/assets/fx-blink-ripple.png'
im=Image.open(source).convert('RGBA')
assert im.size==(1254,1254)
crops=[(73,137,553,617),(690,135,1170,615),(82,719,562,1199),(681,719,1161,1199)]
frames=Image.new('RGBA',(256,64))
records=[]
for i,box in enumerate(crops):
 c=im.crop(box)
 c.putalpha(c.getchannel('A').point(lambda a: a if a>=64 else 0))
 cel=c.resize((64,64),Image.Resampling.NEAREST)
 bbox=cel.getchannel('A').getbbox()
 assert bbox and bbox[0]>0 and bbox[1]>0 and bbox[2]<64 and bbox[3]<64
 frames.paste(cel,(i*64,0))
 records.append({'frame':i,'crop':box,'alpha_bbox':bbox})
assert len({frames.crop((i*64,0,(i+1)*64,64)).tobytes() for i in range(4)})==4
frames.save(out)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m={'id':'fx-blink-ripple','source':str(source.relative_to(root)),'source_sha256':sha(source),'file':str(out.relative_to(root)),'sha256':sha(out),'generated_with':'OpenAI built-in ImageGen original transparent pixel sprite sheet','processing':'crop 480px square, alpha below64 only removed, nearest resize64px with identical scale, concatenate 4 cels, no painted pixels','size':[256,64],'cell':[64,64],'pivot':[32,32],'frames':records}
(root/'web/assets/blink-ripple-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
print('PASS actual original 4 transparent distinct ripple cels',sha(source),sha(out),[r['alpha_bbox'] for r in records])
