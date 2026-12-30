"""Actual ImageGen source and round four-state art pixel provenance."""
from pathlib import Path
from PIL import Image
import hashlib,json
root=Path(__file__).resolve().parents[1]
manifest=root/'web/assets/ui/thuy-mac/skill-round-manifest.json'
m=json.loads(manifest.read_text())
src=root/m['source'];assert hashlib.sha256(src.read_bytes()).hexdigest()==m['source_sha256']
source=Image.open(src).convert('RGBA')
assert {s['state'] for s in m['states']}=={'normal','active','disabled','empty'}
hashes=set()
main=json.loads((root/'web/assets/manifest.json').read_text())['assets']
ui=json.loads((root/'web/assets/ui/manifest.json').read_text())['assets']
for s in m['states']:
    p=root/s['file'];actual=hashlib.sha256(p.read_bytes()).hexdigest()
    assert actual==s['sha256'] and actual not in hashes;hashes.add(actual)
    im=Image.open(p);assert im.mode=='RGBA' and im.size==(64,64)
    alpha=im.getchannel('A');assert alpha.getextrema()==(0,255)
    # Cropped pixels are source-exact, not vector ornaments synthesized in code.
    assert im.tobytes()==source.crop(tuple(s['source_crop'])).resize((64,64),Image.Resampling.NEAREST).tobytes()
    for assets,prefix in [(main,'web/assets/'),(ui,'web/assets/ui/')]:
        e=next(a for a in assets if a.get('file')==s['file'].removeprefix(prefix))
        assert e['sha256']==actual and e['source']==m['source']
print('PASS four distinct transparent ImageGen skill state surfaces, exact source crops and SHA in both manifests.')
