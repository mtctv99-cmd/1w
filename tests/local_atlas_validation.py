"""Independent exact local exterior atlas and owner-record semantic checks."""
import json,hashlib,unittest
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
def read(p):return json.loads((ROOT/p).read_text())
M=read('web/local-atlas.json');INDEX=read('web/chunks/index.json')
class Atlas(unittest.TestCase):
    def test_space_and_source(self):
        self.assertEqual(M['chunk_manifest_sha256'],hashlib.sha256((ROOT/'web/chunks/index.json').read_bytes()).hexdigest())
        self.assertEqual(M['space_id'],'thanh_khe_exterior');self.assertIsNone(M['macro_scale'])
        ids=[z['id'] for z in M['zones']];expected=[z['zone_id'] for z in INDEX['zones'] if z.get('space_id')=='thanh_khe_exterior'];self.assertEqual(ids,expected)
        self.assertEqual(M['bounds_px'],[min(z['origin_px'][0] for z in M['zones']),min(z['origin_px'][1] for z in M['zones']),max(z['origin_px'][0]+z['size_px'][0] for z in M['zones']),max(z['origin_px'][1]+z['size_px'][1] for z in M['zones'])]);self.assertEqual(sum(len(z['chunks']) for z in M['zones']),sum(len(z['chunks']) for z in INDEX['zones'] if z.get('space_id')=='thanh_khe_exterior'))
        self.assertEqual(M['links'],[l for l in INDEX['links'] if l['travel_mode']=='walk_seam'])
        for path,digest in M['texture_sources'].items():self.assertEqual(hashlib.sha256((ROOT/'web'/path).read_bytes()).hexdigest(),digest)
    def test_ground_derivative_binding(self):
        ground=read('web/ground/index.json');entries={(e['zone_id'],e['cx'],e['cy']):e for e in ground['entries']}
        expected=set()
        if ground.get('renderer_inputs') and all((ROOT/p).is_file() and hashlib.sha256((ROOT/p).read_bytes()).hexdigest()==sha for p,sha in ground['renderer_inputs']):
            for z in M['zones']:
                for c in z['chunks']:
                    e=entries.get((z['id'],c['cx'],c['cy']))
                    if e and e.get('projected_top_px') is None and e['source_revision']==z['source_revision'] and e['chunk_sha256']==c['sha256']:
                        image=ROOT/'web/ground'/e['path']
                        if image.is_file() and hashlib.sha256(image.read_bytes()).hexdigest()==e['sha256']:expected.add((z['id'],c['cx'],c['cy']))
        self.assertEqual({(t['zone_id'],t['cx'],t['cy']) for t in M['ground_tiles']},expected)
        for tile in M['ground_tiles']:
            z=next(z for z in M['zones'] if z['id']==tile['zone_id']); c=next(c for c in z['chunks'] if (c['cx'],c['cy'])==(tile['cx'],tile['cy']));e=entries[(z['id'],tile['cx'],tile['cy'])]
            self.assertIsNone(e.get('projected_top_px'),'logical atlas must not stretch projected raster')
            for k in ('source_revision','chunk_sha256','renderer_revision','sha256','bytes','width_px','height_px'):self.assertEqual(tile[k],e[k])
            self.assertEqual(tile['source_revision'],z['source_revision']);self.assertEqual(tile['chunk_sha256'],c['sha256'])
            x,y,r,b=c['bounds_px'];ox,oy=z['origin_px'];self.assertEqual(tile['bounds_px'],[x+ox,y+oy,r+ox,b+oy]);self.assertEqual([tile['width_px'],tile['height_px']],[r-x,b-y])
            image=ROOT/'web/ground'/tile['path'];self.assertEqual(image.stat().st_size,tile['bytes']);self.assertEqual(hashlib.sha256(image.read_bytes()).hexdigest(),tile['sha256'])
    def test_exact_source_objects(self):
        for z in M['zones']:
            path={'thanh_khe_thon':'content/town.json','thanh_khe_ngoai_vuc':'content/field.json','thanh_khe_tay_lo':'content/tay_lo.json','thanh_khe_tay_bac_lo':'content/tay_bac_lo.json','thanh_ha_tran':'content/thanh_ha_tran.json'}[z['id']]
            source=read(path);manifest=next(x for x in INDEX['zones'] if x['zone_id']==z['id'])
            self.assertEqual(z['size_px'],[source['width'],source['height']]);self.assertEqual(z['origin_px'],manifest['exterior_origin_px'])
            self.assertEqual(z.get('elevation'),source.get('elevation'));self.assertEqual(z['river'],source['river']);self.assertEqual(z['spawn_px'],source['spawn'])
            self.assertEqual(z['source_revision'],manifest['source_revision'])
            owner={}
            for c in z['chunks']:
                raw=ROOT/'web/chunks'/c['path'];self.assertEqual(hashlib.sha256(raw.read_bytes()).hexdigest(),c['sha256'])
                p=json.loads(raw.read_text())
                for r in p['records']:
                    if r['id'] in p['owned_ids']:
                        self.assertNotIn(r['id'],owner);owner[r['id']]=r
            seen=set()
            for cat,records in z['records'].items():
                for r in records:
                    key=r['key'];self.assertNotIn(key,seen);seen.add(key)
                    self.assertEqual(owner[key]['category'],cat)
                    self.assertEqual(owner[key]['source_ordinal'],r['source_ordinal'])
                    for k,v in r.items():
                        if k not in ('key','source_ordinal'):self.assertEqual(v,owner[key]['data'][k])
            # Every authored road surface, footprint, POI and habitat outline is
            # present exactly once. Props restricted to selected cartographic icons.
            for cat in ('paths','buildings','pois'):
                actual=z['records'].get(cat,[]);self.assertEqual(len(actual),len(source[cat]))
                for r,d in zip(actual,source[cat]):
                    for key in ('x','y','w','h','kind','name'):
                        if key in d:self.assertEqual(r[key],d[key])
            for cat in ('ground_patches','field_habitats'):
                expected=[r for r in owner.values() if r['category']==cat]
                self.assertEqual(len(z['records'].get(cat,[])),len(expected))
    def test_exact_seam_and_bridges(self):
        a,b=M['zones'][:2];l=next(l for l in M['links'] if l['id']=='thanh_khe_east');x=l['global_seam_x'];lo,hi=l['corridor_y']
        self.assertEqual((x,lo,hi),(1024,266,296));self.assertEqual(a['origin_px'][0]+a['size_px'][0],b['origin_px'][0])
        self.assertEqual([lo-b['origin_px'][1],hi-b['origin_px'][1]],[401,431])
        for z in (a,b):
            # Check all source bridge intervals in zone bounds. Never infer the
            # two separate river channels join across the exterior seam.
            x0=z['river']['x'];w=z['river']['width'];self.assertGreaterEqual(x0,0);self.assertLessEqual(x0+w,z['size_px'][0])
            self.assertEqual(len(z['river']['bridges']),2)
            for lo,hi in z['river']['bridges']:self.assertTrue(0<=lo<hi<=z['size_px'][1])
        self.assertEqual(a['river']['x'],96);self.assertEqual(b['river']['x']+b['origin_px'][0],1472)
        if any(z['id']=='thanh_khe_tay_lo' for z in M['zones']):
            w=next(z for z in M['zones'] if z['id']=='thanh_khe_tay_lo');l=next(l for l in M['links'] if l['id']=='thanh_khe_west')
            self.assertEqual((l['global_seam_x'],l['corridor_y']),(0,[266,296]));self.assertEqual(w['origin_px'][0]+w['size_px'][0],0)
            self.assertEqual(w['elevation'],read('content/tay_lo.json')['elevation'])
    def test_all_walk_apertures(self):
        zones={z['id']:z for z in M['zones']}
        seen=set()
        for l in M['links']:
            self.assertEqual(l['status'],'active')
            self.assertNotIn(l['id'],seen);seen.add(l['id'])
            x=l['global_seam_x'];a,b=l['corridor_y'];self.assertLess(a,b)
            left,right=sorted([zones[e['zone_id']] for e in l['ends']],key=lambda z:z['origin_px'][0])
            self.assertEqual(left['origin_px'][0]+left['size_px'][0],x)
            self.assertEqual(right['origin_px'][0],x)
            for z in (left,right):self.assertTrue(z['origin_px'][1]<=a<b<=z['origin_px'][1]+z['size_px'][1])
        if 'thanh_ha_tran' in zones:
            l=next(l for l in M['links'] if l['id']=='thanh_ha_approach_seam')
            self.assertEqual((l['global_seam_x'],l['corridor_y']),(-2304,[-54,-24]))
            self.assertEqual(zones['thanh_ha_tran']['origin_px'],[-3328,-135])
            self.assertEqual(zones['thanh_ha_tran']['size_px'],[1024,832])
if __name__=='__main__':unittest.main()
