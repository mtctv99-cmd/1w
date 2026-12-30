"""Validate canonical geography + actual local content, then generate mirrors and registry.

world/world-layout.json is the only macro geometry authoring source.
world/catalog.json supplies identities/relationships absent from geometry.
content/*.json remain the only local coordinate and gate destination sources.
Run from anywhere: python world/build_catalog.py [--check]
"""
import argparse
import hashlib
import json
import math
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WORLD = ROOT / "world"
CONTENT = ROOT / "content"


def require(condition, message):
    if not condition:
        raise ValueError(message)


def read(path):
    return json.loads(path.read_text(encoding="utf8"))


def canonical_bytes(data):
    return (json.dumps(data, ensure_ascii=False, indent=2) + "\n").encode()


def keyed(entries):
    result = {}
    for entry in entries:
        key = entry["id"]
        require(isinstance(key, str) and key and key not in result, f"duplicate/empty id {key!r}")
        result[key] = entry
    return result


def dist_segment(p, a, b):
    dx, dy = b[0]-a[0], b[1]-a[1]
    t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy))) if dx or dy else 0
    return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy)


def contains(point, poly):
    x, y = point
    inside = False
    for a, b in zip(poly, poly[1:]+poly[:1]):
        if dist_segment(point, a, b) < 1e-7:
            return True
        if (a[1]>y) != (b[1]>y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:
            inside = not inside
    return inside


def coord(point, bounds):
    return len(point) == 2 and all(isinstance(x,(float,int)) and math.isfinite(x) for x in point) and bounds[0]<=point[0]<=bounds[2] and bounds[1]<=point[1]<=bounds[3]


def point_local(point, world):
    return coord(point, [0,0,world["width"],world["height"]])


def derive(geometry, spec, local_worlds):
    bounds = geometry["coordinate_system"]["bounds"]
    require(len(bounds) == 4 and bounds[0] < bounds[2] and bounds[1] < bounds[3], "invalid macro bounds")
    require(geometry["coordinate_system"]["origin"] == "northwest" and geometry["coordinate_system"]["x_east"] and geometry["coordinate_system"]["y_south"], "fixed coordinate convention")
    regions = keyed(geometry["regions"])
    locations = keyed(geometry["locations"])
    islands = keyed(geometry["islands"])
    keyed(geometry["mountain_ranges"])
    keyed(geometry["rivers"])
    land = [geometry["continent"]["coastline"]] + [i["polygon"] for i in islands.values()]
    lines = land + [r["polygon"] for r in regions.values()] + [r["points"] for r in geometry["mountain_ranges"]+geometry["rivers"]]
    require(all(len(line)>=2 and all(coord(p,bounds) for p in line) for line in lines), "geometry coordinate outside bounds")
    for p in islands.values():
        require(p["region_id"] == "reserved" or p["region_id"] in regions, f"unknown island region: {p['id']}")
    countries = {name:id for id,name in spec["countries"].items()}
    require(len(countries) == len(spec["countries"]), "duplicate country name")
    derived_locations = {}
    for id, location in locations.items():
        region = location["region_id"]
        require(region in regions, f"{id}: missing region")
        point = location["world_position"]
        require(coord(point,bounds) and any(contains(point,poly) for poly in land), f"{id}: marker not on land")
        require(contains(point,regions[region]["polygon"]), f"{id}: marker outside declared region")
        faction = location["starting_faction"]
        require(faction is None or faction in countries, f"{id}: unregistered country")
        parent = location.get("parent_id")
        country_id = countries.get(faction)
        if parent is not None:
            require(parent in locations and locations[parent]["region_id"] == region, f"{id}: missing or wrong-region parent")
            require(locations[parent]["starting_faction"] == faction, f"{id}: initial parent/country mismatch")
        derived_locations[id] = {
            "id":id, "name":location["name"], "type":location["type"],
            "region_id":region, "world_position":point, "starting_country_id":country_id,
            "parent_location_id":parent, "status":"planned"
        }
    for id in locations:
        visited = {id}
        parent = derived_locations[id]["parent_location_id"]
        while parent:
            require(parent not in visited, f"location ancestry cycle at {id}")
            visited.add(parent)
            parent = derived_locations[parent]["parent_location_id"]
    for route in geometry["proposed_trade_routes"]:
        require(len(route)>=2 and all(p in locations for p in route), "trade route has missing endpoint")
    zones = keyed(spec["zones"])
    require(set(zones) == set(local_worlds), "local content and zone registry differ")
    registered_pois = {}
    out_zones = {}
    for id, zone in zones.items():
        world = local_worlds[id]
        require(zone["status"] in ("planned","active") and world["id"] == id, f"{id}: invalid zone")
        require(all(isinstance(world[k],int) and world[k]>0 for k in ("width","height","tile_size")), f"{id}: invalid local dimensions")
        require(world["width"]%world["tile_size"]==0 and world["height"]%world["tile_size"]==0, f"{id}: partial tiles")
        require(point_local(world["spawn"],world), f"{id}: invalid spawn")
        poi = keyed(world["pois"])
        require(all(point_local([p["x"],p["y"]],world) for p in poi.values()), f"{id}: POI out of bounds")
        registered_pois[id] = poi
        place_id = zone["location_id"]
        parent_id = zone.get("parent_location_id")
        require((place_id is None) != (parent_id is None), f"{id}: use location or parent location")
        anchor_id=place_id or parent_id
        if zone.get("kind")=="interior" and anchor_id in zones:
            exterior_parent=zones[anchor_id]
            require(exterior_parent.get("kind")!="interior",f"{id}: floor parent must be exterior")
            anchor_id=exterior_parent.get("location_id") or exterior_parent.get("parent_location_id")
        require(anchor_id in derived_locations, f"{id}: missing zone parent")
        parent = derived_locations[anchor_id]
        pos = world["macro_position"]
        require(coord(pos,bounds) and any(contains(pos,poly) for poly in land), f"{id}: invalid macro anchor")
        require(contains(pos,regions[parent["region_id"]]["polygon"]), f"{id}: zone outside parent region")
        if zone.get("macro_visibility")=="parent_only":
            require(place_id is None and zone.get("kind")!="interior" and pos==parent["world_position"],f"{id}: parent-only macro zone must reuse parent anchor")
        if place_id is not None:
            require(parent["world_position"]==pos, f"{id}: zone moved away from canonical settlement")
            parent["status"] = zone["status"]
        if zone.get("kind")=="interior":
            meta=world.get("interior") or {}
            require(meta.get("parent_zone_id")==parent_id and parent_id in local_worlds, f"{id}: missing interior parent zone")
            outside=local_worlds[parent_id]
            require(meta.get("building_id")==zone.get("building_id") and any(b["id"]==meta["building_id"] for b in outside["buildings"]), f"{id}: missing exterior building")
            require(meta.get("floor")==zone.get("floor") and isinstance(meta["floor"],int) and meta["floor"]>=0,f"{id}: invalid floor")
            require(pos==outside["macro_position"],f"{id}: interior macro anchor differs from parent")
            require(meta.get("access")=="public_demo",f"{id}: unsupported interior access policy")
            x,y,w,h=meta["floor_bounds"]
            require(w>0 and h>0 and point_local([x,y],world) and point_local([x+w,y+h],world),f"{id}: invalid floor bounds")
            for aid,p in (meta.get("resident_anchors") or {}).items():
                require(re.fullmatch(r"[a-z0-9_]+",aid) and point_local(p,world),f"{id}: invalid resident anchor")
            for k in ("household_anchor","work_anchor","customer_anchor"):
                if k in meta:require(point_local(meta[k],world),f"{id}: invalid {k}")
        else:
            require("interior" not in world,f"{id}: interior must be explicitly catalogued")
        if world.get("elevation"):
            e=world["elevation"];s=e.get("spacing_px");nx=e.get("columns");ny=e.get("rows");h=e.get("heights_px",[])
            require(e.get("datum")=="sea_level_v1" and s==32 and nx==world["width"]//s+1 and ny==world["height"]//s+1 and len(h)==nx*ny,f"{id}: elevation grid dimensions/datum mismatch")
            require(all(isinstance(v,(int,float)) and math.isfinite(v) and -128<=v<=256 for v in h),f"{id}: invalid height")
        out_zones[id] = {
            **zone, "name":world["name"], "region_id":parent["region_id"],
            "macro_position":pos, "width_px":world["width"], "height_px":world["height"],
            "tile_px":world["tile_size"], "spawn_px":world["spawn"]
        }
    declared = set()
    out_links = []
    for link in keyed(spec["links"]).values():
        ends = link["ends"]
        require(len(ends)==2 and ends[0]["zone_id"]!=ends[1]["zone_id"], f"{link['id']}: invalid endpoints")
        require(link["status"] in ("active","planned"), f"{link['id']}: invalid status")
        result = []
        for index, endpoint in enumerate(ends):
            other = ends[1-index]
            zid,pid=endpoint["zone_id"],endpoint["poi_id"]
            require(zid in zones and pid in registered_pois[zid], f"{link['id']}: missing gate")
            key=(zid,pid)
            require(key not in declared,f"{key}: gate belongs to multiple links")
            declared.add(key)
            poi=registered_pois[zid][pid]
            require(re.fullmatch(r"[a-z0-9_]+",pid),f"{key}: unsafe POI ID")
            require(poi["kind"] in ("gate","door","stairs_up","stairs_down"), f"{key}: not a gate/door/stairs")
            require(poi.get("target_world")==other["zone_id"],f"{key}: mismatched gateway destination")
            require(other["zone_id"] in local_worlds and point_local(poi.get("target_spawn",[]),local_worlds[other["zone_id"]]),f"{key}: invalid arrival")
            if link["status"]=="active":
                require(zones[zid]["status"]==zones[other["zone_id"]]["status"]=="active",f"{key}: active gate to planned zone")
            result.append({**endpoint,"position_px":[poi["x"],poi["y"]],"target_zone_id":poi["target_world"],"target_spawn_px":poi["target_spawn"]})
        za,zb=[zones[e["zone_id"]] for e in result]
        pa,pb=[registered_pois[e["zone_id"]][e["poi_id"]] for e in result]
        ka,kb=pa["kind"],pb["kind"]
        if ka==kb=="door":
            interior,exterior=(za,zb) if za.get("kind")=="interior" else (zb,za)
            require(interior.get("kind")=="interior" and exterior.get("kind")!="interior" and interior["floor"]==0 and interior["parent_location_id"]==exterior["id"],f"{link['id']}: door must connect listed ground floor and exterior")
            extpoi=pa if za["id"]==exterior["id"] else pb
            extworld=local_worlds[exterior["id"]]
            building=next(b for b in extworld["buildings"] if b["id"]==interior["building_id"])
            require(abs(extpoi["x"]-(building["x"]+building["w"]/2))<=16 and 5<=extpoi["y"]-building["y"]-building["h"]<=26,f"{link['id']}: entrance must be at physical building foot")
            if building.get("art_key"):
                meta=local_worlds[interior["id"]]["interior"];fw,fh=meta["floor_bounds"][2:]
                require(building["w"]>=fw+16 and building["h"]>=fh+16,f"{link['id']}: proportional interior exceeds exterior wall footprint")
                require(abs(extpoi["x"]-(building["x"]+building["w"]/2))<=4,f"{link['id']}: proportional door not centered")
                exitpoi=pb if za["id"]==exterior["id"] else pa
                require(math.dist([extpoi["x"],extpoi["y"]],exitpoi["target_spawn"])<=34,f"{link['id']}: proportional return too far from physical door")
        elif {ka,kb}=={"stairs_up","stairs_down"}:
            low,high=(za,zb) if ka=="stairs_up" else (zb,za)
            require(low.get("kind")==high.get("kind")=="interior" and low["building_id"]==high["building_id"] and low["parent_location_id"]==high["parent_location_id"] and high["floor"]==low["floor"]+1,f"{link['id']}: stairs must join adjacent floors of same building")
        else:
            require(ka==kb=="gate" and za.get("kind")!="interior" and zb.get("kind")!="interior",f"{link['id']}: invalid gateway type pair")
        if link.get("travel_mode")=="walk_seam":
            a,b=(out_zones[e["zone_id"]] for e in result)
            require(a.get("space_id") and a.get("space_id")==b.get("space_id"),"seam space mismatch")
            require(a.get("kind")!="interior" and b.get("kind")!="interior","interior cannot be exterior seam")
            ax,ay=a["exterior_origin_px"];bx,by=b["exterior_origin_px"]
            seam=link["global_seam_x"];y0,y1=link["corridor_y"]
            require(ax+a["width_px"]==bx==seam,"seam grid geometry is not contiguous")
            require(y1-y0>10 and max(ay,by)<=y0<y1<=min(ay+a["height_px"],by+b["height_px"]),"invalid walk corridor")
            require(ay+result[0]["position_px"][1]==by+result[1]["position_px"][1],"guide anchors do not align")
            wa,wb=local_worlds[a["id"]],local_worlds[b["id"]]
            if wa.get("elevation") or wb.get("elevation"):
                def edge_height(w,origin_y,local_x,global_y):
                    e=w.get("elevation")
                    if e is None:return 0 # explicit flat legacy local physics; no macro claim
                    s=e["spacing_px"];i=int(local_x/s);j=min(e["rows"]-2,int((global_y-origin_y)/s));f=(global_y-origin_y)/s-j
                    h=e["heights_px"];nx=e["columns"];return h[j*nx+i]*(1-f)+h[(j+1)*nx+i]*f
                # Every y breakpoint on both grids plus aperture endpoints.
                ys={y0,y1}
                for w,o in ((wa,ay),(wb,by)):
                    if e:=w.get("elevation"):ys.update(o+j*e["spacing_px"] for j in range(e["rows"]) if y0<=o+j*e["spacing_px"]<=y1)
                require(all(abs(edge_height(wa,ay,wa["width"],y)-edge_height(wb,by,0,y))<=1e-6 for y in ys),"seam local elevation discontinuity")
        out_links.append({**link,"ends":result})
    all_gates={(zid,p["id"]) for zid,pois in registered_pois.items() for p in pois.values() if p["kind"] in ("gate","door","stairs_up","stairs_down") or "target_world" in p}
    require(all_gates==declared,"local gate without catalog link")
    require(geometry["spawn"]["location_id"] in derived_locations,"missing initial settlement")
    require(derived_locations[geometry["spawn"]["location_id"]]["status"]=="active","initial settlement is not active")
    return {
        "schema_version":spec["schema_version"], "geography_sha256":spec["geography_sha256"],
        "realm_id":geometry["id"], "continent_id":geometry["continent"]["id"],
        "countries":[{"id":id,"name":name,"ownership":"starting_only"} for id,name in spec["countries"].items()],
        "locations":list(derived_locations.values()),"zones":list(out_zones.values()),"links":out_links
    }


def outputs():
    raw=(WORLD/"world-layout.json").read_bytes()
    spec=read(WORLD/"catalog.json")
    require(hashlib.sha256(raw).hexdigest()==spec["geography_sha256"],"canonical geography changed; approved revision required")
    geometry=json.loads(raw)
    for z in spec["zones"]:
        require(re.fullmatch(r"[a-z0-9_]+",z["id"]) and re.fullmatch(r"[a-z0-9_]+[.]json",z["content_file"]),"unsafe zone identifier or filename")
    local_worlds={z["id"]:read(CONTENT/z["content_file"]) for z in spec["zones"]}
    generated=derive(geometry,spec,local_worlds)
    entries = [z for z in generated["zones"] if z["status"]=="active"]
    rust = "// Generated by world/build_catalog.py; do not edit.\n"
    rust += "pub const ACTIVE_WORLDS: &[(&str, &str)] = &[\n"
    for z in entries:
        rust += f'    ("{z["id"]}", include_str!("../content/{z["content_file"]}")),\n'
    rust += "];\n"
    rust += "pub const ACTIVE_GATES: &[(&str, &str)] = &[\n"
    for link in generated["links"]:
        if link["status"]=="active":
            for e in link["ends"]:
                rust += f'    ("{e["zone_id"]}", "{e["poi_id"]}"),\n'
    rust += "];\n"
    rust += "pub const EXTERIOR_ZONES: &[(&str, &str, [f32; 2])] = &[\n"
    for z in entries:
        if "space_id" in z:
            require(re.fullmatch(r"[a-z0-9_]+",z["space_id"]),"invalid space id")
            x,y=z["exterior_origin_px"]
            rust += f'    ("{z["id"]}", "{z["space_id"]}", [{float(x)}, {float(y)}]),\n'
    rust += "];\n"
    rust += "pub const EXTERIOR_SEAMS: &[(&str, &str, f32, [f32; 2])] = &[\n"
    for l in generated["links"]:
        if l["status"]=="active" and l.get("travel_mode")=="walk_seam":
            a,b=l["ends"];y0,y1=l["corridor_y"]
            rust += f'    ("{a["zone_id"]}", "{b["zone_id"]}", {float(l["global_seam_x"])}, [{float(y0)}, {float(y1)}]),\n'
    rust += "];\n"
    return {ROOT/"src"/"world_registry.rs":rust.encode(), CONTENT/"world-layout.json":raw, WORLD/"atlas"/"world-layout.json":raw,
        CONTENT/"world-catalog.json":canonical_bytes(generated),
        WORLD/"atlas"/"world-catalog.json":canonical_bytes(generated)}


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--check",action="store_true")
    args=parser.parse_args()
    for path, data in outputs().items():
        if args.check:
            require(path.exists() and path.read_bytes()==data,f"stale generated file: {path.relative_to(ROOT)}")
        else:
            path.write_bytes(data)
    print("PASS canonical geography identity, location ancestry, land anchors, route references, local dimensions and reciprocal gateway registry")


if __name__ == "__main__":
    main()
