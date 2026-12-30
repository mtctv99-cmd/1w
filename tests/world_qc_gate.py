#!/usr/bin/env python3
"""Independent actual-data gate; read-only. Run against an isolated release checkout.
No generated fixtures, no mutation, no assertion against mock responses.
Static pass is NOT gameplay/browser/mobile certification.
"""
import argparse,collections,hashlib,json,math,sys
from pathlib import Path
from PIL import Image
P=argparse.ArgumentParser()
P.add_argument("--candidate",type=Path,default=Path(__file__).resolve().parents[1],help="candidate repo root, defaults to checkout containing this script")
P.add_argument("--previous",type=Path,required=True)
P.add_argument("--scope",choices=("alpha16","static-alpha","geography-expansion","village-rebuild","appearance-mobility","production"),default="alpha16")
P.add_argument("--evidence",type=Path,help="reviewed build-bound release evidence JSON (see docs)")
A=P.parse_args();R=A.candidate.resolve();OLD=A.previous.resolve()
if A.scope=="alpha16":A.scope="static-alpha"
F=[];MET={}
def read(p,root=R):return json.loads((root/p).read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def issue(level,code,message):F.append(dict(severity=level,code=code,message=message))
def check(test,code,msg,level="P1"):
    if not test:issue(level,code,msg)
def under(p,root=R):
    try:return p.resolve().is_relative_to(root.resolve())
    except OSError:return False
def unique(seq,label):
    check(len(seq)==len(set(seq)),"DUPLICATE_ID",label)
def safe_data(path,base):
    f=base/path
    check(under(f,base) and f.is_file(),"PAYLOAD_PATH",str(f))
    return f if under(f,base) and f.is_file() else None
def slope(e,x,y):
    nx,ny,step=e["columns"],e["rows"],e["spacing_px"];G=e["heights_px"]
    u=max(0,min(nx-1,x/step));v=max(0,min(ny-1,y/step));i=min(int(u),nx-2);j=min(int(v),ny-2)
    a,b=G[j*nx+i:j*nx+i+2];c,d=G[(j+1)*nx+i:(j+1)*nx+i+2];u-=i;v-=j
    return math.hypot(((b-a)*(1-v)+(d-c)*v)/step,((c-a)*(1-u)+(d-b)*u)/step)
def water_near(poly,x,y,r=5):
    inside=False
    for a,b in zip(poly,poly[1:]+poly[:1]):
        dx,dy=b[0]-a[0],b[1]-a[1];norm=dx*dx+dy*dy
        t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/norm)) if norm else 0
        if math.hypot(x-a[0]-t*dx,y-a[1]-t*dy)<=r:return True
        if (a[1]>y)!=(b[1]>y) and x<a[0]+dx*(y-a[1])/dy:inside=not inside
    return inside
def projected_y(e,x,y):
    """Independent declared projection: logical Y minus half local Z;
    water inside polygon uses actual water surface height, not bed relief."""
    nx,ny,step=e["columns"],e["rows"],e["spacing_px"];G=e["heights_px"]
    u=max(0,min(nx-1,x/step));v=max(0,min(ny-1,y/step));i=min(int(u),nx-2);j=min(int(v),ny-2)
    a,b=G[j*nx+i:j*nx+i+2];c,d=G[(j+1)*nx+i:(j+1)*nx+i+2];u-=i;v-=j
    z=(1-v)*((1-u)*a+u*b)+v*((1-u)*c+u*d)
    for water in e.get("water",[]):
        outline=water["outline"]
        inside=False
        for a,b in zip(outline,outline[1:]+outline[:1]):
            if (a[1]>y)!=(b[1]>y) and x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]):inside=not inside
        if inside:z=water["level_px"];break
    return y-.5*z
def elevation_block(w,x,y):
    e=w.get("elevation")
    if not e:return False
    return any(water_near(v["outline"],x,y) for v in e.get("water",[])) or any(slope(e,x+dx,y+dy)>.601 for dx,dy in ((0,0),(-5,0),(5,0),(0,-5),(0,5)))
