#!/usr/bin/env python3
"""Compose deterministic raster tiles from existing generated biome art and exact game geography."""
import argparse, hashlib, json, math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
from collections import deque
import numpy as np

TILE, GUTTER = 512, 2
CELLS = dict(water=0,bac_han=1,tay_hoang=2,trung_chau=3,dong_vuc=4,nam_moc=5,dong_hai=4)
FILL = {"water":"#264c54","reserved":"#738d69"}
PERIOD = 1376  # globally anchored decorative source texture phase
SECOND_PERIOD = 2112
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

# Six original generated panels are used as texture sources only. Biome
# weights are derived from the master grid, never region polygon boundaries.
BIOME_STYLE = {
    "coastal":(3,"#a8ad87"),"snow":(1,"#c4cfca"),"alpine":(1,"#a1aaa3"),
    "dry_steppe":(2,"#b3a384"),"desert":(2,"#bcaa83"),
    "riparian":(3,"#8ba48c"),"wet_forest":(5,"#718e79"),
    "forest":(4,"#82947a"),"cold_steppe":(3,"#a0b0a5"),"meadow":(3,"#a3b48c")
}
def texture_layer(size,bounds,pattern,background,alpha):
    """Globally anchored dual-phase samples; no procedural decorative art."""
    w,h=size;x0,y0,x1,y1=bounds
    ph,pw=pattern.shape[:2]
    x=x0+(np.arange(w)+.5)*(x1-x0)/w;y=y0+(np.arange(h)+.5)*(y1-y0)/h
    def rgba(period,phase_x,phase_y):
        xx=np.floor(np.mod(x+phase_x,period)*pw/period).astype(int)
        yy=np.floor(np.mod(y+phase_y,period)*ph/period).astype(int)
        return Image.fromarray(pattern[yy[:,None],xx],"RGB")
    a=rgba(PERIOD,0,0);b=rgba(SECOND_PERIOD,449,731)
    # Mix two real texture phases to reduce repeating motif alignment.
    merged=Image.blend(a,b,.38)
    return Image.blend(Image.new("RGB",size,background),merged,alpha)
def nearest_land(master):
    nx,ny=master["width"],master["height"];src=np.array(master["biomes"],dtype=np.uint8).reshape(ny,nx)
    result=src.copy();q=deque((x,y) for y in range(ny) for x in range(nx) if result[y,x])
    while q:
        x,y=q.popleft()
        for xx,yy in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=xx<nx and 0<=yy<ny and result[yy,xx]==0:
                result[yy,xx]=result[y,x];q.append((xx,yy))
    return result
