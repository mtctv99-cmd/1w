"""Spatially partition actual authored zone JSON. Never changes source geography."""
import argparse
import hashlib
import json
import math
import struct
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "web" / "chunks"
TILES = 32
HALO = 192  # current max attack + mob tolerance 173px; includes collision overlaps
CATEGORIES = ("buildings", "paths", "trees", "props", "pois", "mobs", "roads", "lots", "districts", "river_source", "field_habitats", "ground_patches")
PARTITION_REVISION = 3


def encoded(v):
    return (json.dumps(v, ensure_ascii=False, sort_keys=True, separators=(",",":"))+"\n").encode()


def digest(v):
    return hashlib.sha256(v).hexdigest()


def read(p):
    return json.loads(p.read_text(encoding="utf8"))


def overlaps(a,b):
    # closed intersection: boundary-touching geometry conservatively remains included
    return a[0]<=b[2] and a[2]>=b[0] and a[1]<=b[3] and a[3]>=b[1]


def entries(world, category):
    design=world.get("design") or {}
    if category=="field_habitats": return (world.get("landscape") or {}).get("habitats",[])
    if category=="roads": return design.get("road_graph",[])
    if category in ("lots","districts","ground_patches"): return design.get(category,[])
    if category=="river_source":
        source=(design.get("terrain") or {}).get("river_source")
        return [source] if source else []
    return world.get(category,[])


def art_size(props):
    """Read actual PNG dimension headers used by the current feet-anchored renderer."""
    result={}
    for prop in props:
        kind=prop["kind"]
        if kind in result: continue
        candidates=[ROOT/"web/assets/interiors"/f"{kind}.png",ROOT/"web/assets/village"/f"{kind}.png",ROOT/"web/assets"/f"prop-{kind}.png"]
        p=next((p for p in candidates if p.is_file()),None)
        if not p:
            if prop.get("art_width"): raise ValueError(f"missing authored sized prop asset {kind}")
            continue
        with p.open("rb") as f: header=f.read(24)
        if len(header)!=24 or header[:8]!=b"\x89PNG\r\n\x1a\n" or header[12:16]!=b"IHDR":
            raise ValueError(f"invalid PNG header {p}")
        w,h=struct.unpack(">II",header[16:24])
        if w<=0 or h<=0: raise ValueError(f"invalid PNG dimensions {p}")
        result[kind]=[w,h]
    return result


def building_art_size(buildings):
    """Optional new facade keys preserve semantic building kind and old revisions.
    Read actual native PNG dimensions for the renderer's w+4 feet anchor."""
    result={}
    for b in buildings:
        key=b.get("art_key")
        if not key or key in result:continue
        if not isinstance(key,str) or not all(c.isalnum() or c in "_-" for c in key):raise ValueError("unsafe building art_key")
        p=ROOT/"web/assets"/f"building-{key}.png"
        if not p.is_file():raise ValueError(f"missing generated building facade {key}")
        with p.open("rb") as f:header=f.read(24)
        if len(header)!=24 or header[:8]!=b"\x89PNG\r\n\x1a\n" or header[12:16]!=b"IHDR":raise ValueError(f"invalid building art {p}")
        w,h=struct.unpack(">II",header[16:24])
        if w<=0 or h<=0:raise ValueError(f"invalid building art dimensions {p}")
        result[key]=[w,h]
    return result


