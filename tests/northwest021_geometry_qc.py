#!/usr/bin/env python3
"""Read-only, independent NW 0.21 geography / actual content gate.
Plan-only PASS means authored height/route is consistent, NOT runtime availability.
Candidate PASS means still no browser/engine certification; run actual E2E and world_qc_gate.
"""
import argparse, hashlib,json,math,sys
from pathlib import Path
p=argparse.ArgumentParser()
p.add_argument('--previous',type=Path,required=True)
p.add_argument('--plan',type=Path,required=True)
p.add_argument('--candidate',type=Path)
p.add_argument('--layout',type=Path,help='independent authored layout preflight (still not active)')
a=p.parse_args()
OLD=a.previous.resolve(); PLAN=a.plan.resolve(); C=a.candidate.resolve() if a.candidate else None
D=json.loads((PLAN/'world/geography/tay_bac_lo-elevation-design.json').read_text())
E=json.loads((PLAN/'world/geography/tay_bac_lo-elevation.json').read_text())
W,H=D['size_px']; S=E['spacing_px']; NX=E['columns'];NY=E['rows'];G=E['heights_px']
west=json.loads((OLD/'content/tay_lo.json').read_text()); OE=west['elevation']
ERR=[]; M={}
def check(ok,error):
 if not ok: ERR.append(error)
def read(r,q): return json.loads((r/q).read_text())
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def interp(e,x,y):
 nx,ny,s=e['columns'],e['rows'],e['spacing_px'];g=e['heights_px']; x=max(0,min(nx-1,x/s));y=max(0,min(ny-1,y/s))
 i=min(nx-2,int(x));j=min(ny-2,int(y));u=x-i;v=y-j
 a,b=g[j*nx+i:j*nx+i+2];c,d=g[(j+1)*nx+i:(j+1)*nx+i+2]
 return (1-v)*(a*(1-u)+b*u)+v*(c*(1-u)+d*u)
def grad(e,x,y,i=None,j=None):
 nx,ny,s=e['columns'],e['rows'],e['spacing_px'];g=e['heights_px']; x=max(0,min(nx-1,x/s));y=max(0,min(ny-1,y/s))
 i=min(nx-2,int(x)) if i is None else i;j=min(ny-2,int(y)) if j is None else j;u=x-i;v=y-j
 a,b=g[j*nx+i:j*nx+i+2];c,d=g[(j+1)*nx+i:(j+1)*nx+i+2]
 return ((b-a)*(1-v)+(d-c)*v)/s,((c-a)*(1-u)+(d-b)*u)/s
def clip(poly,x0,y0,x1,y1):
 for ax,edge,sign in [(0,x0,1),(0,x1,-1),(1,y0,1),(1,y1,-1)]:
  if not poly:return []
  nxt=[]
  for a,b in zip(poly,poly[1:]+poly[:1]):
   da=(a[ax]-edge)*sign;db=(b[ax]-edge)*sign
   if da>=-1e-9:nxt.append(a)
   if (da>=0)!=(db>=0):
    t=da/(da-db);nxt.append((a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t))
  poly=nxt
 return poly
