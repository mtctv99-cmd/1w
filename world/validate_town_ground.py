"""Validate authored natural overlays, exact terrain/resource coordinates.
Rust validates same semantics/colliders; this catches malformed polygons and
unregistered visuals before generating stream chunks. No gameplay mock.
"""
import json, math, sys
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
t=json.loads((ROOT/"content/town.json").read_text())
d=t["design"];ps=d["ground_patches"]
assert len(ps)==len({p["id"] for p in ps}) and len(ps)>20
allowed={"grass","meadow","forest_floor","rocky_ground","riparian_grass","shrine_ground","packed_earth","stone_wear","water"}
def cross(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
def on(a,b,c):return abs(cross(a,b,c))<1e-8 and min(a[0],b[0])<=c[0]<=max(a[0],b[0]) and min(a[1],b[1])<=c[1]<=max(a[1],b[1])
def intersects(a,b,c,d):
 x,y,u,v=cross(a,b,c),cross(a,b,d),cross(c,d,a),cross(c,d,b)
 return (x*y<0 and u*v<0) or on(a,b,c) or on(a,b,d) or on(c,d,a) or on(c,d,b)
def contains(poly,x,y):
 inside=False
 for a,b in zip(poly,poly[1:]+poly[:1]):
  if on(a,b,(x,y)):return True
  if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
 return inside
for p in ps:
 x,y,w,h=p["bounds"];poly=p["surface_outline"]
 assert p["surface"] in allowed and len(poly)>=3
 assert 0<=x<x+w<=t["width"] and 0<=y<y+h<=t["height"]
 assert all(x<=a<=x+w and y<=b<=y+h for a,b in poly)
 assert all(math.isfinite(v) for q in poly for v in q)
 assert len(set(map(tuple,poly)))==len(poly)
 edges=list(zip(poly,poly[1:]+poly[:1]))
 for i,(a,b) in enumerate(edges):
  for j,(c,e) in enumerate(edges):
   if j<=i or j==i+1 or (i==0 and j==len(edges)-1):continue
   assert not intersects(a,b,c,e), ("self-intersect",p["id"],i,j)
 assert abs(sum(a[0]*b[1]-a[1]*b[0] for a,b in edges))/2>4
lots={p["id"]:p for p in d["lots"]}
for poi in t["pois"]:
 lot=lots.get(poi.get("habitat_lot_id"))
 if not lot:continue
 surface={"riparian_herbs":"riparian_grass","woodland_herbs":"forest_floor","rocky_outcrop":"rocky_ground"}.get(lot.get("habitat"))
 if surface:
  assert any(p["kind"]=="habitat" and p["surface"]==surface and contains(p["surface_outline"],poi["x"],poi["y"]) for p in ps)
  assert "surface" not in lot,"wild habitat must not look like cultivated plot"
 if lot.get("habitat")=="cultivated_herb_bed":assert lot["surface"]=="herbs"
for p in t["props"]:
 if p["id"].startswith("natural_"):
  assert (ROOT/"web/assets"/("prop-"+p["kind"]+".png")).is_file(),p
  assert not any(b["x"]<p["x"]<b["x"]+b["w"] and b["y"]+15<p["y"]<b["y"]+b["h"]+7 for b in t["buildings"]),("prop within building collider",p)
  assert not t["river"]["x"]<p["x"]<t["river"]["x"]+t["river"]["width"],("plant underwater",p)
if len(sys.argv)>1:
 orig=json.loads(Path(sys.argv[1]).read_text())
 for k in ("id","macro_position","width","height","river","spawn","buildings","pois","mobs"):
  assert orig[k]==t[k],("unchanged identity/geometry",k)
 assert orig["design"]["road_graph"]==d["road_graph"]
 assert orig["design"]["economy_sites"]==d["economy_sites"]
 for l in orig["design"]["lots"]:
  now=lots[l["id"]]
  for k in ("bounds","kind","habitat"):assert now.get(k)==l.get(k)
 print("PASS stable baseline: all building/POI/resource/gate/spawn/river/roads/economy coordinates")
print("PASS",len(ps),"simple authored local polygons, matching wild habitats, generated plant/rock assets and placement")