def blocked(w,x,y,bounds=True):
    # Independent port of current published radius/shape rules; actual Rust E2E
    # still required (this cannot validate a future new collider implementation).
    if not math.isfinite(x+y):return True
    r=5
    if bounds and not(r<=x<=w["width"]-r and r<=y<=w["height"]-r):return True
    if w.get("interior"):
        a,b,c,d=w["interior"]["floor_bounds"]
        if not(a+r<=x<=a+c-r and b+r<=y<=b+d-r):return True
    if elevation_block(w,x,y):return True
    v=w["river"]
    if x+r>v["x"] and x-r<v["x"]+v["width"] and not any(y-r>a and y+r<b for a,b in v["bridges"]):return True
    for b in w["buildings"]:
        if x+r>b["x"]+5 and x-r<b["x"]+b["w"]-5 and y+r>b["y"]+20 and y-r<b["y"]+b["h"]+2:return True
    for a,b in w["trees"]:
        if math.hypot(x-a,y-b-9)<9:return True
    for p in w["props"]:
        if "block_size" in p and p["block_size"] is not None:
            a,b=p["block_size"]
            if abs(x-p["x"])<a/2+r and abs(y-p["y"])<b/2+r:return True
        elif p["radius"]>0 and math.hypot(x-p["x"],y-p["y"])<p["radius"]+3:return True
    return False
def geographic():
    W=read("world/world-layout.json");M=read("world/geography/master.json")
    baseline=sha(OLD/"world/world-layout.json")
    check(sha(R/"world/world-layout.json")==baseline=="956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169","MASTER_MUTATION","Frozen coastline/anchor/river/ridge source changed without approved migration","P0")
    for file in ["content/world-layout.json","world/atlas/world-layout.json"]:
        check(sha(R/file)==baseline,"ATLAS_DRIFT",file+" diverges from master","P0")
    for path,digest in M["source_sha256"].items():
        f=safe_data(path,R)
        if f:check(sha(f)==digest,"MASTER_SOURCE_HASH",path)
    loc={x["id"]:x["world_position"] for x in W["locations"]}
    unique([x["id"] for x in W["locations"]],"macro location IDs")
    H=M["heights"];Rcv=M["drainage"]["receiver_cell"];Fh=M["drainage"]["filled_relief"]
    check(len(H)==len(Rcv)==len(Fh)==M["width"]*M["height"],"HEIGHT_GRID_SHAPE","master array mismatch")
    # The raw raster is not identical to diagnostic filled terrain; expose
    # exact discrepancy rather than pretending receiver arrows are raw slope.
    uphill=[H[k]-H[i] for i,k in enumerate(Rcv) if 0<=k<len(H) and H[k]>H[i]]
    MET["macro"]={"raw_uphill_receiver_edges":len(uphill),"raw_max_uphill_step":max(uphill,default=0),
      "filled_cells":sum(h>=0 and f>h for h,f in zip(H,Fh)),"max_fill":max((f-h for h,f in zip(H,Fh)),default=0),
      "unresolved_route_crossings":sum(len(r["events"]) for r in M["routes"]),
      "planned_routes":len(M["routes"]),"macro_to_gameplay_scale":M["macro_to_gameplay_scale"],"local_grade_profiles":[x["grade_profile"] for x in M["local_alignment"]]}
    for i,k in enumerate(Rcv):
        if k>=0:
            check(k<len(H) and Fh[i]>=Fh[k],"FILLED_UPHILL","filled receiver climbs")
    for route in M["routes"]:
        check(route["points"][0]==loc[route["from"]] and route["points"][-1]==loc[route["to"]],"ROUTE_ENDPOINT",route["id"])
        check(not route["playable"],"UNSURVEYED_ROUTE_ACTIVE",route["id"]+" marked playable on diagnostic raster")
    for rv in M["rivers"]:
        check(all(a>b>=0 for a,b in zip(rv["relief"],rv["relief"][1:])),"RIVER_PROFILE_UPHILL",rv["id"])
        if rv["receiver"]["kind"]!="river":
            check(rv["relief"][-1]==0,"SEA_DATUM",rv["id"])
    if uphill:issue("P2","DIAGNOSTIC_NOT_HYDRAULICS",f"{len(uphill)} raw uphill receiver edges; diagnostic fill proxy, not validated continuous real drainage.")
    if MET["macro"]["unresolved_route_crossings"]:issue("P2","UNRESOLVED_ROUTES",f"{MET['macro']['unresolved_route_crossings']} unresolved crossing records, planning-only.")
    return loc