def compose(world,art,size,master):
    bounds=world["coordinate_system"]["bounds"]
    land=polygon_mask(size,bounds,[world["continent"]["coastline"],*[i["polygon"] for i in world["islands"]]])
    # Sea color smoothly fades to the exact outer canvas background at map edge.
    w,h=size;water=texture_layer(size,bounds,load_texture(art,0),FILL["water"],.18)
    x=np.minimum(np.arange(w)+.5,w-np.arange(w)-.5)/w*12000
    y=np.minimum(np.arange(h)+.5,h-np.arange(h)-.5)/h*8000
    fade=np.minimum(np.minimum(x[None,:],y[:,None])/600,1)
    surface=Image.composite(water,Image.new("RGB",size,FILL["water"]),Image.fromarray(np.rint(fade*255).astype(np.uint8),"L"))
    # Interpolate *presentation weights* only. The categorical master raster,
    # water mask, exact geographic vectors and sample labels stay unchanged.
    source=nearest_land(master)
    # Compose in bands to limit peak memory. Normalize sequential alpha weights
    # on the data grid; enlarged masks approximate a smooth weighted mixture.
    accumulated=np.zeros(source.shape,dtype=np.float32)
    terrain=Image.new("RGB",size,FILL["reserved"])
    # Calculate weight maps at the data grid first, smoothing a single cell
    # across transitions (art-only). Bilinear enlargement avoids hard squares.
    weights=[]
    for idx,name in enumerate(master["biome_legend"]):
        if idx==0:continue
        small=Image.fromarray((source==idx).astype(np.uint8)*255,"L").filter(ImageFilter.GaussianBlur(radius=.75))
        weights.append((name,np.asarray(small,dtype=np.float32)/255))
    for name,weight in weights:
        accumulated+=weight
        fraction=np.divide(weight,accumulated,out=np.zeros_like(weight),where=accumulated>0)
        mask=Image.fromarray(np.rint(fraction*255).astype(np.uint8),"L").resize(size,Image.Resampling.BILINEAR)
        style,color=BIOME_STYLE[name]
        motif=texture_layer(size,bounds,load_texture(art,style),color,.38)
        terrain=Image.composite(motif,terrain,mask)
    # Gentle relative relief shading from the actual master samples. Unknown
    # sea cells extended only for edge color continuity, then clipped to land.
    hs=np.array(master["heights"],dtype=np.float32).reshape(source.shape)
    valid=hs>=0
    # Unknown samples use nearest valid relief via same bounded propagation.
    known=valid.copy();q=deque((x,y) for y in range(known.shape[0]) for x in range(known.shape[1]) if known[y,x])
    while q:
        x,y=q.popleft()
        for xx,yy in ((x-1,y),(x+1,y),(x,y-1),(x,y+1)):
            if 0<=xx<known.shape[1] and 0<=yy<known.shape[0] and not known[yy,xx]:
                hs[yy,xx]=hs[y,x];known[yy,xx]=True;q.append((xx,yy))
    dy,dx=np.gradient(hs)
    relief=np.clip(128-(dx+dy)*.60,95,160)
    shade=Image.fromarray(relief.astype(np.uint8),"L").resize(size,Image.Resampling.BILINEAR)
    # Data-derived highlight and shadow, no fabricated topographic detail.
    light=np.asarray(shade,dtype=np.int16)-128
    pixels=np.asarray(terrain,dtype=np.int16)
    terrain=Image.fromarray(np.clip(pixels+light[...,None],0,255).astype(np.uint8),"RGB")
    surface.paste(terrain,(0,0),land)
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
    p.add_argument("--master",required=True,type=Path);p.add_argument("--out",required=True,type=Path)
    p.add_argument("--max-level",type=int,choices=range(len(LEVELS)),default=2)
    p.add_argument("--palette",type=int,choices=[0,128,256],default=256,help="Shared palette deduced from actual generated source composite; 0 preserves RGB")
    a=p.parse_args();world=json.loads(a.world.read_text());art=Image.open(a.art);master=json.loads(a.master.read_text())
    assert master["source_sha256"]["world/world-layout.json"]==digest(a.world) and master["bounds"]==world["coordinate_system"]["bounds"]
    assert art.width%3==0 and art.height%2==0,"Expected the known 3x2 generated texture source atlas"
    bounds=world["coordinate_system"]["bounds"];assert bounds[2]>bounds[0] and bounds[3]>bounds[1]
    assert world["coordinate_system"]["origin"]=="northwest" and world["coordinate_system"]["x_east"] and world["coordinate_system"]["y_south"]
    a.out.mkdir(parents=True,exist_ok=True)
    manifest={"schema_version":1,"world_id":world["id"],"map_version":world["map_version"],"world_sha256":digest(a.world),"generated_source_sha256":digest(a.art),"master_sha256":digest(a.master),"presentation_revision":"master-biome-wash-v1","bounds":bounds,"origin":"northwest","x_east":True,"y_south":True,"tile_size":TILE,"gutter":GUTTER,"texture_period_world_units":PERIOD,"source_px":list(art.size),"levels":[],"visual_scope":"Genuine generated texture with soft master biome weights and relative relief shading. Geography, labels, settlements and navigation remain canonical overlays; no new geographic detail."}
    qa=a.out/"qa";qa.mkdir(exist_ok=True)
    palette=None
    manifest["palette_colors"]=a.palette
    for i,size in enumerate(LEVELS[:a.max_level+1]):
        surface,land=compose(world,art,size,master)
        # Save independent mask for QA only, never served or used for gameplay.
        land.save(qa/f"landmask-{i}.png")
        if a.palette and palette is None: palette=surface.quantize(colors=a.palette,dither=Image.Dither.NONE)
        ts=padded_tiles(surface,a.out,i,palette)
        manifest["levels"].append({"level":i,"width":size[0],"height":size[1],"columns":math.ceil(size[0]/TILE),"rows":math.ceil(size[1]/TILE),"units_per_px":[(bounds[2]-bounds[0])/size[0],(bounds[3]-bounds[1])/size[1]],"tiles":ts})
        print(f"L{i}: {size}, {len(ts)} tiles, {sum(t['bytes'] for t in ts)/2**20:.2f} MiB",flush=True)
    (a.out/"manifest.json").write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+"\n")
if __name__=="__main__": main()
