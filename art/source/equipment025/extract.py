"""Reproducibly extract transparent 40×40 item icons from generated source artwork.

No icons are drawn programmatically: this script only crops the original image,
thresholds its alpha channel, resamples to the game's logical pixel scale, and
packs a QA atlas. Run: python art/source/equipment025/extract.py
Requires Pillow.
"""
from pathlib import Path
from PIL import Image
import hashlib
import json
root = Path(__file__).resolve().parents[3]
source_path=root/'art/source/equipment025/icons-original.png'
dest=root/'web/assets/ui'
dest.mkdir(parents=True, exist_ok=True)
mapping = [
    ["cloth_robe","cloth_trousers","linen_inner_top","linen_inner_bottom"],
    ["cloth_shoe_left","cloth_shoe_right","cloth_belt","copper_necklace"],
    ["copper_ring","wood_shield","belt_jade","belt_gourd"],
    ["belt_talisman","pet_rabbit",None,None],
]
# Preserve transparent backgrounds; clean alpha deliberately without painting.
source = Image.open(source_path).convert("RGBA")
w,h = source.size
atlas=Image.new("RGBA", (160,160), (0,0,0,0))
items={}
def sha(path): return hashlib.sha256(path.read_bytes()).hexdigest()
for r,row in enumerate(mapping):
    for c,item in enumerate(row):
        bounds=(round(c*w/4),round(r*h/4),round((c+1)*w/4),round((r+1)*h/4))
        tile=source.crop(bounds)
        # Alpha threshold rejects faint source antialiasing / isolated haze.
        mask=tile.getchannel("A").point(lambda a:255 if a>=128 else 0)
        bbox=mask.getbbox()
        if not item:
            assert bbox is None, f"Nonempty padding at {r},{c}"
            continue
        assert bbox, f"Empty source cell for {item}"
        tile.putalpha(mask)
        tile=tile.crop(bbox)
        # Max object dimension 34 logical pixels, centered in transparent 40 tile.
        scale=34/max(tile.size)
        size=tuple(max(1,round(n*scale)) for n in tile.size)
        tile=tile.resize(size, Image.Resampling.NEAREST)
        # Strip RGB associated with fully transparent pixels to avoid fringing.
        tile = Image.frombytes("RGBA",tile.size,bytes(v for rgba in zip(*[iter(tile.tobytes())]*4) for v in (rgba if rgba[3] else (0,0,0,0))))
        out=Image.new("RGBA",(40,40),(0,0,0,0))
        off=((40-size[0])//2,(40-size[1])//2)
        out.paste(tile,off)
        assert out.getchannel("A").getextrema()==(0,255)
        f=dest/f"item-{item}.png"
        out.save(f,optimize=True)
        atlas.paste(out,(c*40,r*40))
        items[item]={"icon_key":f"ui/item-{item}.png","atlas_cell":[c,r],"source_cell":list(bounds),
                     "source_bbox":list(bbox),"output_size":[40,40],"content_size":list(size),"sha256":sha(f)}
atlas_path=root/'art/source/equipment025/icons-40px-atlas.png'
atlas.save(atlas_path,optimize=True)
data={"schema":1,"art_origin":"OpenAI ImageGen original generated source; no hand-drawn or procedural art",
      "source":"art/source/equipment025/icons-original.png","source_dimensions":[w,h],"source_sha256":sha(source_path),
      "atlas":"art/source/equipment025/icons-40px-atlas.png","atlas_sha256":sha(atlas_path),"atlas_cell_size":[40,40],
      "extraction":"exact 4x4 grid; alpha threshold 128; content crop; nearest-neighbor scaling to max 34 px; centered 40x40 RGBA; transparent RGB zeroed",
      "items":items}
(root/'art/source/equipment025/manifest.json').write_text(json.dumps(data,indent=2,ensure_ascii=False)+"\n")
(root/'qa').mkdir(exist_ok=True)
atlas.resize((640,640),Image.Resampling.NEAREST).save(root/'qa/equipment025-icons-preview.png')
print(f"{len(items)} extracted icons, {sha(source_path)}")
