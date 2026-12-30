#!/usr/bin/env python3
"""Independent planned-grid checks. Passing does not activate a scene or certify Rust movement."""
from pathlib import Path
import argparse,json,math,hashlib,sys
P=argparse.ArgumentParser();P.add_argument("--plan",type=Path,required=True);P.add_argument("--candidate",type=Path,help="optional final activated release with actual content and seam");P.add_argument("--scene",type=Path,help="optional separate authored scene directory, no activation claim");A=P.parse_args()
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
check(all(math.isfinite(x+y) and 0<=x<=W and 0<=y<=H for x,y in poly),"water outline outside height grid")
grid_aligned=all(x%S==0 and y%S==0 for x,y in poly)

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
check(maxedge<=.001,"sampled waterline boundary not at constant datum")
# Continuous (not just point sampled) boundary height proof. Split every
# polygon edge at grid lines. Bilinear field restricted to each straight edge
# interval is a quadratic in normalized parameter; inspect interior extremum.
continuous_error=0.
for a,b in edges:
    dx=b[0]-a[0];dy=b[1]-a[1];splits={0.,1.}
    for start,delta,limit in [(a[0],dx,W),(a[1],dy,H)]:
        if abs(delta)>1e-12:
            for grid in range(0,limit+1,S):
                q=(grid-start)/delta
                if 0<q<1:splits.add(q)
    times=sorted(splits)
    for lo,hi in zip(times,times[1:]):
        val=lambda q:h(a[0]+dx*(lo+(hi-lo)*q),a[1]+dy*(lo+(hi-lo)*q))-lev
        f0,fm,f1=val(0),val(.5),val(1);qa=2*(f0+f1-2*fm);qb=f1-f0-qa
        vals=[f0,f1]
        if abs(qa)>1e-12:
            q=-qb/(2*qa)
            if 0<q<1:vals.append(val(q))
        continuous_error=max(continuous_error,max(map(abs,vals)))
check(continuous_error<=.001,"continuous bilinear waterline height not constant at datum")
# Cell-level proof: no thin off-grid wet/dry slivers missed by the 2px samples.
# Any boundary through an open cell must lie in an exact level shelf. For
# grid-aligned boundaries the wet cells may slope beneath water and dry
# adjacent cells may rise, since no cell is cut through its interior.
def crosses_open_cell(a,b,x0,y0,x1,y1):
    # Segment clipped to strictly inset rectangle. Edge touching outer grid
    # line does not classify both adjacent cells as mixed.
    eps=1e-7;lo,hi=0.,1.
    for v,d,near,far in [(a[0],b[0]-a[0],x0+eps,x1-eps),(a[1],b[1]-a[1],y0+eps,y1-eps)]:
        if abs(d)<1e-12:
            if not near<=v<=far:return False
        else:
            p,q=(near-v)/d,(far-v)/d;lo=max(lo,min(p,q));hi=min(hi,max(p,q))
            if lo>hi:return False
    return True
