"""Build the atlas and static tiles; canonical world/catalog remain the source of all geometry."""
from pathlib import Path
import json, base64, hashlib, shutil
p=Path(__file__).resolve().parent
world_source=p/'../../content/world-layout.json'
catalog_source=p/'../../content/world-catalog.json'
world=json.loads(world_source.read_text())
catalog=json.loads(catalog_source.read_text())
master=json.loads((p/'../geography/master.json').read_text())
assert master['source_sha256']['world/world-layout.json']==hashlib.sha256(world_source.read_bytes()).hexdigest()
assert json.loads((p/'world-layout.json').read_text())==world
assert json.loads((p/'world-catalog.json').read_text())==catalog
assert world['coordinate_system']['bounds']==[0,0,12000,8000]
assert catalog['realm_id']==world['id']
# Registry supplies active-zone status instead of a hand-coded field anchor.
tile_dir=p/'atlas-tiles'
tiles=json.loads((tile_dir/'manifest.json').read_text())
assert tiles['world_sha256']==hashlib.sha256(world_source.read_bytes()).hexdigest()
assert tiles['master_sha256']==hashlib.sha256((p/'../geography/master.json').read_bytes()).hexdigest()
assert tiles['generated_source_sha256']==hashlib.sha256((p/'terrain-textures-source.png').read_bytes()).hexdigest()
assert tiles['bounds']==world['coordinate_system']['bounds']
for level in tiles['levels']:
    for tile in level['tiles']:
        asset=tile_dir/tile['path']
        assert hashlib.sha256(asset.read_bytes()).hexdigest()==tile['sha256'],asset
from build_local_atlas import build as build_local_atlas
local_path=p/'../../web/local-atlas.json'
local_path.write_text(json.dumps(build_local_atlas(),ensure_ascii=False,separators=(',',':'))+'\n')
local_meta={'sha256':hashlib.sha256(local_path.read_bytes()).hexdigest(),'chunk_manifest_sha256':json.loads(local_path.read_text())['chunk_manifest_sha256'],'zone_ids':[z['id'] for z in json.loads(local_path.read_text())['zones']]}
loader=(p/'tile-layer.mjs').read_text().replace('export function ', 'function ').replace('export class ', 'class ')
const=lambda n,v:f'const {n}={json.dumps(v,ensure_ascii=False,separators=(",",":"))};\n'
geometry=(p/'atlas-geometry.js').read_text()
script=const('WORLD',world)+const('CATALOG',catalog)+const('TILES',tiles)+const('MASTER',master)+const('LOCAL_ATLAS_META',local_meta)+loader+'\n'+'// GEOMETRY_START\n'+geometry+'// GEOMETRY_END\n'+(p/'atlas-render.js').read_text()+(p/'local-camera.js').read_text()+(p/'local-ground.js').read_text()+(p/'local-atlas.js').read_text()+(p/'atlas-interaction.js').read_text()
prefix=(p/'template-prefix.html').read_text()
for name in ('button','button-active','frame-panel','title'):
    embedded=base64.b64encode((p/'ui'/f'{name}.png').read_bytes()).decode('ascii')
    prefix=prefix.replace(f"assets/ui/{name}.png",'data:image/png;base64,'+embedded)
for name in ('panel','button','button-active','map-frame'):
    embedded=base64.b64encode((p/'ui'/'thuy-mac'/f'{name}.png').read_bytes()).decode('ascii')
    prefix=prefix.replace(f"assets/ui/thuy-mac/{name}.png",'data:image/png;base64,'+embedded)
html=prefix+'<script>\n'+script+'\n</script></body></html>\n'
(p/'world-map.html').write_text(html)

web=p/'../../web'
web.mkdir(exist_ok=True)
(web/'world-map.html').write_text(html)
shutil.copytree(tile_dir,web/'atlas-tiles',dirs_exist_ok=True)
