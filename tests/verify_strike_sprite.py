"""Inspect actual generated art as an RGBA runtime atlas."""
from pathlib import Path
from PIL import Image
import hashlib
p=Path(__file__).resolve().parents[1]
im=Image.open(p/'web/assets/swordsman-strike.png')
assert im.mode=='RGBA' and im.size==(256,256)
digests=[]
for r in range(4):
 for c in range(4):
  tile=im.crop((c*64,r*64,c*64+64,r*64+64))
  a=tile.getchannel('A')
  assert a.getextrema()==(0,255)
  bbox=a.point(lambda a:255 if a>124 else 0).getbbox()
  assert bbox and bbox[0]>0 and bbox[1]>0 and bbox[2]<64 and bbox[3]<64
  assert 42<=bbox[3]<=49,(r,c,bbox)
  digests.append(hashlib.sha256(tile.tobytes()).hexdigest())
assert len(set(digests))==16,'All 16 cels must be distinct'
print('PASS actual generated body art: sixteen unique true-RGBA cels, no clipped frames, aligned feet')
