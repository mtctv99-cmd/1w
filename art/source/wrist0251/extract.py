"""Extract the two ImageGen wrist-item icons from the final generated PNG.
Only alpha cleanup, cropping, nearest scaling, padding and atlas packing.
Run python art/source/wrist0251/extract.py (Pillow required).
"""
from pathlib import Path
from PIL import Image
import hashlib
import json

root = Path(__file__).resolve().parents[3]
src = root/'art/source/wrist0251'
dest = root/'web/assets/ui'
dest.mkdir(parents=True, exist_ok=True)
original=src/'icons-original.png'
draft=src/'icons-draft.png'
im=Image.open(original).convert("RGBA")
w,h=im.size
mapping=[["cloth_wrist_wrap","copper_bracelet"],[None,None]]
atlas=Image.new("RGBA",(80,40),(0,0,0,0))
items={}
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
for r,row in enumerate(mapping):
    for c,item in enumerate(row):
        bounds=(round(c*w/2),round(r*h/2),round((c+1)*w/2),round((r+1)*h/2))
        tile=im.crop(bounds)
        mask=tile.getchannel("A").point(lambda a:255 if a>=128 else 0)
        bbox=mask.getbbox()
        if not item:
            assert bbox is None, f"Unexpected pixels at padding {r},{c}"
            continue
        assert bbox
        tile.putalpha(mask)
        tile=tile.crop(bbox)
        scale=34/max(tile.size)
        size=tuple(max(1,round(n*scale)) for n in tile.size)
        tile=tile.resize(size,Image.Resampling.NEAREST)
        tile=Image.frombytes("RGBA",tile.size,bytes(v for rgba in zip(*[iter(tile.tobytes())]*4) for v in (rgba if rgba[3] else (0,0,0,0))))
        out=Image.new("RGBA",(40,40),(0,0,0,0))
        out.paste(tile,((40-size[0])//2,(40-size[1])//2))
        assert out.getchannel("A").getextrema()==(0,255)
        f=dest/f"item-{item}.png"
        out.save(f,optimize=True)
        atlas.paste(out,(c*40,0))
        items[item]={"icon_key":f"ui/item-{item}.png","atlas_cell":[c,0],"source_cell":list(bounds),"source_bbox":list(bbox),"output_size":[40,40],"content_size":list(size),"sha256":sha(f)}
atlas_file=src/'icons-40px-atlas.png'
atlas.save(atlas_file,optimize=True)
manifest={"schema":1,"art_origin":"Original OpenAI ImageGen; two-icon art generated then edited to improve wrist-wrap silhouette. No programmatic icon drawing.",
          "source":"art/source/wrist0251/icons-original.png","source_dimensions":[w,h],"source_sha256":sha(original),
          "draft":"art/source/wrist0251/icons-draft.png","draft_sha256":sha(draft),
          "style_references":["web/assets/ui/item-cloth_belt.png","web/assets/ui/item-copper_ring.png"],"revision":"Replaced rolled sash-like form with pale folded crisscross wrist wrap to distinguish it from the existing cloth belt; retained thick copper bangle with broad band.",
          "atlas":"art/source/wrist0251/icons-40px-atlas.png","atlas_sha256":sha(atlas_file),"atlas_cell_size":[40,40],
          "extraction":"exact 2x2 grid; reject empty lower cells; alpha threshold 128; crop bbox; nearest-neighbor scale to max34px; centered 40x40 RGBA; zero transparent RGB",
          "items":items}
(src/'manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+"\n")
(root/'qa').mkdir(exist_ok=True)
atlas.resize((320,160),Image.Resampling.NEAREST).save(root/'qa/wrist0251-icons-preview.png')
print("Extracted",len(items),"icon PNGs. Atlas SHA",sha(atlas_file))
