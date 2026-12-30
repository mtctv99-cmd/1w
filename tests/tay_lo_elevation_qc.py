#!/usr/bin/env python3
"""Independent planned-grid checks. Passing does not activate a scene or certify Rust movement."""
from pathlib import Path
import argparse,json,math,hashlib,sys
P=argparse.ArgumentParser();P.add_argument("--plan",type=Path,required=True);P.add_argument("--candidate",type=Path,help="optional final activated release with actual content and seam");A=P.parse_args()
R=A.plan.resolve();D=json.loads((R/"world/geography/tay_lo-elevation-design.json").read_text());E=json.loads((R/"world/geography/tay_lo-elevation.json").read_text());Q=json.loads((R/"world/geography/expansion-plan.json").read_text())
errors=[];metrics={}
def check(x,msg):
    if not x:errors.append(msg)
for p,h in Q["source_sha256"].items():check(hashlib.sha256((R/p).read_bytes()).hexdigest()==h,"source hash "+p)
W,H=D["size_px"];S=E["spacing_px"];NX,NY=E["columns"],E["rows"];G=E["heights_px"]
check(E["datum"]==D["datum"]=="sea_level_v1","local datum mismatch")
check(NX==W//S+1 and NY==H//S+1 and len(G)==NX*NY,"closed edge grid samples")
check(all(math.isfinite(z) and z>=0 for z in G),"invalid height field")
def h(x,y):
    if not(0<=x<=W and 0<=y<=H):raise ValueError("outside grid")
    i=min(NX-2,int(x//S));j=min(NY-2,int(y//S));u=(x-i*S)/S;v=(y-j*S)/S
    a,b=G[j*NX+i:j*NX+i+2];c,d=G[(j+1)*NX+i:(j+1)*NX+i+2]
    return (1-v)*((1-u)*a+u*b)+v*((1-u)*c+u*d)
poly=D["lake"]["outline"];lev=D["lake"]["level_px"]
check(len(poly)==len({tuple(p) for p in poly}),"duplicate water outline vertex")
check(all(x%S==0 and y%S==0 and 0<=x<=W and 0<=y<=H for x,y in poly),"water grid alignment")
def orient(a,b,c):return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
def intersect(a,b,c,d):
    if not(max(min(a[0],b[0]),min(c[0],d[0]))<=min(max(a[0],b[0]),max(c[0],d[0])) and max(min(a[1],b[1]),min(c[1],d[1]))<=min(max(a[1],b[1]),max(c[1],d[1]))):return False
    return orient(a,b,c)*orient(a,b,d)<=0 and orient(c,d,a)*orient(c,d,b)<=0
edges=list(zip(poly,poly[1:]+poly[:1]))
for i,(a,b) in enumerate(edges):
    for j,(c,d) in enumerate(edges):
        if j<=i or j==i+1 or (i==0 and j==len(edges)-1):continue
        check(not intersect(a,b,c,d),"lake outline self-intersection")

def inside(x,y):
    return sum((a[1]>y)!=(b[1]>y) and x<a[0]+(b[0]-a[0])*(y-a[1])/(b[1]-a[1]) for a,b in zip(poly,poly[1:]+poly[:1]))%2==1
def segdist(x,y,a,b):
    dx=b[0]-a[0];dy=b[1]-a[1];q=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-a[0]-q*dx,y-a[1]-q*dy)
def edge_dist(x,y):return min(segdist(x,y,a,b) for a,b in zip(poly,poly[1:]+poly[:1]))
# Qualify only local lake; never infer ocean/macro basin from relief value.
check(E["water"]==[{k:D["lake"][k] for k in ("id","name","level_px","outline")}],"water shape drift")
wet=0;badwet=0;badrim=0;nearshore=0
for y in range(1,H,2):
    for x in range(1,W,2):
        if inside(x,y):
            wet+=1
            if h(x,y)>lev+1e-6:badwet+=1
        elif 0<edge_dist(x,y)<S:
            nearshore+=1
            if h(x,y)<lev-1e-6:badrim+=1
check(badwet==0,f"{badwet} submerged interior points above water")
check(badrim==0,f"{badrim} shoreline-adjacent dry points below lake surface")
maxedge=max(abs(h(x,y)-lev) for a,b in zip(poly,poly[1:]+poly[:1]) for x,y in [(a[0]+(b[0]-a[0])*t/max(1,math.ceil(math.dist(a,b))),a[1]+(b[1]-a[1])*t/max(1,math.ceil(math.dist(a,b)))) for t in range(math.ceil(math.dist(a,b))+1)])
check(maxedge<=1e-6,"waterline boundary not at constant datum")
metrics["lake"]={"wet_samples":wet,"outside_shore_samples":nearshore,"max_boundary_height_error":maxedge}
roads=[D["road"]]+D["road_branches"]
for road in roads:
    maxlong=0.;maxslope=0.;max_footprint=0.;samples=0
    pts=road["points"];width=road["width_px"]
    for a,b in zip(pts,pts[1:]):
        length=math.dist(a,b);n=max(1,math.ceil(length/2));ux=(b[0]-a[0])/length;uy=(b[1]-a[1])/length
        for q in range(n+1):
            x=a[0]+(b[0]-a[0])*q/n;y=a[1]+(b[1]-a[1])*q/n
            # Actual corridor cross-section; test longitudinal grade on the
            # centre + offsets traversable by a radius-5 player.
            for offset in range(-max(0,int(width/2)-5),max(0,int(width/2)-5)+1,2):
                xx=x-uy*offset;yy=y+ux*offset
                if not(1<=xx<=W-1 and 1<=yy<=H-1):continue
                gx=(h(xx+1,yy)-h(xx-1,yy))/2;gy=(h(xx,yy+1)-h(xx,yy-1))/2
                maxlong=max(maxlong,abs(gx*ux+gy*uy));maxslope=max(maxslope,math.hypot(gx,gy));samples+=1
                for dx,dy in [(0,0)]+[(5*math.cos(i*math.pi/4),5*math.sin(i*math.pi/4)) for i in range(8)]:
                    fx,fy=xx+dx,yy+dy
                    if 1<=fx<=W-1 and 1<=fy<=H-1:
                        gxx=(h(fx+1,fy)-h(fx-1,fy))/2;gyy=(h(fx,fy+1)-h(fx,fy-1))/2
                        max_footprint=max(max_footprint,math.hypot(gxx,gyy))

                check(not inside(xx,yy) and edge_dist(xx,yy)>5,"water overlap in road "+road["id"])
    check(maxlong<=.35+1e-6,"road "+road["id"]+" exceeds .35 grade across usable width")
    check(maxslope<=.5+1e-6,"road "+road["id"]+" exceeds horse grade .5 across usable width")
    check(max_footprint<=.5+1e-6,"road "+road["id"]+" insufficient whole player footprint for horse")
    metrics[road["id"]]={"max_longitudinal_grade":round(maxlong,6),"max_gradient_norm":round(maxslope,6),"max_footprint_grade":round(max_footprint,6),"samples":samples}
for terrace in ("temple_terrace","lodging_terrace"):
    t=D[terrace];x,y,w,d=t["building_bounds"];z=t["height_px"]
    err=max(abs(h(i,j)-z) for i in range(x,x+w+1) for j in range(y,y+d+1))
    check(err<=.001,"nonflat building foundation "+terrace)
    check(not inside(*t["entrance_px"]) and abs(h(*t["entrance_px"])-z)<=.001,"door ground support mismatch "+terrace)
    metrics[terrace]={"foundation_max_height_error":err,"door_height":h(*t["entrance_px"])}
x0,x1=D["east_seam"]["flat_strip_px"];max_err=max(abs(h(x,y)-D["east_seam"]["height_px"]) for x in range(x0,x1+1,4) for y in range(0,H+1,4))
check(max_err<1e-9,"east flat strip not exact")
check(D["origin_px"][0]+W==D["east_seam"]["global_seam_x"] and [v+D["origin_px"][1] for v in D["east_seam"]["local_corridor_y"]]==D["east_seam"]["global_corridor_y"],"east seam transform drift")
metrics["seam"]={"flat_strip_error":max_err,"local_corridor":D["east_seam"]["local_corridor_y"]}
if A.candidate:
    C=A.candidate.resolve();cat=json.loads((C/"world/catalog.json").read_text())
    zone=next((z for z in cat["zones"] if z["id"]==D["zone_id"] and z["status"]=="active"),None)
    check(zone is not None,"west road not active")
    if zone:
        w=json.loads((C/"content"/zone["content_file"]).read_text());check(w.get("elevation")==E,"runtime local grid differs from independently audited authored grid")
        check(zone.get("exterior_origin_px")==D["origin_px"],"active west origin differs from plan")
print(json.dumps({"result":"REJECT" if errors else "PLANNED_GRID_PASS_NOT_RUNTIME_CERTIFICATION","metrics":metrics,"errors":sorted(set(errors))},indent=2))
sys.exit(1 if errors else 0)
