"""Checks authored habitat/resource/actual job anchors and generated asset availability.
Rust additionally validates exact collider and runs real household/path tests.
"""
import json, math
from pathlib import Path
R=Path(__file__).resolve().parents[1]
town=json.loads((R/"content/town.json").read_text())
npcs=json.loads((R/"content/npcs.json").read_text())
design=town["design"];lots={l["id"]:l for l in design["lots"]}
props=town["props"];pois=[p for p in town["pois"] if p["kind"] in ("herb","ore")]
assert {p["id"] for p in pois}=={"herb_a","herb_b","herb_west_bank","ore_a","ore_b"}, "no fabricated player resource nodes"
def inside(l,x,y):
 a,b,w,h=l["bounds"];return a<=x<=a+w and b<=y<=b+h
def near(p,kind,r):
 return [v for v in props if v["kind"] in kind and math.hypot(p["x"]-v["x"],p["y"]-v["y"])<=r]
for p in pois:
 l=lots[p["habitat_lot_id"]];assert inside(l,p["x"],p["y"]),p
 assert (R/"web/assets"/("prop-"+p["kind"]+".png")).is_file()
 habitat=l["habitat"]
 if p["kind"]=="ore":
  assert l["kind"]=="ridge" and habitat=="rocky_outcrop"
  assert any(inside(l,v["x"],v["y"]) for v in near(p,{"rock"},48))
 elif habitat=="riparian_herbs":
  edges=[town["river"]["x"],town["river"]["x"]+town["river"]["width"]]
  assert min(abs(p["x"]-x) for x in edges)<48
 elif habitat=="woodland_herbs":
  assert near(p,{"tree","pine","bamboo"},56)
 else:
  assert habitat=="cultivated_herb_bed" and l["surface"]=="herbs"
 print("PASS",p["id"],"->",l["id"],habitat)
sites=design["economy_sites"];people={n["id"]:n for n in npcs}
crop=lots[sites["crop_lot_id"]];market=lots[sites["market_lot_id"]]
farmer=people[sites["farmer_id"]];cook=people[sites["cook_id"]]
assert farmer["life"]["job"]=="farmer" and cook["life"]["job"]=="cook"
assert inside(crop,*farmer["work"]["point"]) and inside(market,*farmer["market"]["point"]) and inside(market,*cook["work"]["point"])
assert crop["surface"]=="rice" and crop["bounds"][0]-(town["river"]["x"]+town["river"]["width"])<=80
for lot in lots.values():
 surface=lot.get("surface")
 if surface in ("rice","vegetables","herbs","orchard"):
  name="village-orchard-soil" if surface=="orchard" else "village-"+surface
  assert (R/"web/assets/village"/(name+".png")).is_file(),lot
assert not any(p["kind"] in ("wood","rice","vegetables") for p in town["pois"])
assert [town["spawn"],town["macro_position"]]==[[519,359],[6300,4100]]
assert next(p for p in town["pois"] if p["id"]=="world_gate")["target_spawn"]==[72,416]
print("PASS authored rice/cook/market delivery points, all resource and plot art, stable macro/spawn/gate IDs; no fake crop/wood harvest.")