def entity_bounds(category, value, art_dimensions=None, building_dimensions=None):
    if category in ("buildings","paths"):
        x,y,w,h=(value[k] for k in ("x","y","w","h"))
        margin = 7 if category=="buildings" else 0
        l,t,r,b=x-margin,y-margin,x+w+margin,y+h+margin
        # Ground collider and authored draw envelope are distinct. Renderer
        # draws art_key facade at width w+4 with bottom y+h+2; include overhang.
        size=(building_dimensions or {}).get(value.get("art_key"))
        if category=="buildings" and size:
            dw=w+4;dh=math.floor(size[1]*dw/size[0]+.5)
            l=min(l,x-4);r=max(r,x+dw);t=min(t,y+h-dh);b=max(b,y+h+4)
        return [l,t,r,b],[x+w/2,y+h/2]
    if category in ("lots","districts","river_source","field_habitats","ground_patches"):
        x,y,w,h=value["bounds"]
        if w<=0 or h<=0: raise ValueError(f"invalid {category} bounds")
        return [x,y,x+w,y+h],[x+w/2,y+h/2]
    if category=="roads":
        pts=value["points"]; width=value["width"]
        if len(pts)<2 or width<=0: raise ValueError("invalid road")
        xs,ys=zip(*pts);half=width/2
        return [min(xs)-half,min(ys)-half,max(xs)+half,max(ys)+half],list(pts[0])
    if category=="trees":
        x,y=value
        # actual trunk centered at y+9, conservative sprite and collision envelope
        return [x-48,y-80,x+48,y+32],[x,y+9]
    x,y=value["x"],value["y"]
    margin = max(48,value.get("radius",0)+3)
    left,top,right,bottom=x-margin,y-margin,x+margin,y+margin
    if category=="props":
        block=value.get("block_size")
        if block is not None:
            if len(block)!=2 or min(block)<=0: raise ValueError(f"invalid AABB {value.get('id')}")
            half_w,half_h=block[0]/2+5,block[1]/2+5
            left=min(left,x-half_w);right=max(right,x+half_w)
            top=min(top,y-half_h);bottom=max(bottom,y+half_h)
        size=(art_dimensions or {}).get(value["kind"])
        if size:
            render_w=value.get("art_width",size[0]);render_h=math.ceil(render_w*size[1]/size[0])
            if render_w<=0: raise ValueError(f"invalid art width {value.get('id')}")
            # Bottom center pivot; include pixel rounding and one pixel overlap.
            left=min(left,x-render_w/2-2);right=max(right,x+render_w/2+2)
            offset=value.get('art_offset_y',0)
            if not isinstance(offset,(int,float)) or not math.isfinite(offset) or abs(offset)>128:raise ValueError(f'invalid art offset {value.get("id")}')
            top=min(top,y+offset-render_h-2);bottom=max(bottom,y+offset+2)
    return [left,top,right,bottom],[x,y]


