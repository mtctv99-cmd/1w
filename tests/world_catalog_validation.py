"""Validate real content and ensure invalid candidate data is rejected."""
import copy
import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location("build_catalog", ROOT / "world/build_catalog.py")
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


class CatalogValidation(unittest.TestCase):
    def setUp(self):
        self.geometry = module.read(ROOT / "world/world-layout.json")
        self.spec = module.read(ROOT / "world/catalog.json")
        self.maps = {z["id"]:module.read(ROOT/"content"/z["content_file"]) for z in self.spec["zones"]}
    
    def derive(self):
        return module.derive(self.geometry,self.spec,self.maps)

    def test_current_real_content(self):
        out = self.derive()
        places = {p["id"]:p for p in out["locations"]}
        self.assertEqual(len(places),19)
        self.assertEqual(places["thanh_khe_thon"]["parent_location_id"],"thanh_ha")
        self.assertEqual(places["thanh_ha"]["parent_location_id"],"van_lac")
        self.assertEqual(places["van_lac"]["starting_country_id"],"dai_chu_quoc")
        expected={"thanh_khe_thon","thanh_khe_ngoai_vuc","thanh_khe_tea_ground","thanh_khe_tea_second","thanh_khe_tea_attic","thanh_khe_home_a_ground","thanh_khe_home_b_ground","thanh_khe_home_c_ground","thanh_khe_home_d_ground","thanh_khe_home_e_ground","thanh_khe_home_f_ground","thanh_khe_apothecary_ground","thanh_khe_forge_ground","thanh_khe_sect_shrine_ground"}
        west=next((z for z in out["zones"] if z["id"]=="thanh_khe_tay_lo" and z["status"]=="active"),None)
        if west:
            expected.update({"thanh_khe_tay_lo","thanh_khe_tay_lo_tinh_quan_ground","thanh_khe_tay_lo_guest_ground"})
            self.assertEqual(west["macro_visibility"],"parent_only")
            self.assertEqual(west["macro_position"],places["thanh_khe_thon"]["world_position"])
            self.assertEqual(west["exterior_origin_px"],[-1280,-135])
            self.assertEqual(len(out["links"]),23)
            expected.update({"thanh_khe_tay_bac_lo","thanh_khe_tay_bac_lo_guest_ground"})
            nw=next(z for z in out["zones"] if z["id"]=="thanh_khe_tay_bac_lo")
            self.assertEqual(nw["macro_visibility"],"parent_only")
            self.assertEqual(nw["exterior_origin_px"],[-2304,-135])
            self.assertEqual(nw["macro_position"],[6300,4100])
            seam=next(l for l in out["links"] if l["id"]=="tay_bac_approach_seam")
            self.assertEqual((seam["global_seam_x"],seam["corridor_y"]),(-1280,[74,104]))
            town=next(z for z in out["zones"] if z["id"]=="thanh_ha_tran")
            expected.update({town["id"],"thanh_ha_home_n_ground","thanh_ha_home_s_ground","thanh_ha_inn_ground","thanh_ha_forge_ground"})
            self.assertEqual(town["exterior_origin_px"],[-3328,-135])
            self.assertEqual(town["macro_position"],[6100,3940])
            self.assertEqual(town["location_id"],"thanh_ha")
            self.assertEqual(places["thanh_ha"]["status"],"active")
            approach=next(l for l in out["links"] if l["id"]=="thanh_ha_approach_seam")
            self.assertEqual((approach["global_seam_x"],approach["corridor_y"]),(-2304,[-54,-24]))
            self.assertEqual((approach["ends"][0]["poi_id"],approach["ends"][1]["poi_id"]),("thanh_ha_east_path","tay_bac_west_path"))
        else:self.assertEqual(len(out["links"]),13)
        self.assertEqual({z["id"] for z in out["zones"] if z["status"]=="active"},expected)
        self.assertEqual(out["links"][0]["travel_mode"],"walk_seam")
        self.assertEqual(out["links"][0]["ends"][0]["target_spawn_px"],[72,416])
        self.assertEqual(out["links"][0]["ends"][1]["target_spawn_px"],[955,281])
        for path, data in module.outputs().items():
            self.assertEqual(path.read_bytes(), data, f"stale {path.relative_to(ROOT)}")

    def test_rejects_west_height_discontinuity_and_macro_anchor(self):
        if "thanh_khe_tay_lo" not in self.maps:self.skipTest("west candidate not active")
        self.maps["thanh_khe_tay_lo"]["macro_position"]=[6301,4100]
        with self.assertRaisesRegex(ValueError,"parent-only macro"):
            self.derive()
        self.maps["thanh_khe_tay_lo"]["macro_position"]=[6300,4100]
        e=self.maps["thanh_khe_tay_lo"]["elevation"];e["heights_px"][13*e["columns"]+e["columns"]-1]=1
        with self.assertRaisesRegex(ValueError,"elevation discontinuity"):
            self.derive()

    def test_rejects_thanh_ha_height_discontinuity_and_macro_move(self):
        self.maps["thanh_ha_tran"]["macro_position"]=[6101,3940]
        with self.assertRaisesRegex(ValueError,"canonical settlement"):
            self.derive()
        self.maps["thanh_ha_tran"]["macro_position"]=[6100,3940]
        e=self.maps["thanh_ha_tran"]["elevation"];e["heights_px"][3*e["columns"]+e["columns"]-1]+=1
        with self.assertRaisesRegex(ValueError,"elevation discontinuity"):
            self.derive()

    def test_rejects_stair_skip_and_cross_building(self):
        self.spec["zones"][3]["floor"]=4
        self.maps["thanh_khe_tea_second"]["interior"]["floor"]=4
        with self.assertRaisesRegex(ValueError,"adjacent floors"):
            self.derive()

    def test_rejects_door_away_from_building(self):
        door=next(p for p in self.maps["thanh_khe_thon"]["pois"] if p["id"]=="tea_entrance")
        door["x"]+=60
        with self.assertRaisesRegex(ValueError,"physical building foot"):
            self.derive()

    def test_rejects_relocated_legacy_town(self):
        self.maps["thanh_khe_thon"]["macro_position"]=[6301,4100]
        with self.assertRaisesRegex(ValueError,"canonical settlement"):
            self.derive()

    def test_rejects_active_gate_to_planned_zone(self):
        self.spec["zones"][1]["status"]="planned"
        with self.assertRaisesRegex(ValueError,"active gate to planned"):
            self.derive()

    def test_rejects_wrong_gate_target(self):
        gate = next(p for p in self.maps["thanh_khe_thon"]["pois"] if p["id"]=="world_gate")
        gate["target_world"]="unknown_map"
        with self.assertRaisesRegex(ValueError,"gateway destination"):
            self.derive()

    def test_rejects_orphan_gateway(self):
        self.spec["links"]=[]
        with self.assertRaisesRegex(ValueError,"without catalog link"):
            self.derive()

    def test_rejects_location_parent_cycle(self):
        town=next(p for p in self.geometry["locations"] if p["id"]=="thanh_ha")
        town["parent_id"]="thanh_khe_thon"
        with self.assertRaisesRegex(ValueError,"ancestry cycle"):
            self.derive()

    def test_rejects_location_off_land(self):
        self.geometry["locations"][0]["world_position"]=[0,0]
        with self.assertRaisesRegex(ValueError,"marker not on land"):
            self.derive()


if __name__=="__main__":
    unittest.main()
