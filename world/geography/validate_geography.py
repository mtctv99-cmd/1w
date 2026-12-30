#!/usr/bin/env python3
"""Independent invariants, exact geometry, source freshness and schema validation."""
from pathlib import Path
import hashlib,json
from collections import Counter
from jsonschema import Draft202012Validator
from build_geography import build,encoded,read,digest,ROOT,OUT
from geometry import edges,on,intersections,land_class,spans

def need(test,msg):
    if not test:raise ValueError(msg)

def validate(d):
    schema=json.loads((OUT.parent/'schema.json').read_text());Draft202012Validator.check_schema(schema);Draft202012Validator(schema).validate(d)
    w=read('world/world-layout.json');cat=read('content/world-catalog.json')
    need(digest('world/world-layout.json')=='956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169','canonical macro geography moved')
    need(w==read('content/world-layout.json'),'source copies drift');need(cat['geography_sha256']==digest('world/world-layout.json'),'catalog geography hash drift')
    for p,h in d['source_sha256'].items():need(digest(p)==h,'stale input '+p)
    for k in ('continent','islands','regions','locations','spawn'):need(d['geography'][k]==w[k],'canonical geometry '+k)
    need(d['coordinate_system']==w['coordinate_system'],'coordinate drift'); need(d['macro_to_gameplay_scale'] is None and d['vertical_datum'] is None,'invented conversion/datum')
    polys=[w['continent']['coastline']]+[a['polygon'] for a in w['islands']];loc={p['id']:p for p in w['locations']}
    need(len(loc)==19 and len(polys)==11 and len(w['regions'])==6,'canonical counts')
    for a in loc.values():need(land_class(a['world_position'],polys) in ('land','shore'),'landmark off land '+a['id'])
    catloc={p['id']:p for p in cat['locations']};need(set(catloc)==set(loc),'catalog landmark IDs')
    for k,v in catloc.items():
        need(v['world_position']==loc[k]['world_position'],'catalog anchor moved '+k)
        seen={k};p=v.get('parent_location_id')
        while p:
            need(p in catloc and p not in seen,'catalog parent broken/cyclic');seen.add(p);p=catloc[p].get('parent_location_id')
    topo=d['topography'];peak={r['id']:r for r in w['mountain_ranges']};need(len(topo['ridges'])==4,'ridge count')
    for r in topo['ridges']:
        src=peak[r['id']];need(r['points']==src['points'] and r['relative_profile_index']==src['height'],'ridge moved or relative height changed')
        need(r['height_semantics']=='dimensionless_visual_index_not_meters' and not r['elevation_samples'],'fake surveyed height')
        need(all(land_class(p,polys)!='sea' for p in r['points']),'ridge point outside land')
    rivers={r['id']:r for r in d['hydrology']['rivers']};src_r={r['id']:r for r in w['rivers']};need(set(rivers)==set(src_r),'river IDs')
    drainage={};river_pairs=[]
    for k,r in rivers.items():
        line=r['points'];need(line==src_r[k]['points'],'river moved '+k)
        need(land_class(line[0],polys)=='land','head not inland '+k)
        ordered=spans(line,polys);need(ordered==r['ordered_surface_spans'],'surface spans incorrect '+k)
        need(not ('sea' in ordered and 'land' in ordered[ordered.index('sea')+1:]),'river re-enters land '+k)
        receiver=r['receiver'];need(receiver['point']==line[-1],'receiver moves endpoint')
        if receiver['kind']=='river':
            other=receiver['river_id'];idx=receiver['vertex_index'];need(other in rivers and other!=k,'invalid downstream');need(rivers[other]['points'][idx]==line[-1],'confluence not exact vertex')
            drainage[k]=other;river_pairs.append((k,other,tuple(line[-1])))
        else:
            need(receiver['kind']=='marine_unassigned','unexpected terminal unresolved');need(land_class(line[-1],polys) in ('shore','sea'),'marine mouth inland')
            need(bool(intersections(line,polys[0],True)),'marine receiver lacks coast intersection')
        need(r['flow_grade_verified'] is False and all(r[q] is None for q in ('basin_polygon','source_elevation','mouth_elevation','discharge','width_macro')),'false hydrological survey claims')
    for k in drainage:
        seen=set();cur=k
        while cur in drainage:need(cur not in seen,'drainage cycle');seen.add(cur);cur=drainage[cur]
    need(river_pairs==[('thanh_khe','thien_ha',(5320,4140))],'canonical confluence changed')
    # Verify all cross-river intersections are exactly the documented junction.
    ids=list(rivers);actual=[]
    for i,k in enumerate(ids):
        for j in ids[i+1:]:
            for p in intersections(rivers[k]['points'],rivers[j]['points']):actual.append((frozenset((k,j)),tuple(p)))
    need(actual==[(frozenset(('thanh_khe','thien_ha')),(5320,4140))],'unresolved extra river crossing')
    transport=d['transport'];need([r['waypoint_ids'] for r in transport['routes']]==w['proposed_trade_routes'],'route order/anchor IDs changed')
    adjacency={};edge_count=0;river_hits=0;ridge_hits=0;sea_legs=0
    for route in transport['routes']:
        seq=route['waypoint_ids'];need(len(route['legs'])==len(seq)-1,'route legs count')
        for (a,b),leg in zip(zip(seq,seq[1:]),route['legs']):
            need((leg['from_location'],leg['to_location'])==(a,b),'bad path endpoints');need(leg['chord_only']==[loc[a]['world_position'],loc[b]['world_position']],'invented road route')
            need(not leg['playable'] and not leg['bridge_ids'] and not leg['pass_ids'],'planned route falsely playable/surveyed')
            adjacency.setdefault(a,set()).add(b);adjacency.setdefault(b,set()).add(a);edge_count+=1
            river_hits+=len(leg['river_intersections']);ridge_hits+=len(leg['ridge_intersections']);sea_legs+=int('sea' in leg['surface_spans'])
    need(transport['graph']=={k:sorted(v) for k,v in sorted(adjacency.items())},'route graph mismatch')
    visited=set();todo=[next(iter(adjacency))]
    while todo:
        v=todo.pop()
        if v not in visited:visited.add(v);todo.extend(adjacency[v]-visited)
    need(visited==set(adjacency) and set(transport['connected_route_nodes'])==visited,'route network disconnected')
    need(set(transport['landmarks_without_route'])==set(loc)-visited,'missing explicit isolated landmarks')
    # Northwest planned expansion is distinct from current eastward local seam.
    nx=['thanh_khe_thon','thanh_ha','van_lac'];p=[loc[k]['world_position'] for k in nx]
    need(p==[[6300,4100],[6100,3940],[5720,3740]],'NW corridor anchors drift')
    need(all(b[0]<a[0] and b[1]<a[1] for a,b in zip(p,p[1:])),'northwest direction incorrect')
    need(nx[1] in adjacency[nx[0]] and nx[2] in adjacency[nx[1]],'NW route not connected')
    need({k for k,v in catloc.items() if v['status']=='active'}=={'thanh_khe_thon','thanh_ha'},'only approved active local settlement anchors')
    need(d['hierarchy']['catalog_locations']==cat['locations'],'macro active status differs from authoritative catalog')
    actual_town=next((z for z in cat['zones'] if z['id']=='thanh_ha_tran'),None)
    need(actual_town is not None and actual_town['status']=='active' and actual_town['location_id']=='thanh_ha','Thanh Hà anchor requires actual active ward, not planned macro route')
    need(catloc['van_lac']['status']=='planned','future Vân Lạc falsely playable')
    plan=transport['survey_queue'][0];need(plan['ordered_landmark_ids']==nx and plan['direction']=='northwest' and not plan['playable'] and plan['surveyed_centerline'] is None,'invalid NW survey queue')
    need(any(hit['feature_id']=='thanh_khe' for r in plan['review_crossings'] for hit in r['river_intersections']),'NW planned crossing missing')
    biome=d['vegetation'];known={r['id']:r for r in w['regions']}
    need({r['region_id'] for r in biome['regions']}==set(known),'region biome coverage IDs')
    for r in biome['regions']:need(r['source_description']==known[r['region_id']]['desc'] and r['coverage_polygon'] is None and r['canopy_density'] is None,'invented vegetation cover')
    need([r['region_id'] for r in biome['regions'] if r['surface_domain']=='mixed_marine']==['dong_hai'],'marine vegetation domain')
    need(set(biome['unassigned_islands'])=={i['id'] for i in w['islands'] if i['region_id']=='reserved'},'reserved islands assigned fake habitat')
    for r in d['habitat_resources']['region_theme_tags']:need(r['source_description']==known[r['region_id']]['desc'] and r['resource_deposit_geometry'] is None and r['habitat_geometry'] is None and r['spawn_distribution'] is None,'fake habitat/deposits')
    zones={z['id']:z for z in cat['zones']};local=d['local_detail'];need(set(q['zone_id'] for q in local['zones'])=={z['id'] for z in zones.values() if z.get('kind')!='interior' and z['status']=='active'},'local map list incorrect')
    need(set(d['hierarchy']['interior_zone_ids'])=={z['id'] for z in zones.values() if z.get('kind')=='interior'},'interior count or false macro pins')
    bridges=0;resources=0
    for q in local['zones']:
        z=zones[q['zone_id']];data=read(q['source']);need(q['macro_anchor']==z['macro_position'] and q['macro_footprint'] is None and q['macro_units_per_local_px'] is None,'invented macro projection')
        need(q['transport']['paths_local']==data['paths'] and q['hydrology']['river_local']==data['river'],'local geometry changed')
        if data.get('elevation'):need(q['topography'].get('authored_elevation')==data['elevation'] and q['hydrology'].get('local_water')==data['elevation']['water'],'local elevation/water changed')
        for b in q['transport']['bridges']:
            lo,hi=b['interval_local_y'];need(0<=lo<hi<=data['height'] and b['path_source_ordinals'],'bridge has no authored path across actual river');bridges+=1
        for n in q['habitats_resources']['resource_nodes_local']:
            x,y=n['position_local_px'];need(0<=x<=data['width'] and 0<=y<=data['height'],'resource off local map');need(any(p['id']==n['id'] and p['kind']==n['kind'] and [p['x'],p['y']]==[x,y] for p in data['pois']),'resource fake');resources+=1
    links=local['exterior_walk_links'];by={l['id']:l for l in links}
    need(set(by)=={l['id'] for l in cat['links'] if l.get('travel_mode')=='walk_seam' and l['status']=='active'},'local walk registry mismatch')
    link=by['thanh_khe_east'];town,field=zones['thanh_khe_thon'],zones['thanh_khe_ngoai_vuc'];need(field['macro_position'][0]>town['macro_position'][0],'field not east')
    need(town['exterior_origin_px']==[0,0] and field['exterior_origin_px']==[1024,-135] and link['global_seam_x']==1024 and link['corridor_y']==[266,296],'local seam changed')
    need(field['width_px']==1280 and town['width_px']==1024,'local width changed')
    audits={a['link_id']:a for a in local['seam_audit']};need(set(audits)==set(by),'seam audit registry mismatch')
    for audit in audits.values():
        need(audit['grade_profile'] is None and len(audit['sides'])==2,'invalid seam audit')
        for side in audit['sides']:need(side['approach_path_source_ordinal'] is not None and side['surface_gap_to_seam_px']>=0 and not side['collision_inferred_from_paint'],'invalid approach evidence')
    if 'thanh_khe_west' in by:
        z=zones['thanh_khe_tay_lo'];l=by['thanh_khe_west'];a=audits[l['id']]
        need(z['exterior_origin_px']==[-1280,-135] and z['width_px']==1280 and z['height_px']==832 and z.get('macro_visibility')=='parent_only','west geometry/parent marker changed')
        need(l['global_seam_x']==0 and l['corridor_y']==[266,296],'west shared edge changed')
        need(a.get('edge_height_profile',{}).get('samples_global_y_z') and all(v==0 for _,v in a['edge_height_profile']['samples_global_y_z']),'west edge height mismatch')
    need([v['level'] for v in d['lod_contract']]==[0,1,2,3],'LOD hierarchy drift')
    # Derived payload must reproduce byte-for-byte from inputs after all semantic checks.
    need(encoded(d)==encoded(build()),'derived layer mismatch')
    return {'routes':len(transport['routes']),'legs':edge_count,'connected_route_nodes':len(visited),'river_crossing_evidence':river_hits,'ridge_crossing_evidence':ridge_hits,'marine_or_mixed_legs':sea_legs,'local_bridges':bridges,'actual_local_resources':resources,'interiors_excluded':len(d['hierarchy']['interior_zone_ids'])}

if __name__=='__main__':
 d=json.loads(OUT.read_text());result=validate(d)
 need(OUT.read_bytes()==encoded(d),'non-canonical serialized bytes')
 print('PASS schema/source locks/canonical geometry/drainage/graph/biomes/local details/NW-vs-east separation: '+json.dumps(result,ensure_ascii=False,sort_keys=True))
