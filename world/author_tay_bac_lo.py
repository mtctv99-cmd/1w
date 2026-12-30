"""Author only the new Alpha 0.21 approach. Never mutate existing geography.

The locked geography team's exact data determines road, edge and elevation. The
placement file below defines deliberate outdoor lots, habitat outlines, building/
prop feet anchors, and a compact real room. No invented destination or water.
"""
from __future__ import annotations
import argparse
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ZONE = "thanh_khe_tay_bac_lo"
ROOM = ZONE + "_guest_ground"
BUILDING = "tay_bac_guest_house"
GUARD = "tay_bac_watchman"
HOUSEHOLD = "tay_bac_watch_household"

def read(p):
    return json.loads(p.read_text(encoding="utf8"))

def encode(v):
    return json.dumps(v, ensure_ascii=False, indent=2) + "\n"

def road_rects(points, width, kind):
    """Deterministic connected rect strips; centerline and width are canonical."""
    r = width / 2
    rects = []
    for a, b in zip(points, points[1:]):
        n = max(1, math.ceil(math.dist(a, b) / 20))
        for i in range(n):
            p = [a[j] + (b[j]-a[j]) * i/n for j in range(2)]
            q = [a[j] + (b[j]-a[j]) * (i+1)/n for j in range(2)]
            x0 = max(0, min(p[0],q[0])-r); y0 = max(0,min(p[1],q[1])-r)
            x1 = min(1024,max(p[0],q[0])+r); y1 = min(832,max(p[1],q[1])+r)
            rects.append({"x":round(x0,3),"y":round(y0,3),"w":round(x1-x0,3),"h":round(y1-y0,3),"kind":kind})
    return rects

def habitat(id, name, kind, surface, outline):
    xs,ys=zip(*outline)
    return {"id":id,"name":name,"kind":kind,"bounds":[min(xs),min(ys),max(xs)-min(xs),max(ys)-min(ys)],
            "surface":surface,"surface_outline":outline}

def prop(id,kind,x,y,width,radius=0,block=None):
    d={"id":id,"kind":kind,"x":x,"y":y,"radius":radius,"art_width":width}
    if block:d["block_size"]=block
    return d

