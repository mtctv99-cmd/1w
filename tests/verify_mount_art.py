"""Actual generated source/PNG acceptance, no fabricated animation frames."""
from pathlib import Path
from PIL import Image,ImageChops
import hashlib,json,itertools
root=Path(__file__).resolve().parents[1]
p=root if (root/'manifest.json').exists() else root/'art/source/traversal'
assets=root/'web/assets' if (root/'web/assets/mount-horse.png').exists() else p/'assets'
m=json.loads((p/'manifest.json').read_text())
assert len(m['assets'])==10
if p!=root:
 for ref,digest in m.get('reference_sha256',{}).items():
  assert hashlib.sha256((root/ref).read_bytes()).hexdigest()==digest
for src in m['sources']:
 f=p/src['file'];assert hashlib.sha256(f.read_bytes()).hexdigest()==src['sha256']
 assert list(Image.open(f).size)==src['dimensions']
all_hashes=set()
for a in m['assets']:
 f=assets/a['file']
 assert hashlib.sha256(f.read_bytes()).hexdigest()==a['sha256']
 im=Image.open(f);assert im.mode=='RGBA' and im.size==(a['width'],a['height'])
 alpha=im.getchannel('A');lo,hi=alpha.getextrema()
 assert lo==0 and hi>30
 if a['type']!='ground-shadow':assert hi==255
 if a['type']=='mount-composite':
  assert a['ground_pivot_xy']==[48,76]
  visible_frames=[]
  for r in range(4):
   row=[]
   for c in range(4):
    tile=im.crop((c*96,r*96,(c+1)*96,(r+1)*96))
    alpha=tile.getchannel('A')
    assert alpha.getextrema()==(0,255)
    bbox=alpha.point(lambda n:255 if n>120 else 0).getbbox()
    assert bbox and bbox[0]>0 and bbox[1]>0 and bbox[2]<96 and bbox[3]<96
    if a['id']=='mount-horse':
     assert 74<=bbox[3]<=77,'horse planted feet remain at actual ground anchor'
    else:
     assert bbox[3]<76,'flying sword actual art stays above ground'
     assert 10<=bbox[3]-a['platform_pivot_xy'][1]+4<=14,'sword hilt/tip art remains below platform but clear of ground'
    # Composite to common opaque background before hashing/diffing so hidden
    # RGB noise under transparent pixels cannot masquerade as a new pose.
    bg=Image.new('RGBA',tile.size,(60,75,55,255));bg.alpha_composite(tile);rgb=bg.convert('RGB')
    row.append(rgb)
    hash_=hashlib.sha256(rgb.tobytes()).hexdigest()
    assert hash_ not in all_hashes,'visibly duplicate pose'
    all_hashes.add(hash_)
   for x,y in itertools.combinations(row[1:],2):
    d=ImageChops.difference(x,y)
    assert sum(max(pixel)>20 for pixel in (d.get_flattened_data() if hasattr(d,'get_flattened_data') else d.getdata()))>=24,'three travel poses must visibly differ'
else:
 assert len(all_hashes)==32
print('PASS 10 true RGBA runtime assets, 32 distinct visible mounted cels, all no clipping and stable actual ground/platform anchors, all SHA/source provenance exact')