def exact_max(poly, direction):
 # Bilinear partials affine in coordinate; norm is convex on the clipped
 # convex polygon, so its maximum is at a vertex. Sample both one-sided derivatives.
 best=long=0.; count=0
 for i in range(max(0,int(min(x for x,y in poly)//S)-1),min(NX-2,int(max(x for x,y in poly)//S))+1):
  for j in range(max(0,int(min(y for x,y in poly)//S)-1),min(NY-2,int(max(y for x,y in poly)//S))+1):
   for x,y in clip(poly,i*S,j*S,(i+1)*S,(j+1)*S):
    gx,gy=grad(E,x,y,i,j);best=max(best,math.hypot(gx,gy));long=max(long,abs(gx*direction[0]+gy*direction[1]));count+=1
 return best,long,count
check(D['zone_id']=='thanh_khe_tay_bac_lo' and D['origin_px']==[-2304,-135] and (W,H)==(1024,832),"scope/extent drift")
check(D['space_id']=='thanh_khe_exterior' and D['parent_location_id']=='thanh_khe_thon' and D['macro_to_local_scale'] is None,"invalid macro parent/scale")
check(D['target_location_id_planned']=='thanh_ha' and D['target_macro_position_planned']==[6100,3940],"future anchor moved")
check(D['datum']==E['datum']==OE['datum']=='sea_level_v1' and S==32 and NX==33 and NY==27 and len(G)==NX*NY,"closed grid dimensions/datum mismatch")
check(all(isinstance(z,(float,int)) and math.isfinite(z) and z>=0 for z in G),"invalid height values")
# Exact matching at all edge nodes implies identical bilinear edge along all y.
edge=[G[j*NX+NX-1] for j in range(NY)]; oldedge=OE['heights_px'][::OE['columns']]
check(edge==oldedge,"east-edge all 27 heights not identical to existing west-edge")
edgeerr=max(abs(interp(E,W,y)-interp(OE,0,y)) for y in range(H+1))
check(edgeerr<1e-8,"east-edge 833 continuous ordinate samples differ")
seam=D['east_seam'];check(seam['global_seam_x']==-1280 and seam['global_corridor_y']==[74,104] and seam['local_corridor_y']==[209,239],"seam corridor drift")
check(D['origin_px'][0]+W==seam['global_seam_x'] and [v+D['origin_px'][1] for v in seam['local_corridor_y']]==seam['global_corridor_y'],"seam transform mismatch")
check(E['water']==[] and D['water']['outline']==[] and D['water']['policy']=='DRY_LOCAL_LAND_NO_WATER_AUTHORITY',"unsupported water claim")
check(all(D['future_boundary'][k]=='closed' for k in ('west','north','south')) and D['future_boundary']['settlement_status']=='Thanh Hà Trấn planned_unbuilt',"opened future boundary")
M['edge']={'exact_nodes':len(edge),'continuous_samples':H+1,'max_abs_error':edgeerr,'corridor_height_range':[min(interp(E,W,y) for y in range(209,240)),max(interp(E,W,y) for y in range(209,240))]}
road_metrics={}
# Rectangular full-width + radius-five safety shoulder per segment; cover its joints
# with conservative AABB at each vertex (the disc is contained in that box).
for r in D['roads']:
 pts=r['points']; half=r['width_px']/2; maxgrade=maxlong=0.;samples=0; qcount=0
 check(r['width_px']>=20 and r['max_grade']<=.35 and all(0<=x<=W and 0<=y<=H for x,y in pts),"invalid road documentation "+r['id'])
 for a0,b0 in zip(pts,pts[1:]):
  l=math.dist(a0,b0);ux=(b0[0]-a0[0])/l;uy=(b0[1]-a0[1])/l
  # Extra body radius is deliberately conservative vs actual road edge.
  hw=half+5
  corners=[(x-uy*sg*hw,y+ux*sg*hw) for (x,y),sg in [(a0,-1),(b0,-1),(b0,1),(a0,1)]]
  m,n,k=exact_max(corners,(ux,uy));maxgrade=max(maxgrade,m);maxlong=max(maxlong,n);qcount+=k
 for x,y in pts:
  m,n,k=exact_max([(x-half,y-half),(x+half,y-half),(x+half,y+half),(x-half,y+half)],(1,0));maxgrade=max(maxgrade,m);qcount+=k
 check(maxgrade<=.35000001,"exact road envelope exceeds .35 "+r['id']+" "+str(maxgrade))
 road_metrics[r['id']]={'width_px':r['width_px'],'max_analytic_gradient':maxgrade,'max_analytic_longitudinal':maxlong,'clipped_vertices':qcount}
M['roads']=road_metrics
t=D['service_terrace'];x,y,bw,bh=t['flat_bounds'];z=t['height_px']
terrace_max=max(abs(interp(E,u,v)-z) for u in range(x,x+bw+1) for v in range(y,y+bh+1))
check(terrace_max<1e-8,'actual flat terrace height mismatch')
M['terrace']={'full_1px_samples':(bw+1)*(bh+1),'max_abs_error':terrace_max, 'entrance_height':interp(E,*t['entrance_px'])}
if C:
 oldcat=read(OLD,'world/catalog.json');cat=read(C,'world/catalog.json')
 wz={z['id']:z for z in cat['zones']};oldz={z['id']:z for z in oldcat['zones']}
 check(all(wz.get(i)==o for i,o in oldz.items()),'existing catalog zones changed')
 new=wz.get(D['zone_id'],{}); check(new.get('status')=='active' and new.get('space_id')==D['space_id'] and new.get('exterior_origin_px')==D['origin_px'] and new.get('location_id') is None and new.get('parent_location_id')=='thanh_khe_thon' and new.get('macro_visibility')=='parent_only','new zone not parent-only')
 check(cat.get('countries')==oldcat.get('countries') and cat.get('geography_sha256')==oldcat.get('geography_sha256'),'macro/countries changed')
 check(all(l in cat['links'] for l in oldcat['links']),'prior links changed')
 added=[l for l in cat['links'] if l not in oldcat['links']]
 walk_links=[l for l in added if l.get('travel_mode')=='walk_seam'];check(len(walk_links)==1,'exactly one new walk seam')
 if walk_links:
  l=walk_links[0];check(l['global_seam_x']==-1280 and l['corridor_y']==[74,104] and l['status']=='active' and {(k['zone_id'],k['poi_id']) for k in l['ends']}=={(D['zone_id'],seam['new_gate']),('thanh_khe_tay_lo',seam['old_gate'])},'new seam metadata mismatch')
 check(all(z['status']!='active' or z.get('location_id')!='thanh_ha' for z in cat['zones']),'future real town falsely active')
 # All prior authored content except West exact bytes. New West may only append
 # one road rectangle and one gate; do not move any persistent IDs/positions.
 for f in (OLD/'content').rglob('*.json'):
  rel=f.relative_to(OLD)
  if rel.as_posix() in ('content/tay_lo.json','content/world-catalog.json','content/npcs.json','content/households.json'):continue
  check((C/rel).is_file() and sha(f)==sha(C/rel),'prior content changed: '+str(rel))
 for name in ('npcs.json','households.json'):
  prior=read(OLD,'content/'+name); current=read(C,'content/'+name)
  check(current[:len(prior)]==prior and len(current)==len(prior)+1,'old '+name+' modified or unexpected counts')
  added=current[len(prior):];check(all(x['world_id']==D['zone_id'] for x in added),'new '+name+' records not confined to NW')
  check(len({x['id'] for x in current})==len(current),'duplicate '+name+' IDs')
 check(sha(OLD/'world/world-layout.json')==sha(C/'world/world-layout.json'),'frozen macro source changed')
 master0=read(OLD,'world/geography/master.json');master1=read(C,'world/geography/master.json')
 layers0=read(OLD,'world/geography/layers.json');layers1=read(C,'world/geography/layers.json')
 for m0,m1,local in [(master0,master1,'local_alignment'),(layers0,layers1,'local_detail')]:
  check({k:v for k,v in m0.items() if k not in ('source_sha256','hierarchy',local)}=={k:v for k,v in m1.items() if k not in ('source_sha256','hierarchy',local)},'canonical macro layers changed: '+local)
  check({k:v for k,v in m0['hierarchy'].items() if k not in ('interior_zone_ids','outdoor_zone_ids')}=={k:v for k,v in m1['hierarchy'].items() if k not in ('interior_zone_ids','outdoor_zone_ids')},'macro hierarchy changed: '+local)
  check(set(m1['hierarchy']['outdoor_zone_ids'])==set(m0['hierarchy']['outdoor_zone_ids'])|{D['zone_id']} and set(m1['hierarchy']['interior_zone_ids'])==set(m0['hierarchy']['interior_zone_ids'])|{'thanh_khe_tay_bac_lo_guest_ground'},'macro local list mismatch')
 check(master1['local_alignment'][:len(master0['local_alignment'])]==master0['local_alignment'] and len(master1['local_alignment'])==3,'older local alignment changed')
 for oldm,newm in [(master0,master1),(layers0,layers1)]:
  for f,h in newm['source_sha256'].items():check((C/f).is_file() and sha(C/f)==h,'derived macro source hash mismatch '+f)
if C or a.layout:
 nw=read(C,'content/'+new['content_file']) if C else read(a.layout,'content/tay_bac_lo.json')
 cw=read(C if C else PLAN,'content/tay_lo.json')
 check(nw['elevation']==E and nw['width']==W and nw['height']==H and nw['macro_position']==[6300,4100],"actual scene height/bounds drift")
 check(nw['river']['width']==0 and nw['elevation']['water']==[],'new dry zone contains active river/water')
 check({k:v for k,v in cw.items() if k not in ('paths','pois','landscape')}=={k:v for k,v in west.items() if k not in ('paths','pois','landscape')},'old West unauthorized field changes')
 check({k:v for k,v in cw['landscape'].items() if k!='trail_graph'}=={k:v for k,v in west['landscape'].items() if k!='trail_graph'},'old West landscape unauthorized change')
 check(cw['landscape']['trail_graph'][:len(west['landscape']['trail_graph'])]==west['landscape']['trail_graph'] and len(cw['landscape']['trail_graph'])==len(west['landscape']['trail_graph'])+1 and cw['landscape']['trail_graph'][-1]['id']=='tay_lo_west_extension' and cw['landscape']['trail_graph'][-1]['points']==[[64,224],[0,224]],'old West trail graph not exact additive extension')
 check(cw['paths'][:len(west['paths'])]==west['paths'] and cw['pois'][:len(west['pois'])]==west['pois'],'old West existing path/POI changed')
 extension=cw['paths'][len(west['paths']):]; oldp=cw['pois'][len(west['pois']):]
 check(len(extension)==1 and [extension[0][k] for k in ('x','y','w','h')]==seam['old_road_extension'] and extension[0]['kind']=='dirt','old West path extension not exact')
 check(len(oldp)==1 and oldp[0]['id']==seam['old_gate'] and oldp[0]['kind']=='gate' and oldp[0]['target_world']==D['zone_id'],'old West gate not additive')
 def road_here(w,x,y):return any(r['x']-1e-7<=x<=r['x']+r['w']+1e-7 and r['y']-1e-7<=y<=r['y']+r['h']+1e-7 for r in w['paths'])
 def blockers(w,x,y,allow_edge=False):
  radius=5;ans=[]
  if not allow_edge and not(radius<=x<=w['width']-radius and radius<=y<=w['height']-radius):ans+=['boundary']
  if w.get('interior'):
   u,v,bw,bh=w['interior']['floor_bounds'];
   if not(u+radius<=x<=u+bw-radius and v+radius<=y<=v+bh-radius):ans+=['floor']
  ev=w.get('elevation')
  if ev and any(math.hypot(*grad(ev,x+dx,y+dy))>.601 for dx,dy in [(0,0),(-5,0),(5,0),(0,-5),(0,5)]):ans+=['grade']
  for b in w['buildings']:
   if x+radius>b['x']+5 and x-radius<b['x']+b['w']-5 and y+radius>b['y']+20 and y-radius<b['y']+b['h']+2:ans+=[b['id']]
  for tx,ty in w['trees']:
   if math.hypot(x-tx,y-ty-9)<9:ans+=['tree']
  for b in w['props']:
   if b.get('block_size') is not None:
    u,v=b['block_size']
    if abs(x-b['x'])<u/2+radius and abs(y-b['y'])<v/2+radius:ans+=[b['id']]
   elif b['radius']>0 and math.hypot(x-b['x'],y-b['y'])<b['radius']+3:ans+=[b['id']]
  return ans
 def roads(w,designs):
  n=0;bad=[]
  for r in designs:
   pts=r['points'];half=r['width_px']/2-5
   for a,b in zip(pts,pts[1:]):
    length=math.dist(a,b);count=math.ceil(length);ux=(b[0]-a[0])/length;uy=(b[1]-a[1])/length
    for i in range(count+1):
     cx=a[0]+(b[0]-a[0])*i/count;cy=a[1]+(b[1]-a[1])*i/count
     for offset in range(-int(half),int(half)+1):
      px=cx-uy*offset;py=cy+ux*offset
      if not (0<=px<=w['width'] and 0<=py<=w['height']):continue
      n+=1; hits=blockers(w,px,py,True)
      if hits or not road_here(w,px,py):bad.append([round(px,2),round(py,2),hits if hits else ['missing authored road']])
  return n,bad
 count,bad=roads(nw,D['roads']); check(not bad,f'new usable road blocked/missing {len(bad)}/{count}; initial {bad[:12]}')
 old_count,old_bad=roads(cw,[{'points':[[0,224],[64,224]],'width_px':30}]);check(not old_bad,f'West extension blocked/missing {old_bad[:12]}')
 check(not blockers(nw,*nw['spawn']),"new spawn blocked")
 for poi in nw['pois']:
  check(not blockers(nw,poi['x'],poi['y']),'new POI blocked: '+poi['id'])
 for b in nw['buildings']:
  # Flat entire structure footprint is required, not merely center.
  qmax=max(abs(interp(E,i,j)-interp(E,b['x'],b['y'])) for i in range(math.floor(b['x']),math.ceil(b['x']+b['w'])+1) for j in range(math.floor(b['y']),math.ceil(b['y']+b['h'])+1))
  check(qmax<=.001,'nonflat building footprint '+b['id'])
 for k in (seam['new_gate'],):
  po=next((p for p in nw['pois'] if p['id']==k),None);check(po is not None and po['target_world']=='thanh_khe_tay_lo' and po['kind']=='gate','reciprocal gate missing')
 if C:
  loc=read(C,'web/local-atlas.json')
  check(loc['bounds_px']==[-2304,-135,2304,704] and set(z['id'] for z in loc['zones'])=={'thanh_khe_thon','thanh_khe_ngoai_vuc','thanh_khe_tay_lo',D['zone_id']} and len(loc['links'])==3,'local atlas bounds/zone/link drift')
  check(loc['macro_scale'] is None and loc['status']=='actual_authored_exterior_geometry_static','local atlas claims unsupported scale')
 M['authored_scene']={'road_usable_samples':count,'west_extension_samples':old_count,'blocked_road_samples':len(bad),'new_props':len(nw['props']),'new_pois':len(nw['pois']),'new_mobs':len(nw['mobs']),'new_buildings':len(nw['buildings'])}
print(json.dumps({'result':('BLOCKED' if ERR else ('PASS_AUTHORED_SCENE_ONLY' if C else ('PASS_LAYOUT_ONLY_NOT_RUNTIME' if a.layout else 'PASS_PLAN_ONLY_NOT_RUNTIME'))),'metrics':M,'findings':ERR},ensure_ascii=False,indent=2))
sys.exit(bool(ERR))
