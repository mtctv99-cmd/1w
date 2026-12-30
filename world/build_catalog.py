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
        require((place_id or parent_id) in derived_locations, f"{id}: missing zone parent")
        parent = derived_locations[place_id or parent_id]
        pos = world["macro_position"]
        require(coord(pos,bounds) and any(contains(pos,poly) for poly in land), f"{id}: invalid macro anchor")
        require(contains(pos,regions[parent["region_id"]]["polygon"]), f"{id}: zone outside parent region")
        if place_id is not None:
            require(parent["world_position"]==pos, f"{id}: zone moved away from canonical settlement")
            parent["status"] = zone["status"]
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
            require(poi["kind"]=="gate", f"{key}: not a gate")
            require(poi.get("target_world")==other["zone_id"],f"{key}: mismatched gateway destination")
            require(other["zone_id"] in local_worlds and point_local(poi.get("target_spawn",[]),local_worlds[other["zone_id"]]),f"{key}: invalid arrival")
            if link["status"]=="active":
                require(zones[zid]["status"]==zones[other["zone_id"]]["status"]=="active",f"{key}: active gate to planned zone")
            result.append({**endpoint,"position_px":[poi["x"],poi["y"]],"target_zone_id":poi["target_world"],"target_spawn_px":poi["target_spawn"]})
        out_links.append({**link,"ends":result})
    all_gates={(zid,p["id"]) for zid,pois in registered_pois.items() for p in pois.values() if p["kind"]=="gate" or "target_world" in p}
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
