#!/usr/bin/env python3
"""Derive auditable, versioned geographic layers from existing actual content.
Never sample decorative art, invent elevation, move anchors or make planned roads playable.
"""
from pathlib import Path
import argparse, hashlib, json
from collections import defaultdict, Counter
from geometry import edges, land_class, intersections, spans, point_json, distance_to_segment
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(__file__).resolve().parent/'layers.json'

def read(path):return json.loads((ROOT/path).read_text())
def digest(path):return hashlib.sha256((ROOT/path).read_bytes()).hexdigest()
def encoded(data):return (json.dumps(data,ensure_ascii=False,sort_keys=True,indent=2)+'\n').encode()
def uid(kind,id):return f'{kind}:{id}'

# These describe already-authored region descriptions, not a survey or forest mask.
THEMES={
 'bac_han':('terrestrial',['icefield','snow_mountain'],['ancient_tomb']),
 'tay_hoang':('terrestrial',['desert'],['ruin','spirit_ore']),
 'trung_chau':('terrestrial',['plain'],['settlements','sects']),
 'dong_vuc':('terrestrial',['forest','mountain'],['port','spirit_vein']),
 'nam_moc':('terrestrial',['medicinal_forest','wetland'],['herbs','spirit_beasts']),
 'dong_hai':('mixed_marine',['islands','sea'],['marine_spirit_vein','secret_realm'])
}

def local_detail(z,w,polys):
    r=w['river']; x=r['x']; right=x+r['width']
    bridges=[]
    for i,(lo,hi) in enumerate(r['bridges']):
        approaches=[j for j,p in enumerate(w['paths']) if p['x']<=x and p['x']+p['w']>=right and p['y']<hi and p['y']+p['h']>lo]
        bridges.append({'id':f'{z["id"]}:bridge:{i}','interval_local_y':[lo,hi],'crosses_river_bounds_local_x':[x,right],'path_source_ordinals':approaches,'status':'actual_local_geometry'})
    terrain=w.get('design',{}).get('terrain',{})
    resource=[{'id':p['id'],'kind':p['kind'],'position_local_px':[p['x'],p['y']]} for p in w['pois'] if p['kind'] in ('herb','ore')]
    spawn=[{'id':m['id'],'kind':m['kind'],'position_local_px':[m['x'],m['y']],'habitat_extent':None} for m in w['mobs']]
    return {'zone_id':z['id'],'status':'actual_local_geometry','source':f'content/{z["content_file"]}','macro_anchor':z['macro_position'],'macro_footprint':None,'macro_units_per_local_px':None,
      'exterior_space_id':z.get('space_id'),'exterior_origin_px':z.get('exterior_origin_px'),'local_bounds_px':[0,0,w['width'],w['height']],'tile_px':w['tile_size'],
      'topography':{'elevation_samples_local':[],'vertical_datum':w.get('elevation',{}).get('datum'),'survey_status':'authored_local_height' if w.get('elevation') else 'unknown',**({'authored_elevation':w['elevation']} if w.get('elevation') else {})},
      'hydrology':{'river_local':r,**({'local_water':w['elevation'].get('water',[])} if w.get('elevation') else {}),'authored_terrain':terrain or None,'macro_basin_reference':terrain.get('west_river',{}).get('macro_basin'),'basin_polygon':None},
      'transport':{'paths_local':w['paths'],'road_graph_local':w.get('design',{}).get('road_graph',[]),'bridges':bridges},
      'vegetation':{'tree_points_local':w.get('trees',[]),'typed_plants_local':[{'id':p['id'],'kind':p['kind'],'position_local_px':[p['x'],p['y']]} for p in w.get('props',[]) if p['kind'] in ('tree','pine','cherry','bamboo')],'canopy_coverage':None},
      'habitats_resources':{'resource_nodes_local':resource,'spawn_points_local':spawn,'territory_polygons':[]}}


