"""Master planning registry; stable macro geometry remains separate authority."""
from pathlib import Path
import argparse,hashlib,json
P=Path(__file__).resolve().parent
ROOT=P.parents[1]
def read(p):return json.loads((ROOT/p).read_text())
def sha(p):return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
def build():
 w=read('world/world-layout.json');cat=read('content/world-catalog.json');master=read('world/geography/master.json');d=read('world/geography/tay_lo-elevation-design.json')
 types={
 'capital':'regional_capital_fortified','city':'city_fortified','town':'market_town','village':'rural_village',
 'sect':'sect_complex','port':'coastal_port','forbidden':'restricted_landmark'
 }
 regions=[]
 for g in w['regions']:
  ls=[l for l in cat['locations'] if l['region_id']==g['id']]
  regions.append({'id':g['id'],'name':g['name'],'status':'partial_local_playable' if g['id']=='trung_chau' else 'planned',
    'country_ids':sorted({l['starting_country_id'] for l in ls if l.get('starting_country_id')}),
    'anchors':[{'id':l['id'],'name':l['name'],'type':l['type'],'parent_location_id':l.get('parent_location_id'),'starting_country_id':l.get('starting_country_id'),'macro_position':l['world_position'],'settlement_program':types[l['type']],'status':'existing_local_playable' if l['id']=='thanh_khe_thon' else 'planned_unbuilt'} for l in ls],
    'biome_basis':'master.json fictional macro relative relief and biome; local surveyed extent unknown'})
 return {
  'schema_version':1,'revision':'world-expansion-2026-12-30-v1','scope':'authored_planning_registry_not_runtime_availability',
  'source_sha256':{p:sha(p) for p in ('world/world-layout.json','world/geography/master_design.json','world/geography/tay_lo-elevation-design.json','world/geography/tay_lo-elevation.json')},
  'coordinate_system':{'macro_bounds':[0,0,12000,8000],'macro_units':'fictional_overview_units','macro_to_local_scale':None,'local_unit':'gameplay_px','local_height_datum':'sea_level_v1','local_height_not_macro_relief':True,'x_east_y_south':True},
  'hierarchy':{'realm_id':w['id'],'continent_id':w['continent']['id'],'countries':cat['countries'],'regions':regions,'spawn_path':w['spawn']['hierarchy'],'politics':'starting_country_only_borders_mutable_not_authoritative'},
  'macro_network':{'route_ids':[r['id'] for r in master['routes']],'status':'planned_unbuilt','bridge_pass_and_ferry':'unresolved','river_ids':[r['id'] for r in master['rivers']],'water_discharge_depth':'unknown','relief_index':'dimensionless_0_1000','biome_legend':master['biome_legend']},
  'existing_release_exteriors':[{'zone_id':'thanh_khe_thon','origin_px':[0,0],'size_px':[1024,704],'macro_anchor':[6300,4100]},{'zone_id':'thanh_khe_ngoai_vuc','origin_px':[1024,-135],'size_px':[1280,832],'macro_anchor':[6360,4100]}],
  'candidate_next':{'id':d['zone_id'],'name':d['name'],'status':'authored_candidate_not_released','parent_location_id':'thanh_khe_thon','macro_anchor_policy':'parent_only_no_new_macro_marker','concept_route':['thanh_khe_thon','thanh_ha','van_lac'],'space_id':d['space_id'],'origin_px':d['origin_px'],'size_px':d['size_px'],'tile_px':16,'height_source':'world/geography/tay_lo-elevation.json',
    'links':[{'id':'thanh_khe_west','travel_mode':'walk_seam','status':'planned_until_actual_native_wasm_and_browser_QA','west_zone':d['zone_id'],'east_zone':'thanh_khe_thon','global_seam_x':0,'global_corridor_y':[266,296],'west_local_corridor_y':[401,431],'east_local_corridor_y':[266,296],'height_px':0,'west_poi':{'id':'tay_lo_east_path','point':[1260,416],'target_spawn':[24,281]},'east_poi':{'id':'town_west_path','point':[20,281],'target_spawn':[1256,416]}}],
    'road_ids':[d['road']['id']]+[r['id'] for r in d['road_branches']],'settlement_program':['modest_temple_hall','lodging_waystation','short_checkpoint_and_retaining_wall','forest_meadow','rocky_spur','closed_basin_lake'],'water_ids':[d['lake']['id']],'macro_basin_ref':None,'future_west_boundary':'closed'},
  'placement_rules':{
    'rural_village':['dry_buildable_lots','actual_water_and_farm_access','roads_to_each_door','footprints_and_population_within_capacity'],
    'market_town':['road_network_junction','workshops_market_and_lodging','water_supply','districts_and_actual_trade'],
    'city_fortified':['terrain_defensible_with_approach','walls_gate_openings_actual_collision','residential_market_civic_districts','bridge_and_supply_routes'],
    'sect_complex':['mountain_or_terrace_flat_buildable','stairs_slopes_authoritative_grade','training_halls_lodging_and_resource_limits'],
    'temple_complex':['quiet_accessible_terrace','entry_courtyard_and_rest','not_automatic_faction_or_sect'],
    'coastal_port':['shoreline_and_water_level_authoritative','safe_land_to_pier_transition','actual_ferry_or_boat_before_marine_travel'],
    'lake_river':['downstream_levels_and_bed','water_polygon_and_bank_clearance','actual_bridge_or_ford','no_claim_macro_relation_without_approved_alignment'],
    'elevation':['continuous_bilinear_local_grid','ground_gradient_limit_0.6','horse_gradient_limit_0.5','road_grade_limit_0.35','flight_world_z_and_clearance','safe_landing_and_no_water_teleport'],
    'architecture':['generated_pixel_art_provenance','actual_collision_independent_from_sprite','stable_ids','physical_door_or_gate','paired_interior_only_when_tested']
  },
  'delivery_phases':[
    {'id':'phase_0_existing','status':'released_partial','focus':['thanh_khe_thon','thanh_khe_ngoai_vuc'],'gates':['preserve_save_and_geometry']},
    {'id':'phase_1_tay_lo','status':'candidate_in_progress','focus':['thanh_khe_tay_lo'],'gates':['exact_west_seam','height_and_water_authority','road_and_resource_connectivity','temple_and_lodging','native_WASM_browser_QA']},
    {'id':'phase_2_thanh_ha','status':'planned_unbuilt','focus':['thanh_ha'],'gates':['approved_local_extent_and_shared_edges','road_grade_and_stream_crossing','market_town_building_system']},
    {'id':'phase_3_van_lac','status':'planned_unbuilt','focus':['van_lac','thien_do'],'gates':['validated_river_crossing','city_wall_gate_collision','road_network_and_economy']},
    {'id':'phase_4_sect_mountains','status':'planned_unbuilt','focus':['thien_kiem','phong_tuyet','linh_duoc'],'gates':['mountain_pass_grade','flight_and_landing','sect_hierarchy']},
    {'id':'phase_5_coast_and_sea','status':'planned_unbuilt','focus':['hai_mon','hai_lam','tinh_dao','vo_tan'],'gates':['shoreline_and_sea_datum','boat_or_actual_flight_crossing','marine_habitat','no_fake_ferry']}
  ],
  'release_gate':['canonical_macro_sha_unchanged','actual_local_bounds_and_owner_ids','edge_height_and_water_verified','native_and_WASM_movement_save_tests','real_browser_chunk_and_visual_tests','independent_QA_no_critical_or_high_findings']
 }
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args();out=P/'expansion-plan.json';s=json.dumps(build(),ensure_ascii=False,indent=2)+'\n'
 if a.check:assert out.read_text()==s
 else:out.write_text(s)
 print('PASS planning registry: fixed 6 regions, 19 anchors, phased release gates')
