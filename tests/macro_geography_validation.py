"""Run actual layer/source validator; challenge invariant failures in disposable copies.
These are data-validation regressions, not fake gameplay or surveyed map claims.
"""
import copy,json,sys,unittest
from pathlib import Path
from jsonschema import ValidationError
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'world/geography'))
from validate_geography import validate,OUT

class MacroGeography(unittest.TestCase):
 def setUp(self):self.bundle=json.loads(OUT.read_text())
 def test_actual(self):
  result=validate(self.bundle)
  self.assertEqual(result['connected_route_nodes'],11)
  self.assertEqual(result['river_crossing_evidence'],6)
  self.assertEqual(result['ridge_crossing_evidence'],4)
  self.assertEqual(result['interiors_excluded'],19)
 def reject(self,mutate):
  bad=copy.deepcopy(self.bundle);mutate(bad)
  with self.assertRaises((ValueError,ValidationError)):validate(bad)
 def test_anchor_shift_rejected(self):self.reject(lambda d:d['geography']['spawn']['world_position'].__setitem__(0,6301))
 def test_fabricated_elevation_rejected(self):self.reject(lambda d:d['topography'].__setitem__('elevation_raster',{'fake':True}))
 def test_fake_bridge_rejected(self):self.reject(lambda d:d['transport']['routes'][0]['legs'][0]['bridge_ids'].append('fantasy_bridge'))
 def test_fake_route_playable_rejected(self):self.reject(lambda d:d['transport']['routes'][0].__setitem__('playable',True))
 def test_broken_confluence_rejected(self):self.reject(lambda d:d['hydrology']['rivers'][1]['receiver'].__setitem__('vertex_index',7))
 def test_fake_vegetation_rejected(self):self.reject(lambda d:d['vegetation']['regions'][0].__setitem__('canopy_density',.8))
 def test_false_conversion_rejected(self):self.reject(lambda d:d.__setitem__('macro_to_gameplay_scale',16))
 def test_future_marker_playable_rejected(self):self.reject(lambda d:next(l for l in d['hierarchy']['catalog_locations'] if l['id']=='van_lac').__setitem__('status','active'))
 def test_reverse_northwest_rejected(self):self.reject(lambda d:d['transport']['survey_queue'][0]['ordered_landmark_ids'].reverse())
 def test_road_surface_not_collision_rejected(self):self.reject(lambda d:d['local_detail']['seam_audit'][0]['sides'][0].__setitem__('collision_inferred_from_paint',True))
if __name__=='__main__':unittest.main()