def world(geo, height):
    assert geo["zone_id"]==ZONE and geo["size_px"]==[1024,832] and geo["origin_px"]==[-2304,-135]
    assert geo["service_terrace"]["building_bounds"]==[416,272,176,128]
    assert geo["service_terrace"]["entrance_px"]==[504,415]
    roads=[{"id":r["id"],"kind":r["kind"],"width":r["width_px"],"points":r["points"]} for r in geo["roads"]]
    paths=[p for r in roads for p in road_rects(r["points"],r["width"],r["kind"])]
    # Small stone courtyard in front of the lodging. It is a flat pad only,
    # not an invented town square or extra road to the unopened map boundary.
    paths.extend([{"x":480,"y":409,"w":64,"h":44,"kind":"stone"},
                  {"x":634,"y":337,"w":30,"h":22,"kind":"stone"}])
    # Regional patches follow terrain and do not invent any river/lake.
    # Shared east edge ends at rocky=192, meadow=224..466; dry southern edge.
    habitats=[
        habitat("nw_north_rock","Sườn đá Tây Bắc","rocky_edge","rocky_ground",
                [[0,0],[1024,0],[1024,192],[972,182],[916,168],[868,150],[808,130],
                 [748,110],[690,92],[622,80],[566,70],[508,62],[450,55],[386,46],
                 [320,44],[250,44],[188,52],[128,54],[64,48],[0,42]]),
        habitat("nw_road_meadow","Dải cỏ đường lên đồi","entry_meadow","meadow",
                [[0,72],[64,82],[128,66],[188,68],[250,60],[320,62],[386,64],
                 [450,73],[508,80],[566,88],[622,96],[690,112],[748,132],[808,153],
                 [868,178],[916,194],[972,214],[1024,224],[1024,466],[952,448],
                 [888,458],[824,424],[770,400],[704,396],[680,368],[672,224],[384,224],
                 [348,254],[300,228],[246,244],[188,220],[122,238],[58,218],[0,236]]),
        habitat("nw_service_pad","Sân nghỉ và quầy hàng đường núi","shrine_clearing","shrine_ground",
                [[384,224],[672,224],[672,480],[384,480]]),
        habitat("nw_west_grove","Lâm địa chân đồi phía tây","forest","forest_floor",
                [[0,238],[58,220],[122,240],[188,222],[246,246],[302,230],[348,256],[384,280],
                 [384,480],[440,508],[416,554],[454,606],[426,682],[450,752],[430,832],[0,832]]),
        habitat("nw_east_grove","Rừng thưa hạ sườn","forest","forest_floor",
                [[672,392],[704,400],[756,426],[804,444],[860,482],[916,490],
                 [946,536],[936,600],[954,658],[938,718],[952,774],[940,832],
                 [500,832],[480,764],[500,700],[484,638],[512,584],[494,530],[544,488],[672,480]]),
        habitat("nw_south_meadow","Đồng cỏ sườn thấp","open_meadow","meadow",
                [[940,490],[972,480],[1024,480],[1024,832],[940,832],[952,774],
                 [938,718],[954,658],[936,600],[946,536]]),
    ]
    props=[
        prop("tay_bac_market_stall","village-nw-market-stall",656,320,36,block=[28,16]),
        prop("tay_bac_well","well",562,462,39,block=[26,24]),
        prop("tay_bac_lantern_inn_w","lantern",462,416,16,3),
        prop("tay_bac_lantern_inn_e","lantern",548,444,16,3),
        prop("tay_bac_lantern_market","lantern",658,365,16,3),
        prop("tay_bac_lantern_junction","lantern",584,244,16,3),
        prop("tay_bac_lantern_south","lantern",611,454,16,3),
        prop("tay_bac_inn_baskets","village-baskets",438,420,36,block=[26,12]),
        prop("tay_bac_inn_logs","village-logs",430,448,35,block=[28,13]),
    ]
    # Hand-placed natural clusters: each item explicit, with feet anchors and
    # independent collision; actual rocks support ore, trees support herb.
    for kind,width,radius,points in [
      ("forest-rock-cluster",42,9,[[36,22],[124,24],[218,26],[270,48],[318,34],[374,22],[444,24],
       [506,30],[568,28],[630,40],[690,46],[758,62],[820,82],[876,110],[940,130],[998,148]]),
      ("forest-scree-patch",28,0,[[62,30],[158,22],[232,38],[284,20],[336,52],[408,39],[474,36],[532,48],
       [598,52],[652,68],[718,64],[780,90],[840,114],[902,138],[956,161],[1000,178]]),
      ("forest-pine",44,7,[[16,174],[68,170],[142,188],[212,166],[288,176],[336,196],
       [44,276],[94,312],[168,260],[242,292],[312,308],[356,356],[36,420],[106,454],
       [177,396],[252,430],[320,414],[365,468],[66,530],[144,566],[218,516],[288,578],
       [355,532],[50,706],[132,756],[214,694],[308,736],[406,698],[76,799],[384,794],
       [712,486],[784,500],[860,544],[904,598],[704,610],[774,652],[872,710],
       [596,716],[674,788],[800,794],[912,802]]),
      ("forest-broadleaf",50,8,[[25,334],[126,366],[214,340],[282,352],[65,610],[152,636],
       [240,638],[322,640],[424,610],[48,770],[200,802],[284,794],[364,770],
       [532,554],[598,594],[668,544],[732,558],[816,576],[916,676],
       [526,664],[612,666],[728,730],[804,746],[908,762]]),
      ("forest-root-edge",28,0,[[98,338],[186,376],[262,376],[314,470],[180,585],[276,660],
       [380,602],[112,718],[244,776],[552,590],[668,630],[850,602],[738,690],[882,790]]),
      ("forest-mushrooms",20,0,[[112,402],[234,466],[348,499],[74,585],[195,653],[310,683],[390,747],
       [575,570],[700,582],[820,622],[900,735],[646,750]]),
      ("meadow-clump",22,0,[[72,138],[174,140],[258,156],[350,166],[420,180],[474,205],[554,204],
       [686,226],[738,248],[800,286],[870,300],[944,286],[1000,310],[982,400],
       [729,364],[776,402],[950,420],[986,462],[980,518],[984,628],[986,720],[980,804],
       [18,216],[28,486],[342,244],[376,424],[465,485],[528,500]]),
      ("meadow-flower-patch",23,0,[[96,142],[224,186],[396,199],[511,198],[700,262],[762,304],
       [846,342],[922,362],[984,350],[958,434],[992,558],[965,674],[992,770],
       [375,504],[450,530],[485,778]]),
    ]:
        for x,y in points:
            props.append(prop(f"tay_bac_{kind.replace('-','_')}_{x}_{y}",kind,x,y,width,radius))

    # Resources are actual engine POIs, not texture markings. Ore and herb
    # each have nearby matching authored prop and a dry reachable habitat.
    pois=[
        {"id":"tay_bac_east_path","name":"Đường về Tây Lộ","kind":"gate","x":1000,"y":224,
         "description":"Đi bộ theo đường nối ngoại cảnh, không cần tương tác.",
         "target_world":"thanh_khe_tay_lo","target_spawn":[24,224]},
        {"id":"tay_bac_guest_entrance","name":"Vào nhà nghỉ Tây Bắc Lộ","kind":"door","x":504,"y":415,
         "description":"Qua cửa vào phòng nghỉ công cộng.","target_world":ROOM,"target_spawn":[96,85]},
        {"id":"tay_bac_road_trader","name":"Giao dịch · Quầy nghỉ chân","kind":"trader","x":644,"y":344,
         "description":"Mua Hồi Xuân Đan hoặc bán Thanh Linh Thảo theo giá giao dịch hiện có."},
        {"id":"tay_bac_ore_ridge","name":"Linh Thiết Khoáng","kind":"ore","x":290,"y":39,
         "description":"Quặng lộ trên bãi đá chân đồi, phía bắc đường."},
        {"id":"tay_bac_herb_west_grove","name":"Thanh Linh Thảo","kind":"herb","x":335,"y":335,
         "description":"Dược thảo ở rìa rừng khô, lệch khỏi đường nghỉ chân."},
        {"id":"tay_bac_herb_south_grove","name":"Thanh Linh Thảo","kind":"herb","x":804,"y":538,
         "description":"Dược thảo ở rìa cụm cây thấp, xa nơi giao dịch."},
    ]
    mobs=[{"id":"tay_bac_boar_southwest","name":"Sơn Trư","kind":"boar","x":196,"y":590,"max_hp":60,
           "loot":{"species_id":"boar","classification":"beast","cultivation_rank":0,"carried":{"stacks":{}}}}]
    return {"id":ZONE,"name":geo["name"],"macro_position":geo["macro_anchor_px"],"width":1024,"height":832,"tile_size":16,
            "spawn":[1000,224],"river":{"x":-100,"width":0,"bridges":[]},
            "buildings":[{"id":BUILDING,"name":"Nhà nghỉ Tây Bắc Lộ","kind":"guest-house-nw-proportional",
                          "art_key":"guest-nw-proportional","x":416,"y":272,"w":176,"h":128}],
            "paths":paths,"trees":[],"props":props,"pois":pois,"mobs":mobs,
            "landscape":{"revision":"tay_bac_lo_approach_v1","status":"authored_environment_candidate",
                         "river":{"flow":"none","macro_basin_ref":None,"grade_status":"dry_local_land_no_surveyed_crossing"},
                         "habitats":habitats,"resource_habitats":[{"poi_id":"tay_bac_ore_ridge","habitat_id":"nw_north_rock"},
                           {"poi_id":"tay_bac_herb_west_grove","habitat_id":"nw_west_grove"},
                           {"poi_id":"tay_bac_herb_south_grove","habitat_id":"nw_east_grove"}],
                         "mob_habitats":[{"mob_id":"tay_bac_boar_southwest","habitat_id":"nw_west_grove"}],
                         "trail_graph":roads},
            "elevation":height}

