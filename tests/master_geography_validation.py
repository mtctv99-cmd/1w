"""Validate actual persisted master bundle against frozen macro/local sources."""
import hashlib,json,math,sys,unittest
from collections import Counter,defaultdict,deque
from pathlib import Path
from fractions import Fraction
ROOT=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(ROOT/'world/geography'))
from geometry import land_class, spans, intersections, point_json
def read(p):return json.loads((ROOT/p).read_text())
W=read('world/world-layout.json');M=read('world/geography/master.json');D=read('world/geography/master_design.json')
P=[W['continent']['coastline']]+[i['polygon'] for i in W['islands']]
loc={l['id']:l for l in W['locations']}
N=M['width']*M['height'];S=M['cell_size_macro'];H=M['heights'];B=M['biomes'];NX=M['width']
def pos(i):return (int((i%NX+.5)*S),int((i//NX+.5)*S))
class Master(unittest.TestCase):
    def test_frozen_sources(self):
        self.assertEqual(M['bounds'],W['coordinate_system']['bounds']);self.assertEqual(len(loc),19)
        self.assertEqual((ROOT/'world/world-layout.json').read_bytes(),(ROOT/'content/world-layout.json').read_bytes())
        self.assertEqual(hashlib.sha256((ROOT/'world/world-layout.json').read_bytes()).hexdigest(),'956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169')
        for p,digest in M['source_sha256'].items():self.assertEqual(hashlib.sha256((ROOT/p).read_bytes()).hexdigest(),digest)
        self.assertIsNone(M['macro_to_gameplay_scale']);self.assertEqual(M['new_playable_zones'],[])
    def test_terrain_mask_and_semantics(self):
        self.assertEqual((NX,M['height'],S),(150,100,80))
        self.assertEqual(len(H),N);self.assertEqual(len(B),N)
        for i,h in enumerate(H):
            # Source vector mask independently checked via exact rational geometry.
            surface=land_class(pos(i),P)
            self.assertEqual(h>=0,surface=='land',f'cell {i}')
            self.assertEqual(h<0,B[i]==0)
            self.assertTrue(h==-1 or 1<=h<=1000)
            self.assertTrue(0<=B[i]<len(M['biome_legend']))
            if h>=800:self.assertEqual(M['biome_legend'][B[i]],'snow')
        self.assertEqual(set(B),set(range(len(M['biome_legend']))))
        self.assertGreater(max(H),800)
    def test_river_profile(self):
        rivers={r['id']:r for r in M['rivers']}
        for canonical in W['rivers']:
            r=rivers[canonical['id']];self.assertEqual(r['points'],canonical['points'])
            self.assertEqual(len(r['profile_points_exact']),len(r['relief']))
            self.assertTrue(all(a>b>=0 for a,b in zip(r['relief'],r['relief'][1:])))
            if r['receiver']['kind']=='river':
                dst=rivers[r['receiver']['river_id']]
                i=r['receiver']['vertex_index'];self.assertEqual(r['profile_points_exact'][-1],dst['profile_points_exact'][i]);self.assertEqual(r['relief'][-1],dst['relief'][i])
            else:
                self.assertEqual(r['relief'][-1],0)
                self.assertEqual(r['profile_points_exact'][-1],r['receiver']['shore_intersections_exact'][-1])
    def test_drainage(self):
        d=M['drainage'];R=d['receiver_cell'];F=d['filled_relief'];C=d['catchments'];self.assertEqual(len(R),N)
        self.assertEqual(len(F),N);self.assertEqual(len(C),N)
        for i,h in enumerate(H):
            if h<0:self.assertEqual((R[i],F[i],C[i]),(-2,-1,0));continue
            self.assertGreaterEqual(F[i],h);self.assertGreater(C[i],0)
            seen=set();j=i
            while R[j]>=0:
                self.assertNotIn(j,seen);seen.add(j);k=R[j]
                self.assertEqual(math.dist(pos(j),pos(k)),S)
                self.assertEqual(C[j],C[k]);self.assertGreaterEqual(F[j],F[k]);j=k
            self.assertEqual(R[j],-1)
        self.assertEqual(d['filled_cell_count'],sum(h>=0 and f>h for h,f in zip(H,F)))
        self.assertEqual(d['max_fill'],max(f-h for h,f in zip(H,F)))
    def test_routes(self):
        graph=defaultdict(set);modes=Counter()
        for route in M['routes']:
            a,b=route['from'],route['to'];p=route['points'];self.assertFalse(route['playable']);modes[route['mode']]+=1
            self.assertEqual(p[0],loc[a]['world_position']);self.assertEqual(p[-1],loc[b]['world_position'])
            graph[a].add(b);graph[b].add(a)
            if route['mode']=='marine_corridor':self.assertIn('sea',spans(p,P));continue
            self.assertEqual(route['mode'],'land_corridor');self.assertNotIn('sea',spans(p,P))
            ids=[(y//S)*NX+x//S for x,y in p[1:-1]]
            for i,j in zip(ids,ids[1:]):
                self.assertGreaterEqual(H[i],0);self.assertGreaterEqual(H[j],0)
                self.assertLessEqual(abs(H[i]-H[j])/math.dist(pos(i),pos(j)),D['route_policy']['road_grade_limit_index_per_macro']+1e-9)
            events={(e.get('river_id') or e.get('ridge_id'),str(e['position_exact'])) for e in route['events']}
            expected={(r['id'],str(point_json(pt))) for r in W['rivers']+W['mountain_ranges'] for pt in intersections(p,r['points'])}
            self.assertEqual(events,expected)
            self.assertTrue(all(e['status'].startswith('unresolved') for e in route['events']))
        reached=set();q=deque(['thanh_khe_thon'])
        while q:
            i=q.popleft()
            if i in reached:continue
            reached.add(i);q.extend(graph[i]-reached)
        self.assertEqual(len(reached),11);self.assertEqual(modes,{'land_corridor':9,'marine_corridor':1})
        self.assertEqual(len(set(loc)-reached),8)
    def test_actual_local_contract(self):
        a=M['local_alignment'][0]
        self.assertEqual((a['global_seam_x'],a['global_corridor_y']),(1024,[266,296]))
        self.assertEqual(a['sides'][1]['local_corridor_y'],[401,431]);self.assertIsNone(a['grade_profile'])
        self.assertEqual(loc['thanh_khe_thon']['world_position'],[6300,4100])
        self.assertEqual(loc['thanh_ha']['world_position'],[6100,3940]);self.assertEqual(loc['van_lac']['world_position'],[5720,3740])
        self.assertEqual(set(M["hierarchy"]["outdoor_zone_ids"]),{"thanh_khe_thon","thanh_khe_ngoai_vuc","thanh_khe_tay_lo","thanh_khe_tay_bac_lo","thanh_ha_tran"})
        if len(M['local_alignment'])==3:
            west=next(l for l in M['local_alignment'] if l['link_id']=='thanh_khe_west');self.assertEqual((west['global_seam_x'],west['global_corridor_y']),(0,[266,296]));self.assertTrue(all(z==0 for _,z in west['edge_height_profile']['samples_global_y_z']))
        nw=next(l for l in M['local_alignment'] if l['link_id']=='tay_bac_approach_seam');self.assertEqual((nw['global_seam_x'],nw['global_corridor_y']),(-1280,[74,104]));self.assertEqual(nw['edge_height_profile']['samples_global_y_z'][1],[89,48.0]);self.assertTrue(all(abs(z-48)<.1 for _,z in nw['edge_height_profile']['samples_global_y_z']))
        self.assertFalse(M['hierarchy']['private_spaces_are_macro_markers'])
if __name__=='__main__':unittest.main()