def world(loc):
    cat=read("world/catalog.json");old=read("world/catalog.json",OLD)
    ids=[z["id"] for z in cat["zones"]];unique(ids,"catalog zones")
    active={z["id"]:z for z in cat["zones"] if z["status"]=="active"};prev={z["id"]:z for z in old["zones"] if z["status"]=="active"}
    W={};rebuilt=[]
    if A.scope=="village-rebuild":
        capture=read("content/migrations/legacy_village_v0.json")
        contract=read("world/room-migration-contract.json")
        check(capture["schema_version"]==1 and capture["from_revision"]==0 and capture["to_revision"]==1,"VILLAGE_REVISION","actual migration capture revision")
        check(set(capture["scenes"])=={"thanh_khe_thon",*contract["rooms"]},"VILLAGE_MIGRATION_COVERAGE","old village and all 12 room scenes")
        check(len(contract["rooms"])==12 and contract["layout_revision"]=="thanh_khe_proportions_v2","VILLAGE_CONTRACT_COUNT","versioned 12 rooms")
        for sid,row in capture["scenes"].items():
            oldpath=safe_data(row["source_path"],OLD)
            check(oldpath is not None and sha(oldpath)==row["source_sha256"] and json.loads(oldpath.read_text())==row["world"],"VILLAGE_LEGACY_CAPTURE_HASH",sid,"P0")
    for zid,z in active.items():
        f=safe_data(z["content_file"],R/"content")
        if not f:continue
        w=json.loads(f.read_text());W[zid]=w
        check(w["id"]==zid,"SCENE_ID",zid,"P0")
        if z.get("location_id"):check(w["macro_position"]==loc[z["location_id"]],"ZONE_ANCHOR",zid,"P0")
        if z.get("kind")=="interior":check(not z.get("location_id"),"INTERIOR_MACRO_MARKER",zid)
        check(not blocked(w,*w["spawn"]),"BLOCKED_SPAWN",zid,"P0")
        for group in ("pois","props","buildings","mobs"):
            unique([p["id"] for p in w[group]],f"{zid}/{group}")
        for p in w["pois"]:
            if p["kind"] in ("door","stairs_up","stairs_down","gate"):
                check(not blocked(w,p["x"],p["y"]),"BLOCKED_LINK_ENTRY",f"{zid}/{p['id']}")
        if zid in prev:
            oldz=prev[zid];oldw=read("content/"+oldz["content_file"],OLD)
            check(z.get("exterior_origin_px")==oldz.get("exterior_origin_px") and z.get("space_id")==oldz.get("space_id"),"SAVE_SPACE_COORDS",zid,"P0")
            same_bounds=[w["width"],w["height"]]==[oldw["width"],oldw["height"]]
            # Only an explicitly versioned *interior* rebuild with exact
            # previous source capture and authored old/new migration contract
            # may resize an old scene. Stable exterior bounds and IDs remain
            # non-negotiable; real old-save migration evidence still required.
            if not same_bounds and A.scope=="village-rebuild":
                m=w.get("interior",{});om=oldw.get("interior",{});c=contract["rooms"].get(zid)
                check(m.get("parent_zone_id")==om.get("parent_zone_id")=="thanh_khe_thon" and c is not None
                      and m["building_id"]==om["building_id"]==c["stable_building_id"]
                      and m["floor"]==om["floor"]==c["floor"]
                      and m["floor_bounds"]==c["new_floor"] and om["floor_bounds"]==c["old_floor"]
                      and w["spawn"]==c["new_spawn"] and oldw["spawn"]==c["old_spawn"],
                      "VILLAGE_RESIZE_CONTRACT",zid,"P0")
                rebuilt.append(zid)
            else:check(same_bounds,"SAVE_ZONE_BOUNDS",zid)
            for group in ("pois","mobs"):
                a={p["id"]:p for p in w[group]}
                for p in oldw[group]:
                    check(p["id"] in a,"REMOVED_PERSISTED_ID",f"{zid}/{group}/{p['id']}","P0")
                    if p["id"] in a:
                        check(p["kind"]==a[p["id"]]["kind"],"REPURPOSED_PERSISTED_ID",f"{zid}/{group}/{p['id']}","P0")
    for zid in prev:check(zid in active,"REMOVED_SAVE_ZONE",zid,"P0")
    link_ids=[l["id"] for l in cat["links"]];unique(link_ids,"catalog links")
    used=set();seam_count=0
    for link in cat["links"]:
        if link["status"]!="active":continue
        a,b=link["ends"]
        if a["zone_id"] not in W or b["zone_id"] not in W:issue("P0","UNKNOWN_ACTIVE_LINK",link["id"]);continue
        ends=[]
        for t,u in [(a,b),(b,a)]:
            z=W[t["zone_id"]];p=next((q for q in z["pois"] if q["id"]==t["poi_id"]),None)
            check(p is not None,"MISSING_LINK_POI",str(t),"P0")
            if p is None:continue
            check(p.get("target_world")==u["zone_id"],"ASYMMETRIC_LINK",link["id"],"P0")
            check(p.get("target_spawn") is not None and not blocked(W[u["zone_id"]],*p["target_spawn"]),"BLOCKED_LINK_LANDING",str(t),"P0")
            check((t["zone_id"],t["poi_id"]) not in used,"DUPLICATE_LINK_PORTAL",str(t));used.add((t["zone_id"],t["poi_id"]));ends.append(p)
        if len(ends)!=2:continue
        if link.get("travel_mode")=="walk_seam":
            seam_count+=1;X=link["global_seam_x"];lo,hi=link["corridor_y"]
            check(hi-lo>=10,"SEAM_NARROW",link["id"])
            # Check all 1px centre samples and both support footprints across
            # exact approved corridor. Outside corridor must remain a border in
            # actual Rust; real crossing/offroad E2E is mandatory separately.
            for t in (a,b):
                z=active[t["zone_id"]];w=W[t["zone_id"]];ox,oy=z["exterior_origin_px"]
                local_x=X-ox
                check(local_x in (0,w["width"]),"NONCONTIGUOUS_SEAM",str(t),"P0")
                free=0
                for gy in range(math.ceil(lo+5),math.floor(hi-5)+1):
                    if all(not blocked(w,local_x+dx,gy-oy,False) for dx in (-5,0,5)):free+=1
                check(free==math.floor(hi-5)-math.ceil(lo+5)+1,"SEAM_COLLIDER_BLOCKED",str(t),"P0")
    MET["world"]={"active_zones":len(W),"outdoor_seams":seam_count,"linked_portals":len(used),"new_active_zones":sorted(set(active)-set(prev))}
    if A.scope=="village-rebuild":
        check(not MET["world"]["new_active_zones"] and set(rebuilt)==set(contract["rooms"]),
              "VILLAGE_REBUILD_SCOPE","exactly 12 authorized existing interior bounds, no new active zones")
        MET["world"]["approved_rebuilt_rooms"]=sorted(rebuilt)
    elif A.scope=="appearance-mobility":
        # Cosmetic/action update is NOT permission for geography, economy or
        # unrelated save-data changes. Compare exact released data files.
        check(not MET["world"]["new_active_zones"] and cat==old,
              "COSMETIC_WORLD_CATALOG_DRIFT","appearance update cannot alter world catalog","P0")
        old_data={p.relative_to(OLD).as_posix():sha(p) for p in (OLD/"content").rglob("*.json") if p.is_file()}
        new_data={p.relative_to(R).as_posix():sha(p) for p in (R/"content").rglob("*.json") if p.is_file() and p.name!="player_appearance.json"}
        check(old_data==new_data,"COSMETIC_DOMAIN_CONTENT_DRIFT","non-appearance authored data changed","P0")
        appearance=read("content/player_appearance.json")
        by={p["id"]:p for p in appearance}
        check(set(by)=={"male_adult_van_du","female_adult_sage","male_elder_taoist","female_young_traveler"} and len(appearance)==4,"APPEARANCE_ACTIVE_IDENTITIES","exact reviewed authored presets")
        for p in appearance:
            for k in ("portrait","walk","strike","punch","kick","dodge","posture","horse","flying_sword"):
                safe_data(p["art"][k],R/"web/assets")
        MET["world"]["reviewed_appearance_ids"]=sorted(by)
    elif A.scope!="static-alpha":
        for zid in MET["world"]["new_active_zones"]:
            z=active[zid]
            if z.get("space_id") and not W[zid].get("elevation"):
                issue("P1","NO_LOCAL_ELEVATION",zid+" lacks authoritative local elevation field; new height geography cannot be approved.")
        # Prior flat demo zones are not falsely upgraded to surveyed height.
        # The independent expansion-specific seam test must validate the
        # actually adjoining edge's implicit flat or explicit shared profile.
        if not MET["world"]["new_active_zones"]:issue("P1","NO_NEW_ACTIVE_GEOGRAPHY","No new geographic zone implemented; cannot certify expansion.")
    return W,active
