"""Validate actual generated texture/prop provenance and tile edges for Alpha 0.9."""
from pathlib import Path
from PIL import Image, ImageChops
import hashlib,json
import numpy as np
R=Path(__file__).resolve().parents[1]
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def manifest(p):return json.loads((R/p).read_text())
main={a['file']:a for a in manifest('web/assets/manifest.json')['assets']}
def blend_edge(img,feather=5):
    pix=img.load()
    def mix(a,b,amount):
        c,d=pix[a],pix[b];m=[(x+y+1)//2 for x,y in zip(c,d)]
        pix[a]=tuple(round(x+(v-x)*amount) for x,v in zip(c,m))
        pix[b]=tuple(round(x+(v-x)*amount) for x,v in zip(d,m))
    for x in range(feather):
        for y in range(img.height):mix((x,y),(img.width-1-x,y),(1-x/feather)**2)
    for y in range(feather):
        for x in range(img.width):mix((x,y),(x,img.height-1-y),(1-y/feather)**2)
    return img
natural=manifest('art/source/natural-terrain/manifest.json')
source=R/'art/source/natural-terrain/terrain-natural-atlas.png'
assert sha(source)==natural['source_sha256']
raw=Image.open(source).convert('RGB');assert list(raw.size)==natural['source_dimensions']
for a in natural['assets']:
    p=R/'web/assets'/a['file'];im=Image.open(p)
    assert sha(p)==a['sha256']==main[a['file']]['sha256']
    assert im.mode=='RGB' and im.size==(128,128)
    exp=blend_edge(raw.crop(tuple(a['source_rect_xyxy'])).resize((128,128),Image.Resampling.NEAREST))
    assert im.tobytes()==exp.tobytes(),a['file']
    assert not ImageChops.difference(im.crop((0,0,1,128)),im.crop((127,0,128,128))).getbbox()
    assert not ImageChops.difference(im.crop((0,0,128,1)),im.crop((0,127,128,128))).getbbox()
props=['pine','broadleaf','pine-cluster','tree-cluster','boulder','leaf-cover','scree-patch','riverbank']
source_root=R/'art/source/forest-meadow';pack=manifest('art/source/forest-meadow/manifest.json')
source_meta={s['file']:s for s in pack['sources']}
for n in props:
    ident='forest-'+n;file='prop-'+ident+'.png';p=R/'web/assets'/file
    a=next(x for x in pack['assets'] if x['id']==ident)
    assert sha(p)==a['sha256']==main[file]['sha256']
    raw_path=source_root/a['source'];assert sha(raw_path)==source_meta[a['source']]['sha256']
    raw=Image.open(raw_path).convert('RGBA').crop(tuple(a['source_rect_xyxy']))
    raw.putalpha(raw.getchannel('A').point(lambda al:0 if al<24 else 255 if al>=245 else al))
    im=Image.open(p);assert im.mode=='RGBA' and im.size==(a['width'],a['height'])
    alpha=np.asarray(im.getchannel('A'))
    assert alpha.min()==0 and alpha.max()>=245 and not alpha[0].any() and not alpha[-1].any() and not alpha[:,0].any() and not alpha[:,-1].any()
    w=round(raw.width*a['uniform_scale']);h=round(raw.height*a['uniform_scale'])
    exp=Image.new('RGBA',im.size);exp.alpha_composite(raw.resize((w,h),Image.Resampling.NEAREST),(im.width//2-w//2,im.height-1-h))
    assert im.tobytes()==exp.tobytes(),ident
    assert a['anchor_xy']==[im.width//2,im.height-1]
assert len(natural['assets'])==4
print('PASS actual Alpha0.9 4 generated 128px repeating texture and 8 native forest prop hashes, source pixel provenance, repeat edges, exact true alpha and feet pivots, main manifest.')
