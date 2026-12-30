"""Deterministic authored fictional master relief; not survey or game terrain."""
from pathlib import Path
import argparse, hashlib, heapq, json, math
from geometry import intersections, point_json, spans
from fractions import Fraction
ROOT=Path(__file__).resolve().parent.parent.parent
def load(p):return json.loads((ROOT/p).read_text())
def digest(p):return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
W=load('world/world-layout.json');D=load('world/geography/master_design.json');L=load('world/geography/layers.json')
STEP=D['cell_size_macro'];NX=12000//STEP;NY=8000//STEP
POLYS=[W['continent']['coastline']]+[i['polygon'] for i in W['islands']]
LOC={p['id']:p for p in W['locations']}
def edges(p,closed=False):return zip(p,p[1:]+([p[0]] if closed else []))
def inside(x,y,p):
    if any((b[0]-a[0])*(y-a[1])==(b[1]-a[1])*(x-a[0]) and min(a[0],b[0])<=x<=max(a[0],b[0]) and min(a[1],b[1])<=y<=max(a[1],b[1]) for a,b in edges(p,True)):return False
    return sum((a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0] for a,b in edges(p,True))%2==1
def project(x,y,a,b):
    dx=b[0]-a[0];dy=b[1]-a[1]
    t=max(0,min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(x-a[0]-t*dx,y-a[1]-t*dy),t
def distance(x,y,p,closed=False):return min(project(x,y,a,b)[0] for a,b in edges(p,closed))
def river_controls(r):
    values=D['river_controls'][r['id']][:];points=[p[:] for p in r['points']]
    receiver=next(a['receiver'] for a in L['hydrology']['rivers'] if a['id']==r['id'])
    # Thiên Hà canonical final vertex is offshore. Author zero at exact shoreline,
    # retaining the offshore canonical segment but excluding it from land relief.
    if receiver['kind']=='marine_unassigned' and receiver['shore_intersections_exact']:
        shore=receiver['shore_intersections_exact'][-1]
        if shore!=points[-1]:
            points[-1]=shore
    return points,values,receiver
RIVER_PROFILES={r['id']:([[float(Fraction(v)) for v in p] for p in river_controls(r)[0]],river_controls(r)[1]) for r in W['rivers']}
def profile(x,y):
    land=next((p for p in POLYS if inside(x,y,p)),None)
    if land is None:return (None,None)
    coast=distance(x,y,land,True)
    # Sea level is a relief control, not a local gameplay altitude.
    h=30+min(210,coast*.16)
    for r in W['mountain_ranges']:
        c=D['ridge_controls'][r['id']];d=distance(x,y,r['points'])
        h=max(h,30+(c['peak']-30)*math.exp(-((d/c['width'])**2)))
    # Broad authored secondary landforms, not new canonical range anchors.
    h+=sum(c["relief_delta"]*math.exp(-(((x-c["center"][0])/c["radius"][0])**2+((y-c["center"][1])/c["radius"][1])**2)) for c in D["landform_controls"])
    md=1e9
    for r in W['rivers']:
        points,elevations=RIVER_PROFILES[r['id']]
        for i,(a,b) in enumerate(edges(points)):
            d,t=project(x,y,a,b);v=elevations[i]*(1-t)+elevations[i+1]*t
            # Exact river control profiles retain precedence; approximate grid
            # captures a valley envelope at sample centers, not channel depth.
            if d<md:md=d
            if d<320:
                blend=math.exp(-((d/155)**2))
                h=h*(1-blend)+v*blend
    h=min(h, max(1,coast*2.2));h=max(1,min(1000,round(h)))
    reg=next((r['id'] for r in W['regions'] if r['id']!='dong_hai' and inside(x,y,r['polygon'])),'dong_hai')
    if h>=800 or (reg=='bac_han' and h>=450):bio='snow'
    elif h>=650:bio='alpine'
    elif reg=='tay_hoang':bio='dry_steppe' if md<300 or h>=420 else 'desert'
    elif md<120 and h<420:bio='riparian'
    elif coast<110:bio='coastal'
    elif reg=='nam_moc':bio='wet_forest' if md<450 or h>=170 else 'meadow'
    elif reg in ('dong_vuc','dong_hai'):bio='forest' if h>=180 or md<450 else 'meadow'
    elif reg=='bac_han':bio='cold_steppe'
    elif h>=360:bio='forest'
    else:bio='meadow'
    return h,bio
BIOMES=['water','coastal','snow','alpine','dry_steppe','desert','riparian','wet_forest','forest','cold_steppe','meadow']
grid=[profile((i%NX+.5)*STEP,(i//NX+.5)*STEP) for i in range(NX*NY)]
height=[-1 if h is None else h for h,b in grid];biome=[0 if b is None else BIOMES.index(b) for h,b in grid]
def xy(i):return (int((i%NX+.5)*STEP),int((i//NX+.5)*STEP))
def nearest(p):return min((i for i,h in enumerate(height) if h>=0), key=lambda i:(math.dist(xy(i),p),i))
def road(a,b):
    start=nearest(a);goal=nearest(b);q=[(0,0,start)];cost={start:0};prev={}
    while q:
        _,g,i=heapq.heappop(q)
        if g!=cost[i]:continue
        if i==goal:break
        x=i%NX;y=i//NX
        for dx,dy in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(1,-1),(-1,1),(-1,-1)):
            xx=x+dx;yy=y+dy
            if not(0<=xx<NX and 0<=yy<NY):continue
            j=yy*NX+xx
            if height[j]<0:continue
            if dx and dy and (height[y*NX+xx]<0 or height[yy*NX+x]<0):continue
            d=math.hypot(dx,dy)*STEP;grade=abs(height[j]-height[i])/d
            if grade>D['route_policy']['road_grade_limit_index_per_macro']:continue
            # Strong penalty for relief and steep edges, not an engineered road.
            ng=g+d*(1+grade*3+height[j]/900)
            if ng<cost.get(j,1e99):
                cost[j]=ng;prev[j]=i;heapq.heappush(q,(ng+math.dist(xy(j),xy(goal)),ng,j))
    if goal not in cost:return None
    p=[goal]
    while p[-1]!=start:p.append(prev[p[-1]])
    return [list(a)]+[list(xy(i)) for i in reversed(p)]+[list(b)]
def drainage():
    """Priority-flood diagnostic catchments. River channel samples/outside
    coastline are terminals. Fill is an explicit proxy for unresolved sinks;
    no survey or gameplay claim, no change to authored relief grid."""
    seeds={};labels=['sea_or_no_data','coastal_drain']+[r['id'] for r in W['rivers']]
    def neighbors(i):
        x=i%NX;y=i//NX
        return [yy*NX+xx for dx,dy in ((1,0),(-1,0),(0,1),(0,-1)) if 0<=(xx:=x+dx)<NX and 0<=(yy:=y+dy)<NY]
    for i,h in enumerate(height):
        if h<0:continue
        x,y=xy(i)
        distances=[distance(x,y,RIVER_PROFILES[r['id']][0]) for r in W['rivers']]
        near=min(range(len(distances)),key=lambda j:distances[j])
        if distances[near]<=STEP*.72:seeds[i]=near+2
        elif any(height[j]<0 for j in neighbors(i)):seeds[i]=1
    q=[];receiver=[-2]*len(height);basin=[0]*len(height);spill=[-1]*len(height)
    for i,label in seeds.items():
        receiver[i]=-1;basin[i]=label;spill[i]=height[i];heapq.heappush(q,(spill[i],i))
    while q:
        level,i=heapq.heappop(q)
        for j in neighbors(i):
            if height[j]<0 or receiver[j]!=-2:continue
            receiver[j]=i;basin[j]=basin[i];spill[j]=max(level,height[j]);heapq.heappush(q,(spill[j],j))
    assert all(h<0 or receiver[i]!=-2 for i,h in enumerate(height))
    return {'status':'diagnostic_priority_flood_catchment_not_survey','legend':labels,'catchments':basin,'receiver_cell':receiver,'filled_relief':spill,'filled_cell_count':sum(h>=0 and spill[i]>h for i,h in enumerate(height)),'max_fill':max(spill[i]-h for i,h in enumerate(height))}
def build():
    routes=[];seen=set()
    for seq in W['proposed_trade_routes']:
        for a,b in zip(seq,seq[1:]):
            if (a,b) in seen:continue
            seen.add((a,b));p=[LOC[a]['world_position'],LOC[b]['world_position']]
            mode='marine_corridor' if 'sea' in spans(p,POLYS) else 'land_corridor'
            if mode=='land_corridor':
                p=road(*p)
                if not p or 'sea' in spans(p,POLYS):
                    mode='unresolved_land_alignment';p=[LOC[a]['world_position'],LOC[b]['world_position']]
            events=[]
            if mode=='land_corridor':
                for r in W['rivers']:
                    for pt in intersections(p,r['points']):
                        events.append({'river_id':r['id'],'position_exact':point_json(pt),'status':'unresolved_crossing'})
                for r in W['mountain_ranges']:
                    for pt in intersections(p,r['points']):
                        events.append({'ridge_id':r['id'],'position_exact':point_json(pt),'status':'unresolved_pass_or_alignment'})
            routes.append({'id':a+'__'+b,'from':a,'to':b,'mode':mode,'points':p,'events':events,'playable':False})
    return {'schema_version':2,'revision':D['revision'],'status':D['status'],'source_sha256':{p:digest(p) for p in ('world/world-layout.json','world/geography/master_design.json','world/geography/layers.json')},'bounds':[0,0,12000,8000],'cell_size_macro':STEP,'width':NX,'height':NY,'sample_centers':True,'relief_unit':D['unit'],'sea_no_data':-1,'heights':height,'biome_legend':BIOMES,'biomes':biome,'rivers':[{'id':r['id'],'points':r['points'],'profile_points_exact':river_controls(r)[0],'relief':river_controls(r)[1],'receiver':river_controls(r)[2]} for r in W['rivers']],'routes':routes,'drainage':drainage(),'hierarchy':L['hierarchy'],'local_alignment':L['local_detail']['seam_audit'],'macro_to_gameplay_scale':None,'new_playable_zones':[]}
if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--check',action='store_true');a=parser.parse_args()
    p=ROOT/'world/geography/master.json';out=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n'
    if a.check:assert p.read_text()==out,'master stale'
    else:p.write_text(out)
    print('master',NX,NY,sum(h>=0 for h in height),'land cells',len(out),'chars')