def build():
    paths=['world/world-layout.json','content/world-layout.json','world/catalog.json','content/world-catalog.json']
    w=read(paths[0]); cat=read(paths[3]); polys=[w['continent']['coastline']]+[i['polygon'] for i in w['islands']]
    loc={x['id']:x for x in w['locations']};rs={r['id']:r for r in w['rivers']};ranges={r['id']:r for r in w['mountain_ranges']}
    exterior=[z for z in cat['zones'] if z.get('kind')!='interior' and z.get('floor') is None and z['status']=='active']
    local=[]
    for z in exterior:
        name='content/'+z['content_file'];paths.append(name);local.append(local_detail(z,read(name),polys))
    # The canonical ordered river polylines are directed for overlay proposals;
    # exact junction/shore evidence is geometric, not a measured gravity profile.
    rivers=[];junctions=[]
    for r in rs.values():
        line=r['points'];matches=[(a['id'],a['points'].index(line[-1])) for a in rs.values() if a['id']!=r['id'] and line[-1] in a['points']]
        shore=intersections(line,polys[0],True)
        if matches:
            target,idx=matches[0];receiver={'kind':'river','river_id':target,'vertex_index':idx,'point':line[-1]}
            junctions.append({'id':r['id']+'_to_'+target,'upstream':r['id'],'downstream':target,'position':line[-1],'downstream_vertex':idx})
        elif shore and land_class(line[-1],polys) in ('sea','shore'):
            receiver={'kind':'marine_unassigned','river_id':None,'shore_intersections_exact':[point_json(p) for p in shore],'point':line[-1]}
        else:receiver={'kind':'unresolved','river_id':None,'point':line[-1]}
        nearest=min(((min(distance_to_segment(line[0],a,b) for a,b in edges(m['points'])),m['id']) for m in ranges.values()))
        rivers.append({'id':r['id'],'name':r['name'],'status':'canonical_centerline','points':line,'order_basis':'canonical_vertex_order_topology_consistent_not_elevation_verified','head_class':land_class(line[0],polys),'end_class':land_class(line[-1],polys),'ordered_surface_spans':spans(line,polys),'receiver':receiver,'nearby_ridge_evidence':{'ridge_id':nearest[1],'distance_macro_units':round(nearest[0],6),'is_confirmed_source':False},'basin_polygon':None,'source_elevation':None,'mouth_elevation':None,'discharge':None,'width_macro':None,'flow_grade_verified':False})
    routes=[];graph=defaultdict(set)
    for i,ids in enumerate(w['proposed_trade_routes']):
        route={'id':f'trade_corridor_{i+1:02d}','status':'planned_corridor','waypoint_ids':ids,'surveyed_centerline':None,'playable':False,'legs':[]}
        for j,(a,b) in enumerate(zip(ids,ids[1:])):
            graph[a].add(b);graph[b].add(a)
            line=[loc[a]['world_position'],loc[b]['world_position']]
            cover=spans(line,polys)
            hits=lambda items:[{'feature_id':k,'intersection_points_exact':[point_json(p) for p in q]} for k,d in items.items() if (q:=intersections(line,d['points']))]
            shore=[{'land_id':landid,'intersection_points_exact':[point_json(p) for p in q]} for landid,poly in [(w['continent']['id'],polys[0])]+[(a['id'],a['polygon']) for a in w['islands']] if (q:=intersections(line,poly,True))]
            route['legs'].append({'id':f'trade_corridor_{i+1:02d}_leg_{j+1:02d}','from_location':a,'to_location':b,'chord_only':line,'surface_spans':cover,'travel_mode_hint':'marine_or_mixed_unresolved' if 'sea' in cover else 'overland_unresolved','river_intersections':hits(rs),'ridge_intersections':hits(ranges),'shore_intersections':shore,'bridge_ids':[],'pass_ids':[],'survey_status':'unsurveyed','playable':False})
        routes.append(route)
    missing=sorted(set(loc)-set(graph));connected=set();stack=[next(iter(graph))]
    while stack:
        cur=stack.pop()
        if cur in connected:continue
        connected.add(cur);stack.extend(graph[cur]-connected)
    # Planning queue references exact existing corridor legs; it does not grant
    # walkability, set a bridge site, or assert a surveyed elevation profile.
    nw_ids=['thanh_khe_thon','thanh_ha','van_lac']
    nw_legs=[l for a,b in zip(nw_ids,nw_ids[1:]) for r in routes for l in r['legs'] if {a,b}=={l['from_location'],l['to_location']}]
    survey_queue=[{'id':'survey_thanh_khe_northwest','status':'planned_unsurveyed','ordered_landmark_ids':nw_ids,
      'direction':'northwest','source_leg_ids':[l['id'] for l in nw_legs],
      'review_crossings':[{'leg_id':l['id'],'river_intersections':l['river_intersections'],'ridge_intersections':l['ridge_intersections']} for l in nw_legs],
      'requirements':['author elevation datum and samples before contour interpolation','verify drainage and crossings; select surveyed bridge/pass alignment before route becomes playable','author terrestrial vegetation/habitat polygons and resource sites, clipped to surveyed land','lock road endpoints, grade and collision on shared local edges; no macro-to-px assumption'],
      'surveyed_centerline':None,'macro_footprint':None,'playable':False}]
    # Existing east seam is a local coordinate link, distinct from macro NW plan.
    local_by_id={q['zone_id']:q for q in local}
    seam_audit=[]
    for a in cat['links']:
        if a.get('travel_mode')!='walk_seam' or a['status']!='active':continue
        p,q=[local_by_id[e['zone_id']] for e in a['ends']]
        # Derive surface edge coverage from authored path rectangles. A small gap
        # here describes art footprint only; server collider authority is separate.
        sy=a['global_seam_x'];lo,hi=a['corridor_y'];sides=[]
        for side in (p,q):
            ox,oy=side['exterior_origin_px'];local_x=sy-ox;local_y=[lo-oy,hi-oy]
            candidates=[]
            for i,r in enumerate(side['transport']['paths_local']):
                if r['y']>local_y[0]+1e-6 or r['y']+r['h']<local_y[1]-1e-6:continue
                distance=max(r['x']-local_x,local_x-(r['x']+r['w']),0)
                candidates.append((distance,i))
            gap,ordinal=min(candidates) if candidates else (None,None)
            sides.append({'zone_id':side['zone_id'],'local_seam_x':local_x,'local_corridor_y':local_y,'approach_path_source_ordinal':ordinal,'surface_gap_to_seam_px':gap,'collision_inferred_from_paint':False})
        entry={'link_id':a['id'],'global_seam_x':sy,'global_corridor_y':[lo,hi],'sides':sides,'grade_profile':None,'status':'actual_local_geometry'}
        if any(side['topography'].get('authored_elevation') for side in (p,q)):
            def height(side,y):
                e=side['topography'].get('authored_elevation')
                if not e:return 0.0
                ox,oy=side['exterior_origin_px'];step=e['spacing_px'];nx=e['columns'];j=min(e['rows']-2,int((y-oy)/step));f=(y-oy)/step-j;i=int((sy-ox)/step);h=e['heights_px']
                return h[j*nx+i]*(1-f)+h[(j+1)*nx+i]*f
            ys={lo,hi}
            for side in (p,q):
                e=side['topography'].get('authored_elevation')
                if e:
                    oy=side['exterior_origin_px'][1];ys.update(oy+j*e['spacing_px'] for j in range(e['rows']) if lo<=oy+j*e['spacing_px']<=hi)
            samples=[[y,height(p,y)] for y in sorted(ys)]
            if any(abs(z-height(q,y))>1e-6 for y,z in samples):raise ValueError('authored edge elevation discontinuity')
            entry['edge_height_profile']={'datum':'sea_level_v1','unit':'local_gameplay_px_z','samples_global_y_z':samples,'legacy_flat_side_zone_ids':[side['zone_id'] for side in (p,q) if not side['topography'].get('authored_elevation')],'status':'authored_local_edge_matched_not_macro_survey'}
        seam_audit.append(entry)
    return {'schema_version':1,'layer_revision':'0.1.0','realm_id':w['id'],'authority_scope':'canonical_references_and_topology_only_not_a_survey_or_playable_map',
      'source_sha256':{p:digest(p) for p in sorted(set(paths))},'coordinate_system':w['coordinate_system'],'macro_to_gameplay_scale':None,'vertical_datum':None,
      'status_definitions':{'canonical_geometry':'approved existing geometry unchanged','canonical_centerline':'approved existing polyline; no measured altitude','derived_topology':'exact geometric relation inferred from canonical coordinates','planned_corridor':'existing proposed sequence; no surveyed road','concept_theme':'canonical descriptive theme; actual coverage unknown','actual_local_geometry':'existing playable content coordinates in local px only','unknown':'no surveyed data; never generate as playable automatically'},
      'geography':{'continent':w['continent'],'islands':w['islands'],'regions':w['regions'],'locations':w['locations'],'spawn':w['spawn']},
      'topography':{'status':'canonical_geometry','ridges':[{'id':r['id'],'name':r['name'],'points':r['points'],'relative_profile_index':r['height'],'height_semantics':'dimensionless_visual_index_not_meters','elevation_samples':[],'passes':[]} for r in ranges.values()],'vertical_unit':None,'elevation_raster':None,'contours':[],'slope_raster':None,'survey_cells':[]},
      'hydrology':{'status':'derived_topology','rivers':rivers,'confluences':junctions,'basins':[],'lakes':[],'floodplains':[],'shoreline_source':'geography.continent/geography.islands','flow_grade_status':'unknown_without_elevation'},
      'transport':{'status':'planned_corridor','routes':routes,'graph':{k:sorted(v) for k,v in sorted(graph.items())},'connected_route_nodes':sorted(connected),'landmarks_without_route':missing,'surveyed_roads':[],'macro_bridges':[],'macro_passes':[],'macro_ferries':[],'survey_queue':survey_queue},
      'vegetation':{'status':'concept_theme','regions':[{'region_id':r['id'],'source_description':r['desc'],'surface_domain':THEMES[r['id']][0],'biome_theme_tags':THEMES[r['id']][1],'coverage_polygon':None,'canopy_density':None,'clip_terrestrial_layers_to_canonical_land':True} for r in w['regions']],'unassigned_islands':[a['id'] for a in w['islands'] if a['region_id']=='reserved'],'surveyed_cover_patches':[],'species_map':None},
      'habitat_resources':{'status':'concept_theme','region_theme_tags':[{'region_id':r['id'],'source_description':r['desc'],'theme_tags':THEMES[r['id']][2],'resource_deposit_geometry':None,'habitat_geometry':None,'spawn_distribution':None} for r in w['regions']],'surveyed_habitats':[],'surveyed_deposits':[]},
      'hierarchy':{'canonical_spawn_path':w['spawn']['hierarchy'],'provisional_countries':cat['countries'],'catalog_locations':cat['locations'],'outdoor_zone_ids':[z['id'] for z in exterior],'interior_zone_ids':[z['id'] for z in cat['zones'] if z.get('kind')=='interior' or z.get('floor') is not None],'private_spaces_are_macro_markers':False},
      'local_detail':{'status':'actual_local_geometry','zones':local,'exterior_walk_links':[a for a in cat['links'] if a.get('travel_mode')=='walk_seam' and a['status']=='active'],'unmapped_local_footprints_remain_null':True,'seam_audit':seam_audit},
      'lod_contract':[{'level':0,'scope':'realm_continent','features':['canonical coastline','islands','region labels','ridge and river centerlines','major landmarks'],'render_policy':'existing canonical geometry only'}, {'level':1,'scope':'region_country','features':['landmarks','planned corridor chords','biome theme labels','river topology'],'render_policy':'concept/planned distinguished; no filled authoritative cover/slope'}, {'level':2,'scope':'city_town_village','features':['surveyed elevation contours','real road graph','passes/bridges','forest and habitat polygons'],'render_policy':'show only authored/surveyed layer; unknown remains null'}, {'level':3,'scope':'local_zone_chunk','features':['actual local terrain paths','river and bridge intervals','trees/resource/spawn points'],'render_policy':'existing local coordinates, separate local viewport; no inferred macro footprint'}]}

if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');args=p.parse_args()
 data=encoded(build())
 if args.check:
    if not OUT.is_file() or OUT.read_bytes()!=data:raise SystemExit('stale/non-deterministic layers.json')
 else:OUT.write_bytes(data)
 print(f'PASS deterministic macro layers ({len(data)} bytes), no canonical changes')