def room():
    # Separate actual proportional single ground floor. The narrow hearth,
    # central aisle and open south threshold all use authoritative collision.
    props=[
      prop("tay_bac_guest_bed_w","interior-bed",43,91,44,block=[40,27]),
      prop("tay_bac_guest_bed_e","interior-bed",149,91,44,block=[40,27]),
      prop("tay_bac_guest_hearth","interior-hearth",96,48,48,block=[38,22]),
      prop("tay_bac_guest_shelf_w","interior-shelf",43,44,32,block=[30,12]),
      prop("tay_bac_guest_shelf_e","interior-shelf",149,44,32,block=[30,12]),
      prop("tay_bac_guest_table","interior-table",96,108,46,block=[30,20]),
      prop("tay_bac_guest_rug","interior-rug",96,126,66),
      prop("tay_bac_guest_door","interior-door-open",96,143,36),
    ]
    return {"id":ROOM,"name":"Nhà nghỉ Tây Bắc Lộ · Phòng nghỉ","macro_position":[6300,4100],"width":192,"height":160,"tile_size":16,"spawn":[96,85],
      "river":{"x":-100,"width":0,"bridges":[]},"buildings":[],"paths":[],"trees":[],"props":props,
      "pois":[{"id":"tay_bac_guest_bed_w_rest","name":"Nghỉ tại giường","kind":"rest","x":43,"y":116,"description":"Hồi sinh lực và linh lực, không tăng tu vi."},
              {"id":"tay_bac_guest_bed_e_rest","name":"Nghỉ tại giường","kind":"rest","x":149,"y":116,"description":"Hồi sinh lực và linh lực, không tăng tu vi."},
              {"id":"tay_bac_guest_exit","name":"Ra đường Tây Bắc Lộ","kind":"door","x":96,"y":137,
               "description":"Trở về lối vào nhà nghỉ.","target_world":ZONE,"target_spawn":[504,417]}],
      "mobs":[],"interior":{"parent_zone_id":ZONE,"building_id":BUILDING,"floor":0,"floor_bounds":[16,32,160,112],
       "access":"public_demo","resident_anchors":{GUARD:[43,116]},"household_anchor":[43,116]}}