def chunks(W,active):
    base=R/"web/chunks";m=read("web/chunks/index.json");unique([z["zone_id"] for z in m["zones"]],"chunk zones")
    check(set(W)=={z["zone_id"] for z in m["zones"]},"CHUNK_ZONE_SET","catalog/chunks mismatch","P0")
    by={};total=0;maxb=0
    for z in m["zones"]:
        zid=z["zone_id"];w=W.get(zid)
        if not w:continue
        check((z["width_px"],z["height_px"])==(w["width"],w["height"]),"CHUNK_WORLD_BOUNDS",zid,"P0")
        check(z.get("elevation")==w.get("elevation"),"CHUNK_ELEVATION_DRIFT",zid,"P0")
        size=z["chunk_px"];coords={(c["cx"],c["cy"]) for c in z["chunks"]}
        check(len(coords)==len(z["chunks"]),"DUPLICATE_CHUNK",zid)
        expect={(x,y) for x in range(math.ceil(w["width"]/size)) for y in range(math.ceil(w["height"]/size))}
        check(coords==expect,"CHUNK_COVERAGE",zid,"P0")
        records={}
        for c in z["chunks"]:
            x,y=c["cx"],c["cy"];bounds=[x*size,y*size,min((x+1)*size,w["width"]),min((y+1)*size,w["height"])]
            check(c["bounds_px"]==bounds,"CHUNK_GAP",str(c["path"]),"P0")
            check({tuple(v) for v in c["neighbors"]}=={(a,b) for a,b in [(x-1,y),(x+1,y),(x,y-1),(x,y+1)] if (a,b) in coords},"CHUNK_NEIGHBOR",c["path"])
            check(0<c["bytes"]<=1024*1024,"CHUNK_PAYLOAD_BUDGET",c["path"])
            f=safe_data(c["path"],base)
            if not f:continue
            total+=f.stat().st_size;maxb=max(maxb,f.stat().st_size)
            check(f.stat().st_size==c["bytes"] and sha(f)==c["sha256"],"CHUNK_HASH",c["path"],"P0")
            obj=json.loads(f.read_text())
            check((obj["zone_id"],obj["cx"],obj["cy"],obj["bounds_px"],obj["source_revision"])==(zid,x,y,bounds,z["source_revision"]),"CHUNK_IDENTITY",c["path"],"P0")
            for r in obj["records"]:
                if r["id"] in records:check(r==records[r["id"]],"HALO_CONFLICT",r["id"],"P0")
                records[r["id"]]=r
            by[(zid,x,y)]=(z,c)
    ground=read("web/ground/index.json");seen=set();decoded=0;ground_bytes=0;projected_pixels=0
    for entry in ground["entries"]:
        check(0<entry["bytes"]<=4*1024*1024,"RASTER_PAYLOAD_BUDGET",entry["path"])
        k=(entry["zone_id"],entry["cx"],entry["cy"])
        check(k not in seen,"DUPLICATE_RASTER",str(k));seen.add(k)
        if k not in by:issue("P0","RASTER_ORPHAN",str(k));continue
        z,c=by[k];f=safe_data(entry["path"],R/"web/ground")
        check((entry["source_revision"],entry["chunk_sha256"],entry["renderer_revision"])==(z["source_revision"],c["sha256"],ground["renderer_revision"]),"RASTER_STALE",str(k),"P0")
        if f:
            check(sha(f)==entry["sha256"] and f.stat().st_size==entry["bytes"],"RASTER_HASH",str(k),"P0")
            with Image.open(f) as im:
                l,t,r,b=c["bounds_px"];es=z.get("elevation")
                if es:
                    columns=[(math.ceil(projected_y(es,x+.5,t)-.5),math.ceil(projected_y(es,x+.5,b)-.5)) for x in range(l,r)]
                    top=min(a for a,_ in columns);bottom=max(b for _,b in columns)
                    expected=(r-l,bottom-top)
                    check(entry.get("projected_top_px")==top,"RASTER_PROJECTED_TOP",str(k),"P0")
                    check(im.size==expected==(entry["width_px"],entry["height_px"]),"RASTER_PROJECTED_DIMENSIONS",str(k),"P0")
                    if im.size==expected:
                        alpha=im.convert("RGBA").getchannel("A").tobytes()
                        width,height=im.size;bad=0
                        for x,(first,last) in enumerate(columns):
                            for y in range(height):
                                if alpha[y*width+x]!=(255 if first<=y+top<last else 0):bad+=1
                        check(bad==0,"RASTER_PROJECTED_ALPHA_GAP_OVERLAP",f"{k}: {bad} mismatched owned half-open pixel centres","P1")
                        projected_pixels+=width*height
                else:
                    expected=(r-l,b-t)
                    check("projected_top_px" not in entry,"FLAT_RASTER_PROJECTED_FLAG",str(k),"P1")
                    check(im.size==expected==(entry["width_px"],entry["height_px"]),"RASTER_DIMENSIONS",str(k),"P0")
                decoded+=im.width*im.height*4;ground_bytes+=f.stat().st_size
    outdoors={k for k in by if active[k[0]].get("exterior_origin_px") is not None}
    check(seen==outdoors,"RASTER_COVERAGE","every active outdoor chunk requires derivative")
    MET["stream_static"]={"chunks":len(by),"total_json_bytes_on_disk":total,"max_single_json_bytes":maxb,"raster_entries":len(seen),"raster_bytes_on_disk":ground_bytes,"total_raster_decoded_if_all_loaded_not_runtime":decoded,"projected_alpha_pixels_checked":projected_pixels}
