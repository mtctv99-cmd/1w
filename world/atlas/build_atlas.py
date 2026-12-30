"""Build an offline, self-contained atlas; no coordinate transformation or generated geographic data."""
from pathlib import Path
import json, base64
p=Path(__file__).resolve().parent
world=json.loads((p/'world-layout.json').read_text())
field=json.loads((p/'field.json').read_text())
assert world['coordinate_system']['bounds']==[0,0,12000,8000]
assert field['id']=='thanh_khe_ngoai_vuc'
# Actual field metadata only; other content belongs to gameplay runtime.
field={k:field[k] for k in ('id','name','macro_position')}
art=base64.b64encode((p/'terrain-textures.png').read_bytes()).decode('ascii')
const=lambda n,v:f'const {n}={json.dumps(v,ensure_ascii=False,separators=(",",":"))};\n'
geometry=(p/'atlas-geometry.js').read_text()
script=const('WORLD',world)+const('FIELD',field)+const('ART','data:image/png;base64,'+art)+'// GEOMETRY_START\n'+geometry+'// GEOMETRY_END\n'+(p/'atlas-render.js').read_text()+(p/'atlas-interaction.js').read_text()
prefix=(p/'template-prefix.html').read_text()
for name in ('button','button-active','frame-panel','title'):
    embedded=base64.b64encode((p/'ui'/f'{name}.png').read_bytes()).decode('ascii')
    prefix=prefix.replace(f"assets/ui/{name}.png",'data:image/png;base64,'+embedded)
for name in ('panel','button','button-active','map-frame'):
    embedded=base64.b64encode((p/'ui'/'thuy-mac'/f'{name}.png').read_bytes()).decode('ascii')
    prefix=prefix.replace(f"assets/ui/thuy-mac/{name}.png",'data:image/png;base64,'+embedded)
html=prefix+'<script>\n'+script+'\n</script></body></html>\n'
(p/'world-map.html').write_text(html)
