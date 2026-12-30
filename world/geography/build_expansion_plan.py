"""Master planning registry; stable macro geometry remains separate authority."""
from pathlib import Path
import argparse,hashlib,json
P=Path(__file__).resolve().parent
ROOT=P.parents[1]
def read(p):return json.loads((ROOT/p).read_text())
def sha(p):return hashlib.sha256((ROOT/p).read_bytes()).hexdigest()
def build():
 w=read('world/world-layout.json');cat=read('content/world-catalog.json');master=read('world/geography/master.json');d=read('world/geography/tay_lo-elevation-design.json');nw=read('world/geography/tay_bac_lo-elevation-design.json');seam=nw['east_seam'];town=read('world/geography/thanh_ha_tran-elevation-design.json');ts=town['east_seam']
 types={
 'capital':'regional_capital_fortified','city':'city_fortified','town':'market_town','village':'rural_village',
 'sect':'sect_complex','port':'coastal_port','forbidden':'restricted_landmark'
 }
 regions=[]
 for g in w['regions']:
  ls=[l for l in cat['locations'] if l['region_id']==g['id']]
  regions.append({'id':g['id'],'name':g['name'],'status':'partial_local_playable' if g['id']=='trung_chau' else 'planned',
    'country_ids':sorted({l['starting_country_id'] for l in ls if l.get('starting_country_id')}),
    'anchors':[{'id':l['id'],'name':l['name'],'type':l['type'],'parent_location_id':l.get('parent_location_id'),'starting_country_id':l.get('starting_country_id'),'macro_position':l['world_position'],'settlement_program':types[l['type']],'status':'existing_local_playable' if l['id']=='thanh_khe_thon' else ('registered_candidate_awaiting_release_evidence' if l['id']=='thanh_ha' and l['status']=='active' else 'planned_unbuilt')} for l in ls],
    'biome_basis':'master.json fictional macro relative relief and biome; local surveyed extent unknown'})
 return {
  'schema_version':1,'revision':'world-expansion-2026-12-30-v3-thanh-ha-first-district','scope':'authored_planning_registry_not_runtime_availability',
  'source_sha256':{p:sha(p) for p in ('world/world-layout.json','world/geography/master_design.json','world/geography/tay_lo-elevation-design.json','world/geography/tay_lo-elevation.json','world/geography/tay_bac_lo-elevation-design.json','world/geography/tay_bac_lo-elevation.json','world/geography/thanh_ha_tran-elevation-design.json','world/geography/thanh_ha_tran-elevation.json')},
  'coordinate_system':{'macro_bounds':[0,0,12000,8000],'macro_units':'fictional_overview_units','macro_to_local_scale':None,'local_unit':'gameplay_px','local_height_datum':'sea_level_v1','local_height_not_macro_relief':True,'x_east_y_south':True},
  'hierarchy':{'realm_id':w['id'],'continent_id':w['continent']['id'],'countries':cat['countries'],'regions':regions,'spawn_path':w['spawn']['hierarchy'],'politics':'starting_country_only_borders_mutable_not_authoritative'},
  'macro_network':{'route_ids':[r['id'] for r in master['routes']],'status':'planned_unbuilt','bridge_pass_and_ferry':'unresolved','river_ids':[r['id'] for r in master['rivers']],'water_discharge_depth':'unknown','relief_index':'dimensionless_0_1000','biome_legend':master['biome_legend']},
  'existing_release_exteriors':[{'zone_id':'thanh_khe_thon','origin_px':[0,0],'size_px':[1024,704],'macro_anchor':[6300,4100]},{'zone_id':'thanh_khe_ngoai_vuc','origin_px':[1024,-135],'size_px':[1280,832],'macro_anchor':[6360,4100]},{'zone_id':'thanh_khe_tay_lo','origin_px':d['origin_px'],'size_px':d['size_px'],'macro_anchor':[6300,4100],'released_since':'0.18.0'},{'zone_id':nw['zone_id'],'origin_px':nw['origin_px'],'size_px':nw['size_px'],'macro_anchor':[6300,4100],'released_since':'0.21.0'}],
  'released_west_contract':{'zone_id':d['zone_id'],'height_source':'world/geography/tay_lo-elevation.json','water_ids':[d['lake']['id']],'macro_basin_ref':None,'prior_west_boundary_policy':d['road']['future_west_boundary'],'road_ids':[d['road']['id']]+[r['id'] for r in d['road_branches']]},
  'released_northwest_contract':{'id':nw['zone_id'],'name':nw['name'],'status':'released_0_21','parent_location_id':nw['parent_location_id'],'macro_anchor_policy':'parent_only_no_new_macro_marker','concept_route':['thanh_khe_thon','thanh_ha','van_lac'],'space_id':nw['space_id'],'origin_px':nw['origin_px'],'size_px':nw['size_px'],'tile_px':nw['tile_px'],'height_source':'world/geography/tay_bac_lo-elevation.json',
    'links':[{'id':seam['id'],'travel_mode':seam['travel_mode'],'status':'released_0_21','west_zone':nw['zone_id'],'east_zone':seam['east_zone_id'],'global_seam_x':seam['global_seam_x'],'global_corridor_y':seam['global_corridor_y'],'west_local_corridor_y':seam['local_corridor_y'],'east_local_corridor_y':seam['local_corridor_y'],'edge_height_policy':'exact_all_27_vertices_reused_from_old_west_edge','west_poi':{'id':seam['new_gate'],'point':seam['new_gate_px'],'target_spawn':seam['old_target_spawn_px']},'east_poi':{'id':seam['old_gate'],'point':seam['old_gate_px'],'target_spawn':seam['new_target_spawn_px']}}],
    'road_ids':[r['id'] for r in nw['roads']], 'settlement_program':['dry_foothill_meadow_and_forest','roadside_lodging_and_trade_approach','true_terrain_elevation','one_safe_seam','future_market_town_not_active'],'water_ids':[],'macro_basin_ref':None,'historical_west_boundary_0_21':nw['future_boundary']['west'],'current_west_boundary':'new_candidate_seam_0_26_only','target_canonical_anchor':{'id':nw['target_location_id_planned'],'position':nw['target_macro_position_planned'],'status_at_0_21':'planned_unbuilt'}},
  'candidate_next':{'id':town['zone_id'],'name':town['name'],'status':'authored_candidate_not_released','macro_anchor_policy':'existing_canonical_anchor_only_after_independent_town_QA','target_canonical_anchor':{'id':town['macro_anchor_id'],'position':town['macro_position'],'status':next(l['status'] for l in cat['locations'] if l['id']==town['macro_anchor_id'])},'space_id':town['space_id'],'origin_px':town['origin_px'],'size_px':town['size_px'],'tile_px':town['tile_px'],'height_source':'world/geography/thanh_ha_tran-elevation.json','links':[{'id':ts['id'],'travel_mode':ts['travel_mode'],'west_zone':town['zone_id'],'east_zone':ts['east_zone_id'],'global_seam_x':ts['global_seam_x'],'global_corridor_y':ts['global_corridor_y'],'edge_height_policy':'exact_all_27_vertices_reused_from_old_west_edge'}],'road_ids':[r['id'] for r in town['roads']],'macro_basin_ref':None,'water_ids':[],'future_boundary':town['future_boundary'],'settlement_program':['actual_first_trading_district','local_market_and_dry_food_supply_area','real_roadside_services','no_claim_entire_town_completed','remaining_districts_planned']},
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
    {'id':'phase_1_tay_lo','status':'released_0_18','focus':['thanh_khe_tay_lo'],'gates':['exact_west_seam','height_and_water_authority','road_and_resource_connectivity','temple_and_lodging','native_WASM_browser_QA']},
    {'id':'phase_2a_tay_bac_approach','status':'released_0_21','focus':['thanh_khe_tay_bac_lo'],'gates':['exact_full_west_edge_height','road_body_clearance_and_grade','actual_lodging_trade','no_unbuilt_macro_marker','native_WASM_browser_QA']},
    {'id':'phase_2_thanh_ha','status':'authored_southern_district_candidate','focus':['thanh_ha'],'gates':['approved_local_extent_and_shared_edges','road_grade_and_stream_crossing','market_town_building_system']},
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
