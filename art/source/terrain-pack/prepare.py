"""Extract and verify runtime PNGs from the original generated artwork."""
from pathlib import Path
import hashlib
import json
import math

from PIL import Image, ImageChops, ImageOps

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "assets"
SOURCE = ROOT / "source"
ASSETS.mkdir(exist_ok=True)
ART = []

def record(name, image, source, source_rect, *, pattern=False, anchor=None):
    out = ASSETS / f"{name}.png"
    image.save(out, optimize=True)
    with Image.open(out) as check:
        check.verify()
    assert image.size[0] and image.size[1]
    assert Image.open(out).tobytes() == image.tobytes(), f"{name}: PNG did not round-trip"
    item = {
        "id": name,
        "file": out.name,
        "width": image.width,
        "height": image.height,
        "mode": image.mode,
        "source": f"source/{source}",
        "source_rect_xyxy": list(source_rect),
        "sha256": hashlib.sha256(out.read_bytes()).hexdigest(),
        "rendering": "nearest-neighbor",
    }
    if pattern:
        assert image.mode == "RGB" and image.size == (64,64)
        assert ImageChops.difference(image.crop((0,0,1,64)), image.crop((63,0,64,64))).getbbox() is None
        assert ImageChops.difference(image.crop((0,0,64,1)), image.crop((0,63,64,64))).getbbox() is None
        item.update(type="repeating-ground", tileable_x=True, tileable_y=True, world_repeat_px=64)
    if anchor:
        alpha = image.getchannel("A")
        assert alpha.getextrema() == (0,255), f"{name}: no real alpha"
        assert all(alpha.getpixel(p) == 0 for p in ((0,0),(0,image.height-1),(image.width-1,0),(image.width-1,image.height-1)))
        assert alpha.getbbox() is not None
        opaque_pct = sum(1 for a in alpha.get_flattened_data() if a > 16)/(image.width*image.height)
        assert 0.14 < opaque_pct < 0.98, (name, opaque_pct)
        item.update(type="transparent-prop", anchor_xy=list(anchor), opaque_coverage=round(opaque_pct,3))
    ART.append(item)
    return image

def blend_edge(image, feather=4):
    # Mix only narrow opposing edges, keeping the generated inventory of terrain
    # pixels. This neutralizes boundaries from independently painted quadrants.
    pix = image.load()
    def normalize(p1,p2,amount):
        a,b=pix[p1],pix[p2]
        middle=tuple((x+y+1)//2 for x,y in zip(a,b))
        pix[p1]=tuple(round(x+(m-x)*amount) for x,m in zip(a,middle))
        pix[p2]=tuple(round(x+(m-x)*amount) for x,m in zip(b,middle))
    for x in range(feather):
        amount=(1-x/feather)**2
        for y in range(image.height):
            normalize((x,y),(image.width-1-x,y),amount)
    for y in range(feather):
        amount=(1-y/feather)**2
        for x in range(image.width):
            normalize((x,y),(x,image.height-1-y),amount)
    return image

def texture(name, raw, rect):
    image=raw.crop(rect).convert("RGB")
    # Match the old sprite pixel scale: keep crisp detail after a one-time
    # texture normalization. The engine repeats native pixels, never filters.
    image=ImageOps.fit(image,(64,64),method=Image.Resampling.BOX)
    return record(name,blend_edge(image),"terrain-texture-atlas.png",rect,pattern=True)

def sprite(name, raw, source_rect, dims):
    im=raw.crop(source_rect)
    assert im.mode == "RGBA", "The prop atlas must have genuine transparent alpha"
    # Discard low-opacity flecks outside the object before trimming.
    alpha=im.getchannel("A").point(lambda a: 0 if a < 28 else (255 if a >= 245 else a))
    box=alpha.getbbox()
    assert box is not None
    assert alpha.getextrema() == (0,255), f"{name}: source cell does not contain a transparent/saturated alpha pair"
    im.putalpha(alpha)
    im=im.crop(box)
    w,h=dims
    factor=min((w-2)/im.width,(h-2)/im.height)
    im=im.resize((max(1,round(im.width*factor)),max(1,round(im.height*factor))),Image.Resampling.NEAREST)
    out=Image.new("RGBA",dims)
    out.paste(im,((w-im.width)//2,h-im.height-1))
    final_rect=(source_rect[0]+box[0],source_rect[1]+box[1],source_rect[0]+box[2],source_rect[1]+box[3])
    return record(name,out,"terrain-prop-atlas.png",final_rect,anchor=(w//2,h-1))

def main():
    t=Image.open(SOURCE/"terrain-texture-atlas.png")
    p=Image.open(SOURCE/"terrain-prop-atlas.png")
    tw,th=t.size
    # Trim margins inside each swatch to reject quadrant seam contamination.
    margin=max(10,min(tw,th)//27)
    tex=[texture(name,t,(int(col*tw/2)+margin,int(row*th/2)+margin,int((col+1)*tw/2)-margin,int((row+1)*th/2)-margin))
         for name,col,row in [("grass",0,0),("dirt",1,0),("cobble",0,1),("water",1,1)]]
    pw,ph=p.size
    prop=[sprite(name,p,(int((i*pw)/3),ph//5 if i==0 else 0,int(((i+1)*pw)/3),ph),dims)
          for i,(name,dims) in enumerate([("rock",(48,36)),("riverbank",(40,64)),("waterfall",(72,96))])]
    manifest={
        "source_method":"OpenAI built-in ImageGen, direct original RGBA source for props; resolution and seams normalized for engine use",
        "atlases":[{"file":"source/terrain-texture-atlas.png","dimensions":list(t.size),"role":"four ground texture swatches"},
                   {"file":"source/terrain-prop-atlas.png","dimensions":list(p.size),"role":"three isolated transparent terrain props"}],
        "runtime_root":"assets/",
        "assets":ART
    }
    (ROOT/"manifest.json").write_text(json.dumps(manifest,indent=2)+"\n")
    # Visual check at 3× on actual PNGs after processing, not runtime art.
    inspect=Image.new("RGB",(512,288),(54,60,56))
    for i, im in enumerate(tex):
        for y in range(2):
            for x in range(2):
                inspect.paste(im,(i*128+x*64,y*64))
    for i, im in enumerate(prop):
        inspect.paste(im,(39+i*135,153),im)
    inspect.resize((1536,864),Image.Resampling.NEAREST).save(ROOT/"asset-qc.png")
    print(f"PASS {len(ART)} PNG round-trips; ground textures exact edge agreement; every terrain prop contains true alpha with transparent corners.")

if __name__=="__main__":
    main()
