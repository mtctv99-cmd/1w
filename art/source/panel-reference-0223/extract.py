"""Reproduce original ImageGen panel crops; no procedural illustration."""
from pathlib import Path
from PIL import Image
import hashlib,json
root=Path(__file__).resolve().parents[3]
source=Path(__file__).with_name('reference-scenes-source.png')
dest=root/'web/assets/ui'
dest.mkdir(parents=True,exist_ok=True)
img=Image.open(source).convert('RGB')
assert img.size==(1448,1086)
# Exact grid boundaries visually audited; trim dark 2-4px separator.
cells={
 'panel-cultivation-hero.png':(2,2,722,360),
 'panel-profession-alchemy.png':(726,2,1446,360),
 'panel-profession-smithing.png':(2,364,722,722),
 'panel-profession-commerce.png':(726,364,1446,722),
 'panel-profession-herbalism.png':(2,726,722,1084),
 'panel-profession-mining.png':(726,726,1446,1084),
}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
out=[]
for name,box in cells.items():
 crop=img.crop(box).resize((360,180),Image.Resampling.NEAREST)
 p=dest/name;crop.save(p,compress_level=9)
 out.append({'file':name,'crop_px':box,'size':[360,180],'sha256':sha(p)})
m={'method':'original built-in ImageGen contact sheet; separator cropping and nearest-neighbor resampling only','source':'art/source/panel-reference-0223/reference-scenes-source.png','source_sha256':sha(source),'source_size':[1448,1086],'reference_sha256':'474681f6 (prefix; user supplied reference retained privately)','decorative_only':True,'artwork':out}
(dest/'panel-reference-0223-manifest.json').write_text(json.dumps(m,indent=2)+'\n')
