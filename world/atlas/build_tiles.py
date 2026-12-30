#!/usr/bin/env python3
"""Compose deterministic raster tiles from existing generated biome art and exact game geography."""
import argparse, hashlib, json, math
from pathlib import Path
from PIL import Image, ImageDraw
import numpy as np

TILE, GUTTER = 512, 2
CELLS = dict(water=0,bac_han=1,tay_hoang=2,trung_chau=3,dong_vuc=4,nam_moc=5,dong_hai=4)
FILL = {"water":"#264c54","reserved":"#738d69"}
PERIOD = 896  # world units: same as original atlas 128px * 7
LEVELS = [(1536,1024),(3072,2048),(6144,4096)]
def digest(path): return hashlib.sha256(path.read_bytes()).hexdigest()

def load_texture(art, cell):
    w,h=art.size
    cw,ch=w//3,h//2
    margin=round(min(cw,ch)*.035)
    x,y=(cell%3)*cw,(cell//3)*ch
    return np.asarray(art.crop((x+margin,y+margin,x+cw-margin,y+ch-margin)).convert("RGB"))

def polygon_mask(size, bounds, polygons):
    w,h=size
    minx,miny,maxx,maxy=bounds
    mask=Image.new("L",size)
    d=ImageDraw.Draw(mask)
    def map_point(p): return ((p[0]-minx)*w/(maxx-minx),(p[1]-miny)*h/(maxy-miny))
    for poly in polygons:
        d.polygon([map_point(p) for p in poly],fill=255)
    return mask

def texture_layer(size,bounds,pattern,background,alpha):
    # Globally anchored UVs: tile boundaries, viewport, and LOD do not reset texture phase.
    w,h=size
    x0,y0,x1,y1=bounds
    ph,pw=pattern.shape[:2]
    xx=np.floor(np.mod(x0+(np.arange(w)+.5)*(x1-x0)/w,PERIOD)*pw/PERIOD).astype(int)
    yy=np.floor(np.mod(y0+(np.arange(h)+.5)*(y1-y0)/h,PERIOD)*ph/PERIOD).astype(int)
    rgb=Image.fromarray(pattern[yy[:,None],xx],"RGB")
    return Image.blend(Image.new("RGB",size,background),rgb,alpha)

def compose(world,art,size):
    bounds=world["coordinate_system"]["bounds"]
    mainland=polygon_mask(size,bounds,[world["continent"]["coastline"]])
    land=polygon_mask(size,bounds,[world["continent"]["coastline"],*[i["polygon"] for i in world["islands"]]])
    surface=texture_layer(size,bounds,load_texture(art,CELLS["water"]),FILL["water"],.55)
    surface.paste(FILL["reserved"],(0,0,*size),land)
    # Maintain existing geographical region assignment; this is not a political-boundary layer.
    for r in world["regions"]:
        rid=r["id"]
        polys=[r["polygon"]] if rid!="dong_hai" else []
        region_mask=polygon_mask(size,bounds,polys)
        region_mask=Image.fromarray(np.minimum(np.asarray(region_mask),np.asarray(mainland)))
        island_mask=polygon_mask(size,bounds,[i["polygon"] for i in world["islands"] if i["region_id"]==rid])
        mask=Image.fromarray(np.maximum(np.asarray(region_mask),np.asarray(island_mask)))
        if not mask.getbbox():continue
        # Background is the existing region color; generated art supplies texture only.
        layer=texture_layer(size,bounds,load_texture(art,CELLS.get(rid,3)),r["color"],.68)
        surface.paste(layer,(0,0),mask)
    fallback_islands=[i["polygon"] for i in world["islands"] if i["region_id"] not in {r["id"] for r in world["regions"]}]
    if fallback_islands:
        fallback=polygon_mask(size,bounds,fallback_islands)
        layer=texture_layer(size,bounds,load_texture(art,3),FILL["reserved"],.68)
        surface.paste(layer,(0,0),fallback)
    return surface,land

def padded_tiles(surface,dest,level,palette=None):
    # Pad world's outer boundary by edge-repeat; identical internal overlap on both sides.
    a=np.pad(np.asarray(surface),((GUTTER,GUTTER),(GUTTER,GUTTER),(0,0)),mode="edge")
    padded=Image.fromarray(a,"RGB")
    w,h=surface.size
    out=[]
    for y in range(math.ceil(h/TILE)):
        for x in range(math.ceil(w/TILE)):
            tw=min(TILE,w-x*TILE);th=min(TILE,h-y*TILE)
            box=(x*TILE,y*TILE,x*TILE+tw+2*GUTTER,y*TILE+th+2*GUTTER)
            name=f"tiles/{level}/{x}/{y}.png";p=dest/name
            p.parent.mkdir(parents=True,exist_ok=True)
            tile=padded.crop(box)
            if palette is not None: tile=tile.quantize(palette=palette,dither=Image.Dither.NONE)
            tile.save(p,compress_level=6 if palette is not None else 3)
            out.append({"x":x,"y":y,"width":tw,"height":th,"path":name,"sha256":digest(p),"bytes":p.stat().st_size})
    return out

def main():
    p=argparse.ArgumentParser()
    p.add_argument("--world",required=True,type=Path)
    p.add_argument("--art",required=True,type=Path)
    p.add_argument("--out",required=True,type=Path)
    p.add_argument("--max-level",type=int,choices=range(len(LEVELS)),default=2)
    p.add_argument("--palette",type=int,choices=[0,128,256],default=128,help="Shared palette deduced from actual generated source composite; 0 preserves RGB")
    a=p.parse_args();world=json.loads(a.world.read_text());art=Image.open(a.art)
    assert art.width%3==0 and art.height%2==0,"Expected the known 3x2 generated texture source atlas"
    bounds=world["coordinate_system"]["bounds"];assert bounds[2]>bounds[0] and bounds[3]>bounds[1]
    assert world["coordinate_system"]["origin"]=="northwest" and world["coordinate_system"]["x_east"] and world["coordinate_system"]["y_south"]
    a.out.mkdir(parents=True,exist_ok=True)
    manifest={"schema_version":1,"world_id":world["id"],"map_version":world["map_version"],"world_sha256":digest(a.world),"generated_source_sha256":digest(a.art),"bounds":bounds,"origin":"northwest","x_east":True,"y_south":True,"tile_size":TILE,"gutter":GUTTER,"texture_period_world_units":PERIOD,"source_px":list(art.size),"levels":[],"visual_scope":"Terrain texture only. Geography, labels, settlements and navigation remain canonical overlays; no new geographic detail."}
    qa=a.out/"qa";qa.mkdir(exist_ok=True)
    palette=None
    manifest["palette_colors"]=a.palette
    for i,size in enumerate(LEVELS[:a.max_level+1]):
        surface,land=compose(world,art,size)
        # Save independent mask for QA only, never served or used for gameplay.
        land.save(qa/f"landmask-{i}.png")
        if a.palette and palette is None: palette=surface.quantize(colors=a.palette,dither=Image.Dither.NONE)
        ts=padded_tiles(surface,a.out,i,palette)
        manifest["levels"].append({"level":i,"width":size[0],"height":size[1],"columns":math.ceil(size[0]/TILE),"rows":math.ceil(size[1]/TILE),"units_per_px":[(bounds[2]-bounds[0])/size[0],(bounds[3]-bounds[1])/size[1]],"tiles":ts})
        print(f"L{i}: {size}, {len(ts)} tiles, {sum(t['bytes'] for t in ts)/2**20:.2f} MiB",flush=True)
    (a.out/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
if __name__=="__main__": main()
