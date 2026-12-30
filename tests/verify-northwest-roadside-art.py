"""Independent exact-source art contract, not a runtime/scene QA certification."""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image

p=argparse.ArgumentParser(); p.add_argument('root', nargs='?', type=Path, default=Path(__file__).resolve().parents[1]); a=p.parse_args(); root=a.root
manifest=json.loads((root/'web/assets/northwest-roadside-art-manifest.json').read_text())
sha=lambda x:hashlib.sha256((root/x).read_bytes()).hexdigest()
assert len(manifest['entries'])==2
keys=set()
for e in manifest['entries']:
    key=e['art_key']; assert key not in keys; keys.add(key)
    assert sha(e['source'])==e['source_sha256'],key+' source hash mismatch'
    assert sha(e['file'])==e['sha256'],key+' runtime hash mismatch'
    s=Image.open(root/e['source']); assert s.mode=='RGBA' and list(s.size)==e['source_size'],key
    assert s.getchannel('A').getextrema()==(0,255),key
    n=Image.open(root/e['file']); assert n.mode=='RGBA' and list(n.size)==e['native'],key
    x0,y0,x1,y1=e['crop']; w,h=e['native']
    assert 0<=x0<x1<=s.width and 0<=y0<y1<=s.height and (x1-x0)*h==(y1-y0)*w,key+' ratio crop'
    assert s.crop(tuple(e['crop'])).resize(tuple(e['native']),Image.Resampling.NEAREST).tobytes()==n.tobytes(),key+' not exact source crop'
    alpha=n.getchannel('A'); assert alpha.getextrema()[0]==0 and alpha.getextrema()[1]>=250,key
    assert e['pivot']==[w//2,h-1],key+' pivot'
    visible=alpha.point(lambda value:255 if value>=170 else 0).getbbox(); assert visible and visible[2]-visible[0]>=w*.8 and visible[3]-visible[1]>=h*.9,key+' silhouette unexpectedly clipped/small'
    assert not any(a>=170 and ((r>100 and r>g+80 and r>b+80)or(b>100 and b>r+80 and b>g+80)) for r,g,b,a in n.getdata()), key+' visible red/blue key fringe'
    if e['door']:
        fw,fh=e['footprint']; rw,rh=e['floor']; assert fw+4==w and fw-rw==16 and fh-rh==16,key
        d=tuple(e['door']); dw=d[2]-d[0];dh=d[3]-d[1]; offset=(d[0]+d[2])/2-w/2
        assert (dw,dh)==tuple(e['door_size']) and dw>=30 and dh>=32 and abs(offset)<=4 and offset==e['door_center_offset'],key
        assert all(a0>=170 and max(r,g,b)<120 for r,g,b,a0 in n.crop(d).getdata()),key+' entrance not opaque dark'
        assert d[3]>=h*.8 and d[1]>h*.5,key+' doorway not aligned to front/base'
        print(f'PASS {key} source+native {w}×{h}, doorway {dw}×{dh}, center offset {offset}, walls8px each')
    else:
        assert e['art_width']==w and e['block_size']==[28,16] and h==32,key+' prop scale'
        # Canvas under the awning is genuinely transparent, not a fabricated blocked panel.
        assert alpha.crop((8,14,28,20)).getextrema()[0]==0,key+' awning lacks open alpha'
        print(f'PASS {key} source+native {w}×{h}, transparent stall and distinct authored blocker')
print('PASS 2 original generated and exact cropped roadside candidate sprites; runtime placement remains independent QA')