def assets():
    manifest=read("web/assets/biome/manifest.json");art=R/"art/source/forest-meadow";src=json.loads((art/"manifest.json").read_text());ids={a["id"]:a for a in src["assets"]}
    for source in src["sources"]:
        f=safe_data(source["file"],art)
        if f:check(sha(f)==source["sha256"],"ART_SOURCE_HASH",str(f))
    missing=0
    for a in manifest["runtime_assets"]:
        f=safe_data(a["runtime_path"],R)
        if f:check(sha(f)==a["sha256"]==ids[a["asset_id"]]["sha256"],"BIOME_ART_HASH",a["asset_id"])
        ref=a["source_asset"].split("#",1)[0]
        if not (R/ref).is_file():missing+=1
    if missing:issue("P2","STALE_PROVENANCE_REFERENCE",f"{missing} stale biome source paths; raw source and alternate hash manifest independently verified. Repair before new art relies on these paths.")
    files=lambda r:{p.relative_to(r).as_posix():sha(p) for p in (r/"web/assets").rglob("*") if p.is_file() and p.suffix.lower() in (".png",".webp",".jpg",".jpeg")}
    n,o=files(R),files(OLD);changed=sorted(p for p,h in n.items() if o.get(p)!=h)
    MET["art"]={"runtime_bitmaps":len(n),"new_or_changed_bitmaps":changed,"stale_biome_refs":missing}
    if changed:
        # New/revised art must have reviewed provenance and separate visual
        # evidence. Do not pretend old inconsistent manifests provide proof.
        f=R/"qa/art-provenance.json"
        if not f.is_file():issue("P1","NEW_ART_PROVENANCE_MISSING","New/changed art requires qa/art-provenance.json with source hashes and reviewer placement evidence.")
        else:
            records={x["runtime_path"]:x for x in json.loads(f.read_text())["assets"]}
            for p in changed:
                a=records.get(p)
                if not a:issue("P1","NEW_ART_UNREVIEWED",p);continue
                src=safe_data(a["source_path"],R)
                check(a["runtime_sha256"]==n[p] and src is not None and sha(src)==a["source_sha256"],"NEW_ART_PROVENANCE_BAD",p)
