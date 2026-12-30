"""Compact static cartography from authoritative owner chunk records."""
from pathlib import Path
import argparse,hashlib,json
ROOT=Path(__file__).resolve().parents[2]
def read(path):return json.loads(path.read_text())
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()
def build():
    index=ROOT/'web/chunks/index.json';manifest=read(index);zones=[]
    registry=read(ROOT/'content/world-catalog.json');actual={z['id'] for z in registry['zones'] if z.get('status')=='active' and z.get('space_id')=='thanh_khe_exterior'}
    for z in manifest['zones']:
        if z.get('space_id')!='thanh_khe_exterior':continue
        assert z['zone_id'] in actual, f'Unbuilt or unknown exterior owner: {z["zone_id"]}'
        # Interior floors have separate spaces, never included in exterior atlas.
        entries={};seen=set();chunks=[]
        for c in z['chunks']:
            p=ROOT/'web/chunks'/c['path']
            assert sha(p)==c['sha256'] and p.stat().st_size==c['bytes']
            data=read(p);assert data['source_revision']==z['source_revision']
            assert data['zone_id']==z['zone_id'] and data['bounds_px']==c['bounds_px']
            owned=set(data['owned_ids'])
            for r in data['records']:
                if r['id'] not in owned:continue
                assert r['owner']==[c['cx'],c['cy']] and r['id'] not in seen
                seen.add(r['id'])
                cat=r['category'];d=r['data']
                # Retain exact source rectangle/outline/points, resource/door
                # locations but not runtime state, descriptions or interactions.
                if cat not in ('buildings','paths','trees','props','pois','field_habitats','ground_patches','river_source'):continue
                if cat=='props' and d['kind'] not in ('pine','tree','bamboo','cherry','forest-pine','forest-broadleaf','forest-pine-cluster','forest-tree-cluster','rock','forest-boulder','forest-rock-cluster'):continue
                keys=('id','kind','name','x','y','w','h','radius','art_width','bounds','surface','surface_outline','flow')
                out={'key':r['id'],'source_ordinal':r['source_ordinal'],**{k:d[k] for k in keys if k in d}}
                entries.setdefault(cat,[]).append(out)
            chunks.append({k:c[k] for k in ('cx','cy','bounds_px','path','sha256')})
        for k in entries:entries[k].sort(key=lambda r:r['source_ordinal'])
        zones.append({'id':z['zone_id'],'name':z['name'],'origin_px':z['exterior_origin_px'],'size_px':[z['width_px'],z['height_px']],'tile_px':z['tile_px'],'spawn_px':z['spawn_px'],'river':z['river'],'source_revision':z['source_revision'],'chunks':chunks,'records':entries,**({'elevation':z['elevation']} if z.get('elevation') else {})})
    ids={z['id'] for z in zones};assert {'thanh_khe_thon','thanh_khe_ngoai_vuc'}<=ids
    assert len(ids)==len(zones)
    assert ids==actual, 'Active exterior registry and owner chunks disagree'
    bounds=[min(z['origin_px'][0] for z in zones),min(z['origin_px'][1] for z in zones),max(z['origin_px'][0]+z['size_px'][0] for z in zones),max(z['origin_px'][1]+z['size_px'][1] for z in zones)]
    links=[l for l in manifest['links'] if l['travel_mode']=='walk_seam' and l['status']=='active' and all(e['zone_id'] in {z['id'] for z in zones} for e in l['ends'])]
    assert len(links)==len(zones)-1 # connected authored exterior spine; no orphan zone
    # Optional visual derivative only. Never substitute mismatched/stale ground
    # images for source cartography. Index is compact; no raster reads in macro UI.
    ground_path=ROOT/'web/ground/index.json';ground_tiles=[]
    if ground_path.is_file():
        ground=read(ground_path);by={(z['id'],c['cx'],c['cy']):(z,c) for z in zones for c in z['chunks']}
        assert ground.get('schema_version')==1
        inputs_current=all((ROOT/p).is_file() and sha(ROOT/p)==digest for p,digest in ground.get('renderer_inputs',[])) and bool(ground.get('renderer_inputs'))
        for e in ground['entries'] if inputs_current else []:
            # Isometric/vertical projected rasters have a different Y mapping
            # and cannot be stretched into a logical top-down local map.
            if e.get('projected_top_px') is not None:continue
            pair=by.get((e['zone_id'],e['cx'],e['cy']))
            if not pair:continue
            z,c=pair;x,y,r,b=c['bounds_px']
            if e['source_revision']!=z['source_revision'] or e['chunk_sha256']!=c['sha256'] or e['renderer_revision']!=ground['renderer_revision']:continue
            image=ROOT/'web/ground'/e['path']
            if not image.is_file() or image.stat().st_size!=e['bytes'] or sha(image)!=e['sha256'] or [e['width_px'],e['height_px']]!=[r-x,b-y]:continue
            ground_tiles.append({**{k:e[k] for k in ('zone_id','cx','cy','path','sha256','bytes','width_px','height_px','source_revision','chunk_sha256','renderer_revision')},'bounds_px':[x+z['origin_px'][0],y+z['origin_px'][1],r+z['origin_px'][0],b+z['origin_px'][1]]})
    return {'schema_version':1,'status':'actual_authored_exterior_geometry_static','space_id':'thanh_khe_exterior','units':'local_gameplay_px','origin_orientation':'x_east_y_south','macro_scale':None,'bounds_px':bounds,'chunk_manifest_sha256':sha(index),'zones':zones,'links':links,'ground_tiles':ground_tiles,'texture_sources':{f'./assets/terrain/{name}.png':sha(ROOT/f'web/assets/terrain/{name}.png') for name in ('natural-grass','natural-forest','natural-earth','water')}}
def main():
    p=argparse.ArgumentParser();p.add_argument('--check',action='store_true');a=p.parse_args()
    path=ROOT/'web/local-atlas.json';blob=json.dumps(build(),ensure_ascii=False,separators=(',',':'))+'\n'
    if a.check:assert path.read_text()==blob,'local atlas stale'
    else:path.write_text(blob)
    print(f'PASS local atlas: {len(blob.encode())} bytes, {len(json.loads(blob)["zones"])} exterior zones; source verified')
if __name__=='__main__':main()
