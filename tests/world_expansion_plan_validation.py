import json,hashlib,math,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text())
W=read('world/world-layout.json');P=read('world/geography/expansion-plan.json');D=read('world/geography/tay_lo-elevation-design.json');E=read('world/geography/tay_lo-elevation.json')
H=E['heights_px'];NX=E['columns'];NY=E['rows'];S=E['spacing_px']
def sample(x,y):
    i=min(NX-2,int(x/S));j=min(NY-2,int(y/S));u=x/S-i;v=y/S-j
    return (H[j*NX+i]*(1-u)+H[j*NX+i+1]*u)*(1-v)+(H[(j+1)*NX+i]*(1-u)+H[(j+1)*NX+i+1]*u)*v
def segment_distance(p,a,b):
    dx=b[0]-a[0];dy=b[1]-a[1];t=max(0,min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy)))
    return math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)
def inside_or_boundary(p,poly):
    x,y=p;inside=False
    for a,b in zip(poly,poly[1:]+poly[:1]):
        if segment_distance(p,a,b)<1e-8:return True
        if (a[1]>y)!=(b[1]>y) and x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]:inside=not inside
    return inside
class Plan(unittest.TestCase):
    def test_frozen_macro_hierarchy(self):
        self.assertEqual(hashlib.sha256((ROOT/'world/world-layout.json').read_bytes()).hexdigest(),'956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169')
        for p,d in P['source_sha256'].items():self.assertEqual(hashlib.sha256((ROOT/p).read_bytes()).hexdigest(),d)
        self.assertEqual(P['coordinate_system']['macro_bounds'],[0,0,12000,8000]);self.assertIsNone(P['coordinate_system']['macro_to_local_scale'])
        actual={a['id']:a for r in P['hierarchy']['regions'] for a in r['anchors']}
        self.assertEqual(set(actual),{a['id'] for a in W['locations']});self.assertEqual(len(actual),19);self.assertEqual(len(P['hierarchy']['regions']),6)
        for a in W['locations']:
            self.assertEqual(actual[a['id']]['macro_position'],a['world_position']);self.assertEqual(actual[a['id']]['parent_location_id'],a.get('parent_id'))
        self.assertEqual([a['id'] for a in actual.values() if a['status']=='existing_local_playable'],['thanh_khe_thon'])
        town=next(x for x in read('content/world-catalog.json')['locations'] if x['id']=='thanh_ha')
        self.assertEqual(actual['thanh_ha']['status'],'registered_candidate_awaiting_release_evidence' if town['status']=='active' else 'planned_unbuilt')
        self.assertEqual(P['candidate_next']['target_canonical_anchor'],{'id':'thanh_ha','position':[6100,3940],'status':town['status']})
        self.assertEqual(P['candidate_next']['origin_px'],[-3328,-135])
        self.assertEqual(P['candidate_next']['links'][0]['global_seam_x'],-2304)
        self.assertEqual(P['candidate_next']['links'][0]['global_corridor_y'],[-54,-24])
        self.assertIsNone(P['candidate_next']['macro_basin_ref']);self.assertEqual(P['candidate_next']['macro_anchor_policy'],'existing_canonical_anchor_only_after_independent_town_QA')
        self.assertEqual(P['released_northwest_contract']['macro_anchor_policy'],'parent_only_no_new_macro_marker')
        self.assertEqual(P['candidate_next']['status'],'authored_candidate_not_released')
    def test_edge_and_extents(self):
        self.assertEqual(E['datum'],'sea_level_v1');self.assertEqual((NX,NY,S),(41,27,32));self.assertEqual(len(H),NX*NY)
        self.assertTrue(all(math.isfinite(h) and -128<=h<=256 for h in H))
        self.assertEqual(D['origin_px'],[-1280,-135]);self.assertEqual(D['size_px'],[1280,832])
        self.assertEqual(D['origin_px'][0]+D['size_px'][0],0);self.assertEqual([D['origin_px'][1]+y for y in D['east_seam']['local_corridor_y']],[266,296])
        for y in range(0,833,4):
            for x in range(1216,1281,4):self.assertEqual(sample(x,y),0)
        self.assertLessEqual(max(abs(H[y*NX+x]-H[y*NX+x+1]) for y in range(NY) for x in range(NX-1)),48)
        self.assertLessEqual(max(abs(H[y*NX+x]-H[(y+1)*NX+x]) for y in range(NY-1) for x in range(NX)),48)
        town=read('content/town.json');self.assertTrue(any(p['x']==0 and p['y']==266 and p['h']==30 for p in town['paths']))
    def test_roads_terraces(self):
        max_grade=0;poly=E['water'][0]['outline']
        for path in [D['road']]+D['road_branches']:
            for a,b in zip(path['points'],path['points'][1:]):
                steps=math.ceil(math.dist(a,b)/2);dx=b[0]-a[0];dy=b[1]-a[1];length=math.hypot(dx,dy)
                for side in (-path['width_px']/2,0,path['width_px']/2):
                    prev=None
                    for i in range(steps+1):
                        x=a[0]+dx*i/steps-dy/length*side;y=a[1]+dy*i/steps+dx/length*side
                        if not(0<=x<=1280 and 0<=y<=832):continue
                        self.assertFalse(inside_or_boundary((x,y),poly),path['id'])
                        z=sample(x,y)
                        if prev:
                            g=abs(z-prev[2])/math.dist(prev[:2],(x,y));max_grade=max(max_grade,g)
                            self.assertLessEqual(g,.35+1e-6,f'{path["id"]} road edge grade')
                        prev=(x,y,z)
        for t in (D['temple_terrace'],D['lodging_terrace']):
            x,y,w,h=t['flat_bounds']
            for xx in range(x,x+w+1,8):
                for yy in range(y,y+h+1,8):self.assertAlmostEqual(sample(xx,yy),28)
            bx,by,bw,bh=t['building_bounds'];door=t['entrance_px']
            self.assertTrue(x<=bx<bx+bw<=x+w and y<=by<by+bh<=y+h)
            self.assertAlmostEqual(sample(*door),28)
            for xx in range(bx,bx+bw+1):
                for yy in range(by,by+bh+1):self.assertAlmostEqual(sample(xx,yy),28)
        print('actual path center+edge sampled max grade',max_grade)
        # Analytic bilinear gradient norm across complete road width, not
        # just longitudinal center/edges. This catches transverse steepness.
        max_norm=0
        for path in [D['road']]+D['road_branches']:
            for a,b in zip(path['points'],path['points'][1:]):
                length=math.dist(a,b);dx=(b[0]-a[0])/length;dy=(b[1]-a[1])/length
                for step in range(math.ceil(length)+1):
                    q=min(step,length)
                    for off in range(-path['width_px']//2,path['width_px']//2+1):
                        x=a[0]+dx*q-dy*off;y=a[1]+dy*q+dx*off
                        if not(0<=x<=1280 and 0<=y<=832):continue
                        i=min(NX-2,int(x/S));j=min(NY-2,int(y/S));u=x/S-i;v=y/S-j
                        h0=H[j*NX+i];h1=H[j*NX+i+1];h2=H[(j+1)*NX+i];h3=H[(j+1)*NX+i+1]
                        gx=((h1-h0)*(1-v)+(h3-h2)*v)/S;gy=((h2-h0)*(1-u)+(h3-h1)*u)/S
                        norm=math.hypot(gx,gy);max_norm=max(max_norm,norm)
                        self.assertLessEqual(norm,.35+1e-8,f'{path["id"]} analytic road grade norm')
        print('actual analytic full road width gradient norm',max_norm)
    def test_water_bed(self):
        lake=E['water'][0];poly=lake['outline'];level=lake['level_px'];count=0
        for x in range(0,1281,4):
            for y in range(0,833,4):
                if inside_or_boundary((x,y),poly):
                    self.assertLessEqual(sample(x,y),level+1e-6);count+=1
        self.assertGreater(count,2000)
        for a,b in zip(poly,poly[1:]+poly[:1]):
            n=math.ceil(math.dist(a,b)/4)
            for i in range(n+1):self.assertAlmostEqual(sample(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n),level)
        if D['lake'].get('bed_control_outline'):
            # Independently split each boundary segment at every grid line.
            # Every crossed cell is a z=water-level bilinear plane, proving
            # the entire diagonal shore (not just sampled vertices) exact.
            for a,b in zip(poly,poly[1:]+poly[:1]):
                ts={0.,1.}
                for axis in (0,1):
                    delta=b[axis]-a[axis]
                    if delta:
                        for k in range(0, max(1280,832)+1,S):
                            t=(k-a[axis])/delta
                            if 0<t<1:ts.add(t)
                ordered=sorted(ts)
                for lo,hi in zip(ordered,ordered[1:]):
                    t=(lo+hi)/2;x=a[0]+(b[0]-a[0])*t;y=a[1]+(b[1]-a[1])*t;i=int(x/S);j=int(y/S)
                    self.assertEqual({H[(j+dy)*NX+i+dx] for dx,dy in ((0,0),(1,0),(0,1),(1,1))},{level})
                for t in ordered:self.assertAlmostEqual(sample(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t),level)
            wet=dry=0
            for y in range(480,785,2):
                for x in range(80,401,2):
                    if inside_or_boundary((x,y),poly):self.assertLessEqual(sample(x,y),level+1e-6);wet+=1
                    elif min(segment_distance((x,y),a,b) for a,b in zip(poly,poly[1:]+poly[:1]))<=12:
                        self.assertGreaterEqual(sample(x,y),level-1e-6);dry+=1
            print('organic continuous shelf, wet/dry samples',wet,dry)
        self.assertIsNone(D['lake']['outflow']);self.assertIsNone(D['lake']['macro_basin_ref'])
        print('actual lake samples',count)
if __name__=='__main__':unittest.main()