def evidence():
    # Evidence is a separate signed-off artifact tied to exact binary, source
    # commit and browser viewport. Static pass never certifies hands-on tests.
    if A.scope=="static-alpha":return
    if not A.evidence or not A.evidence.is_file():issue("P1","RELEASE_EVIDENCE_MISSING","No build-bound manual/actual-device release evidence supplied.");return
    e=json.loads(A.evidence.read_text());engine=R/"wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm"
    check(engine.is_file() and e.get("wasm_sha256")==sha(engine),"EVIDENCE_WRONG_BUILD","Evidence must bind actual WASM")
    # Client/map/content can change independently of WASM (the 0.18 atlas
    # regression did exactly that). Require build-bound hashes of the actual
    # browser entrypoints, geometry catalog and projection manifests.
    bound=e.get("candidate_hashes",{})
    required=("web/game.js","web/style.css","web/index.html","web/world-map.html",
              "web/local-atlas.json","web/chunks/index.json","web/ground/index.json")
    check(all(path in bound for path in required),"EVIDENCE_CLIENT_BUILD_UNBOUND",
          "Release evidence must bind actual browser entrypoints, atlas and stream manifests")
    for path,digest in bound.items():
        f=R/path
        check(under(f,R) and f.is_file() and sha(f)==digest,
              "EVIDENCE_ARTIFACT_HASH",path)
    for k in ["independent_native","actual_wasm","actual_http","old_save_migration","browser_desktop","browser_portrait","browser_landscape","geometry_world","streaming_budget","asset_placement"]:
        check(e.get("checks",{}).get(k)=="pass","EVIDENCE_NOT_PASS",k)
    if A.scope=="village-rebuild":
        for k in ("actual_early_save","actual_prior_017_save","actual_prior_018_save","actual_native_backup","hosted_production_bridge","strict_building_scale"):
            check(e.get("checks",{}).get(k)=="pass","VILLAGE_MIGRATION_EVIDENCE_NOT_PASS",k)
    if A.scope=="appearance-mobility":
        for path in ("content/player_appearance.json","web/appearance.js","web/dash-gesture.js","web-hosted/local-engine.js"):
            check(path in bound,"APPEARANCE_CLIENT_HASH_UNBOUND",path)
        for k in ("appearance_full_art","appearance_cosmetic_state","actual_prior_019_save","actual_early_save","hosted_production_bridge","actual_tap_hold_double","actual_gesture_input"):
            check(e.get("checks",{}).get(k)=="pass","APPEARANCE_MOBILITY_EVIDENCE_NOT_PASS",k)
    if A.scope=="production":
        for k in ["physical_android","physical_ios","target_device_performance","multi_client_load","backup_restore"]:
            check(e.get("checks",{}).get(k)=="pass","PRODUCTION_EVIDENCE_MISSING",k)
try:
    loc=geographic();W,active=world(loc);chunks(W,active);assets();evidence()
except Exception as exc:
    issue("P0","AUDIT_EXCEPTION",f"{type(exc).__name__}: {exc}")
blocked_release=any(f["severity"] in ("P0","P1") for f in F)
print(json.dumps({"scope":A.scope,"result":"BLOCKED" if blocked_release else "STATIC_CHECKS_PASS_NOT_RELEASE_CERTIFICATION","metrics":MET,"findings":F},ensure_ascii=False,indent=2))
sys.exit(1 if blocked_release else 0)