def zone_chunks(zone, world):
    step=TILES*world["tile_size"]
    width,height=world["width"],world["height"]
    nx,ny=math.ceil(width/step),math.ceil(height/step)
    records=[]
    seen=Counter()
    art_dimensions=art_size(world.get("props",[]))
    building_dimensions=building_art_size(world.get("buildings",[]))
    for category in CATEGORIES:
        for ordinal,value in enumerate(entries(world,category)):
            bounds,anchor=entity_bounds(category,value,art_dimensions,building_dimensions)
            if not all(math.isfinite(v) for v in bounds+anchor) or not all(0<=v<=m for v,m in zip(anchor,[width,height])):
                raise ValueError(f'{zone["id"]}: invalid entity footprint {category}:{ordinal}')
            base=category+":"+ (value["id"] if isinstance(value,dict) and "id" in value else digest(encoded(value))[:24])
            occurrence=seen[base];seen[base]+=1
            if isinstance(value,dict) and "id" in value and occurrence:
                raise ValueError(f'duplicate identifier {base}')
            entity_id=base if not occurrence else f"{base}:{occurrence}"
            owner=[min(nx-1,int(anchor[0]//step)),min(ny-1,int(anchor[1]//step))]
            records.append({"id":entity_id,"category":category,"source_ordinal":ordinal,"bounds_px":bounds,"owner":owner,"data":value})
    chunks={}
    revision_inputs={"partition_revision":PARTITION_REVISION,"chunk_tiles":TILES,"halo":HALO,"world":world,"art_dimensions":art_dimensions}
    if building_dimensions:revision_inputs["building_art_dimensions"]=building_dimensions
    revision=digest(encoded(revision_inputs))
    for cy in range(ny):
        for cx in range(nx):
            bounds=[cx*step,cy*step,min((cx+1)*step,width),min((cy+1)*step,height)]
            halo=[max(0,bounds[0]-HALO),max(0,bounds[1]-HALO),min(width,bounds[2]+HALO),min(height,bounds[3]+HALO)]
            selected=[r for r in records if overlaps(r["bounds_px"],halo) or r["owner"]==[cx,cy]]
            chunk={"schema_version":1,"zone_id":zone["id"],"cx":cx,"cy":cy,"source_revision":revision,
                "bounds_px":bounds,"halo_bounds_px":halo,"owned_ids":[r["id"] for r in selected if r["owner"]==[cx,cy]],
                "river":world["river"],"records":selected}
            if world.get("interior"):chunk["interior"]=world["interior"]
            chunks[f"{cx}_{cy}"]=chunk
    owned=Counter(v for c in chunks.values() for v in c["owned_ids"])
    if set(owned)!={r["id"] for r in records} or any(n!=1 for n in owned.values()):
        raise ValueError("entity must belong to exactly one chunk")
    return revision,chunks


def outputs():
    catalog=read(ROOT/"content/world-catalog.json")
    npc_defs=read(ROOT/"content/npcs.json")
    index={"schema_version":1,"tiles_per_chunk":TILES,"collision_halo_px":HALO,"zones":[]}
    generated={}
    for zone in catalog["zones"]:
        if zone["status"]!="active":
            continue
        world=read(ROOT/"content"/zone["content_file"])
        revision,chunks=zone_chunks(zone,world)
        entry={"zone_id":zone["id"],"name":world["name"],"river":world["river"],"source_revision":revision,"width_px":world["width"],"height_px":world["height"],"tile_px":world["tile_size"],"chunk_px":TILES*world["tile_size"],"spawn_px":world["spawn"],"npc_home_ids":[n["id"] for n in npc_defs if n["world_id"]==zone["id"]],"chunks":[]}
        if zone.get("space_id"):
            entry["space_id"]=zone["space_id"]
            entry["exterior_origin_px"]=zone["exterior_origin_px"]
        if world.get("interior"):entry["interior"]=world["interior"]
        if world.get("elevation"):entry["elevation"]=world["elevation"] # authoritative grid once per zone, not copied into every payload
        if world.get("landscape"):
            landscape=world["landscape"]
            entry["landscape"]={k:landscape[k] for k in ("revision","status","river","resource_habitats","mob_habitats")}
        if world.get("design"):
            design=world["design"]
            entry["design"]={k:design[k] for k in ("status","layout_revision","terrain")}
            if design.get("economy_sites"):entry["design"]["economy_sites"]=design["economy_sites"]
        for filename,chunk in chunks.items():
            path=f'{zone["id"]}/{filename}.json'
            data=encoded(chunk)
            generated[path]=data
            cx,cy=chunk["cx"],chunk["cy"]
            entry["chunks"].append({"cx":cx,"cy":cy,"bounds_px":chunk["bounds_px"],"path":path,"sha256":digest(data),"bytes":len(data),
                "neighbors":[[x,y] for x,y in [(cx-1,cy),(cx+1,cy),(cx,cy-1),(cx,cy+1)] if f"{x}_{y}" in chunks]})
        index["zones"].append(entry)
    index["links"]=[l for l in catalog["links"] if l.get("travel_mode")=="walk_seam" and l["status"]=="active"]
    generated["index.json"]=encoded(index)
    return generated


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    generated=outputs()
    for path,data in generated.items():
        p=OUTPUT/path
        if args.check:
            if not p.is_file() or p.read_bytes()!=data:
                raise ValueError(f"missing or stale {path}")
        else:
            p.parent.mkdir(parents=True,exist_ok=True)
            p.write_bytes(data)
    actual={str(p.relative_to(OUTPUT)) for p in OUTPUT.rglob("*.json")}
    if actual!=set(generated):
        raise ValueError(f"stale chunk files {actual-set(generated)}")
    print(f"PASS deterministic export of {len(generated)-1} actual chunk payloads in {len(read(OUTPUT/'index.json')['zones'])} active zones; source world data unchanged")


if __name__=="__main__":
    main()