def distance_rect_segment(a,b,x0,y0,x1,y1):
    corners=[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
    if any(intersect(a,b,c,d) for c,d in zip(corners,corners[1:]+corners[:1])):return 0.
    def point_rect(p):
        return math.hypot(max(x0-p[0],0,p[0]-x1),max(y0-p[1],0,p[1]-y1))
    return min(point_rect(a),point_rect(b),*(segdist(x,y,a,b) for x,y in corners))
mixed=wet_cells=dry_cells=0
for j in range(NY-1):
    for i in range(NX-1):
        a,b=i*S,j*S;c,d=a+S,b+S;nodes=[h(x,y) for x,y in ((a,b),(c,b),(a,d),(c,d))]
        if any(crosses_open_cell(p,q,a,b,c,d) for p,q in edges):
            mixed+=1
            check(max(abs(z-lev) for z in nodes)<=.001,f"non-grid shoreline not supported by exact flat shelf cell {i},{j}")
        elif inside(a+S/2,b+S/2):
            wet_cells+=1;check(max(nodes)<=lev+.001,f"wet interior cell has high corner {i},{j}")
        elif min(distance_rect_segment(p,q,a,b,c,d) for p,q in edges)<S-.0001:
            dry_cells+=1;check(min(nodes)>=lev-.001,f"dry nearshore cell has submerged corner {i},{j}")
metrics["lake"]={"wet_samples":wet,"outside_shore_samples":nearshore,"max_boundary_height_error":maxedge,
 "grid_aligned_outline":grid_aligned,"continuous_waterline_error":continuous_error,"mixed_shelf_cells":mixed,
 "wet_cells_proven":wet_cells,"dry_nearshore_cells_proven":dry_cells}

def clip_box(poly,x0,y0,x1,y1):
    # Sutherland-Hodgman intersection with each grid cell. Retaining
    # boundary vertices tests both one-sided derivatives at every grid edge.
    for axis,edge,sign in [(0,x0,1),(0,x1,-1),(1,y0,1),(1,y1,-1)]:
        if not poly:return []
        new=[]
        for a,b in zip(poly,poly[1:]+poly[:1]):
            da=(a[axis]-edge)*sign;db=(b[axis]-edge)*sign
            if da>=-1e-9:new.append(a)
            if (da>=0)!=(db>=0):
                q=da/(da-db);new.append((a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q))
        poly=new
    return poly
def exact_road_grade(road):
    # Within one bilinear cell each partial derivative is affine in the
    # other coordinate. Norm is convex in (x,y); maximum on a convex clipped
    # rectangle occurs at a vertex. Unlike central differences, this gives
    # exact one-sided maxima at grid lines and detects narrow steep shoulders.
    best=best_long=0.;where=None;checks=0
    pts=road["points"];half=road["width_px"]/2
    for a,b in zip(pts,pts[1:]):
        L=math.dist(a,b);ux=(b[0]-a[0])/L;uy=(b[1]-a[1])/L;nx=-uy;ny=ux
        corners=[(p[0]+nx*sgn*half,p[1]+ny*sgn*half) for p,sgn in [(a,-1),(b,-1),(b,1),(a,1)]]
        minx,maxx=min(p[0] for p in corners),max(p[0] for p in corners)
        miny,maxy=min(p[1] for p in corners),max(p[1] for p in corners)
        for i in range(max(0,math.floor(minx/S)),min(NX-2,math.floor(maxx/S))+1):
            for j in range(max(0,math.floor(miny/S)),min(NY-2,math.floor(maxy/S))+1):
                clipped=clip_box(corners,i*S,j*S,(i+1)*S,(j+1)*S)
                if not clipped:continue
                m,n=G[j*NX+i:j*NX+i+2];p,q=G[(j+1)*NX+i:(j+1)*NX+i+2]
                for x,y in clipped:
                    u=(x-i*S)/S;v=(y-j*S)/S
                    gx=((n-m)*(1-v)+(q-p)*v)/S;gy=((p-m)*(1-u)+(q-n)*u)/S
                    grade=math.hypot(gx,gy);checks+=1
                    if grade>best:best=grade;where=[round(x,6),round(y,6),i,j]
                    best_long=max(best_long,abs(gx*ux+gy*uy))
    return best,best_long,where,checks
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
    analytical,analytical_long,where,vertices=exact_road_grade(road)
    check(analytical<=.35+1e-6,"road "+road["id"]+" exact full-width gradient > .35 at "+str(where))
    check(analytical_long<=.35+1e-6,"road "+road["id"]+" exact full-width longitudinal > .35")
    metrics[road["id"]]={"max_longitudinal_grade":round(maxlong,6),"max_gradient_norm":round(maxslope,6),"max_footprint_grade":round(max_footprint,6),"samples":samples,
       "exact_full_width_gradient":round(analytical,8),"exact_full_width_longitudinal":round(analytical_long,8),"maximum_at_xy_cell":where,"clipped_cell_vertices_checked":vertices}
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
def inspect_scene(C):
    """Independent full-road-width placement checks against actual file.
    This is geometric QA, not a substitute for actual Rust movement tests.
    """
    content=C/"content"
    w=json.loads((content/"tay_lo.json").read_text())
    check(w.get("elevation")==E,"actual scene grid differs from independently audited current plan")
    check((w["width"],w["height"])==(W,H),"scene dimensions differ from plan")
    def colliders(z,x,y,allow_edge=False):
        radius=5
        if not allow_edge and not(radius<=x<=z["width"]-radius and radius<=y<=z["height"]-radius):return ["boundary"]
        if z.get("interior"):
            a,b,c,d=z["interior"]["floor_bounds"]
            if not(a+radius<=x<=a+c-radius and b+radius<=y<=b+d-radius):return ["interior_floor"]
        result=[]
        if z.get("elevation") and (inside(x,y) or edge_dist(x,y)<=radius):result.append("lake")
        r=z["river"]
        if x+radius>r["x"] and x-radius<r["x"]+r["width"] and not any(y-radius>a and y+radius<b for a,b in r["bridges"]):result.append("river")
        for b in z["buildings"]:
            if x+radius>b["x"]+5 and x-radius<b["x"]+b["w"]-5 and y+radius>b["y"]+20 and y-radius<b["y"]+b["h"]+2:result.append(b["id"])
        for i,(a,b) in enumerate(z.get("trees",[])):
            if math.hypot(x-a,y-b-9)<9:result.append("tree_"+str(i))
        for p in z["props"]:
            if p.get("block_size") is not None:
                a,b=p["block_size"]
                if abs(x-p["x"])<a/2+radius and abs(y-p["y"])<b/2+radius:result.append(p["id"])
            elif p["radius"]>0 and math.hypot(x-p["x"],y-p["y"])<p["radius"]+3:result.append(p["id"])
        return result
    bad=[];count=0;center_bad=[];shoulder_bad=[]
    for road in roads:
        rid=road["id"]
        for a,b in zip(road["points"],road["points"][1:]):
            L=math.dist(a,b);n=max(1,math.ceil(L/2));ux=(b[0]-a[0])/L;uy=(b[1]-a[1])/L
            radius=max(0,int(road["width_px"]/2)-5)
            offsets=sorted(set(range(-radius,radius+1,2))|{0,-radius,radius})
            for i in range(n+1):
                cx=a[0]+(b[0]-a[0])*i/n;cy=a[1]+(b[1]-a[1])*i/n
                for k in offsets:
                    x=cx-uy*k;y=cy+ux*k
                    # Permit only exact joined east seam overlap within the
                    # legal centre corridor. Every other boundary is closed.
                    lo,hi=D["east_seam"]["local_corridor_y"];edge=x>=W-5 and lo+5<=y<=hi-5
                    trouble=colliders(w,x,y,edge);count+=1
                    if trouble:
                        entry={"road":rid,"offset":k,"point":[round(x,2),round(y,2)],"colliders":trouble}
                        bad.append(entry);(center_bad if k==0 else shoulder_bad).append(entry)
    check(not center_bad,f"actual scene road centre blocked at {len(center_bad)} samples")
    check(not shoulder_bad,f"actual scene usable road width blocked at {len(shoulder_bad)} samples")
    check(not colliders(w,*w["spawn"]),"western spawn physically blocked")
    poi={p["id"]:p for p in w["pois"]}
    for p in w["pois"]:
        if p["kind"] in ("door","gate","herb","ore"):
            check(not colliders(w,p["x"],p["y"]),f"blocked physical POI {p['id']}")
    room_count=0
    for p in w["pois"]:
        if p["kind"]!="door":continue
        z=json.loads((content/(p["target_world"]+".json")).read_text())
        check(not colliders(z,*p["target_spawn"]),"interior entry blocked "+p["id"])
        exits=[q for q in z["pois"] if q.get("target_world")==w["id"]]
        check(len(exits)==1,"room must have exact one exterior return "+z["id"])
        for q in exits:
            check(not colliders(w,*q["target_spawn"]),"exterior return blocked "+q["id"])
            check(not colliders(z,q["x"],q["y"]),"interior exit blocked "+q["id"])
        room_count+=1
    town=json.loads((content/"town.json").read_text());west=next((p for p in town["pois"] if p.get("target_world")==w["id"]),None)
    check(west is not None,"town lacks reciprocal west gate")
    if west:
        check(not colliders(w,*west["target_spawn"]),"West entry target blocked")
        back=next((p for p in poi.values() if p.get("target_world")==town["id"]),None)
        check(back is not None and not colliders(town,*back["target_spawn"]),"town return target blocked")
    lo,hi=D["east_seam"]["global_corridor_y"]
    for gy in range(lo+5,hi-5+1):
        check(all(not colliders(town,dx,gy,True) for dx in [0,2.5,5]),"town western seam footprint blocked")
    metrics["scene"]={"road_samples":count,"center_blocked":len(center_bad),"shoulder_blocked":len(shoulder_bad),"first_blockers":bad[:15],"interior_pairs":room_count,"props":len(w["props"])}
if A.scene:inspect_scene(A.scene.resolve())
if A.candidate:
    C=A.candidate.resolve();cat=json.loads((C/"world/catalog.json").read_text())
    zone=next((z for z in cat["zones"] if z["id"]==D["zone_id"] and z["status"]=="active"),None)
    check(zone is not None,"west road not active")
    if zone:
        inspect_scene(C)
        w=json.loads((C/"content"/zone["content_file"]).read_text());check(w.get("elevation")==E,"runtime local grid differs from independently audited authored grid")
        check(zone.get("exterior_origin_px")==D["origin_px"],"active west origin differs from plan")
print(json.dumps({"result":"REJECT" if errors else "PLANNED_GRID_PASS_NOT_RUNTIME_CERTIFICATION","metrics":metrics,"errors":sorted(set(errors))},indent=2))
sys.exit(1 if errors else 0)
