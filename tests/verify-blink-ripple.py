"""Actual generated source provenance and all four distinct transparent cels."""
from pathlib import Path
import hashlib,json
from PIL import Image
root=Path(__file__).resolve().parents[1]
m=json.loads((root/'web/assets/blink-ripple-manifest.json').read_text())
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
src=root/m['source'];out=root/m['file']
assert sha(src)==m['source_sha256'] and sha(out)==m['sha256']
im=Image.open(src).convert('RGBA');atlas=Image.open(out).convert('RGBA')
assert atlas.size==(256,64) and m['pivot']==[32,32]
cels=[]
for f in m['frames']:
 c=im.crop(f['crop']);c.putalpha(c.getchannel('A').point(lambda a:a if a>=64 else 0))
 expected=c.resize((64,64),Image.Resampling.NEAREST); actual=atlas.crop((f['frame']*64,0,(f['frame']+1)*64,64))
 assert expected.tobytes()==actual.tobytes();bbox=actual.getchannel('A').getbbox()
 assert list(bbox)==f['alpha_bbox'] and bbox[0]>0 and bbox[1]>0 and bbox[2]<64 and bbox[3]<64
 cels.append(actual.tobytes())
assert len(set(cels))==4
print('PASS actual original ImageGen source hash, exact four distinct native transparent crop/nearest cels, common center pivot')