def append_npc(npcs, households):
    # Existing content must remain an identical ordered prefix. This guard
    # uses the already-authoritative non-town schedule, no new economic logic.
    assert all(n["id"]!=GUARD for n in npcs) and all(h["id"]!=HOUSEHOLD for h in households)
    guards={"id":GUARD,"world_id":ZONE,"name":"Tần Vệ","role":"guard","speed":30,"shift":0.3,
          "home":{"building":BUILDING,"offset":[0,17]},"work":{"point":[584,256]},
          "market":{"point":[620,344]},"rest":{"point":[504,432]},"food":{"point":[620,344]},
          "life":{"age_years":41,"age_group":"adult","sex":"male","job":"guard",
                  "household_id":HOUSEHOLD,"appearance_id":"adult-male-guard"}}
    home={"id":HOUSEHOLD,"world_id":ZONE,"home_building_id":BUILDING,
          "members":[GUARD],"initial_meals":0}
    return npcs+[guards],households+[home]

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("--geo",type=Path,default=ROOT/"world/geography")
    parser.add_argument("--baseline",type=Path,required=True)
    parser.add_argument("--check",action="store_true")
    a=parser.parse_args()
    geo=read(a.geo/"tay_bac_lo-elevation-design.json");height=read(a.geo/"tay_bac_lo-elevation.json")
    n,h=append_npc(read(a.baseline/"content/npcs.json"),read(a.baseline/"content/households.json"))
    out={"tay_bac_lo.json":world(geo,height),f"{ROOM}.json":room(),"npcs.json":n,"households.json":h}
    for name,value in out.items():
        p=ROOT/"content"/name
        expected=encode(value)
        if a.check:
            assert p.read_text(encoding="utf8")==expected,f"stale {name}"
        else:
            p.parent.mkdir(exist_ok=True,parents=True);p.write_text(expected,encoding="utf8")
    print(f"{'validated' if a.check else 'authored'} {len(out)} explicit content files")
if __name__=="__main__":main()
