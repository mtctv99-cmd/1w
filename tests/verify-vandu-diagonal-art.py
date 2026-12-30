#!/usr/bin/env python3
"""Verify Vân Du authored diagonal output pixels + native geometry, no mocks.
Independent replay of declared source crop and alpha-only matte cleanup.
"""
import argparse, hashlib, json
from pathlib import Path
from PIL import Image
import numpy as np
from scipy.ndimage import label, binary_erosion
parser=argparse.ArgumentParser();parser.add_argument('root',nargs='?',type=Path,default=Path(__file__).resolve().parents[1]);root=parser.parse_args().root
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
m=json.loads((root/'web/assets/player-customization/van-du-diag-manifest.json').read_text())
assert m['appearance_id']=='male_adult_van_du' and m['rows']==['down_right','down_left','up_right','up_left'] and m['walk_columns']==4 and m['idle_column']==0 and m['walk_sequence']==[1,2,3]
assert len(m['sources'])==5 and len(m['assets'])==5
for path,expected in m['sources'].items(): assert sha(root/path)==expected,path
seen=set()
for a in m['assets']:
    kind=a['kind']; w,h=(32,40) if kind=='walk' else (64,64);ax,ay=(16,38) if kind=='walk' else (32,46)
    assert a['cell']==[w,h] and a['anchor']==[ax,ay] and a['rows']==m['rows'] and a['columns']==4 and len(a['frames'])==16
    im=Image.open(root/a['file']); assert im.mode=='RGBA' and im.size==(w*4,h*4) and sha(root/a['file'])==a['sha256']
    row_col=set(); sizes=[]
    for f in a['frames']:
        row,col=f['row'],f['column']; assert 0<=row<4 and 0<=col<4 and f['facing']==m['rows'][row] and (row,col) not in row_col;row_col.add((row,col))
        source=Image.open(root/f['source']); assert source.mode=='RGBA' and f['source'] in m['sources']
        x0,y0,x1,y1=f['source_crop'];dw,dh=f['scaled_size'];ox,oy=f['offset'];fx,fy=f['source_support_anchor'];assert 0<=x0<x1<=source.width and 0<=y0<y1<=source.height and 0<=ox<=w-dw and 0<=oy<=h-dh
        assert dw==round((x1-x0)*f['scale']) and dh==round((y1-y0)*f['scale'])
        assert abs(ox+round((fx-x0)*dw/(x1-x0))-ax)<=1 and oy+round((fy-y0)*dh/(y1-y0))==ay
        crop=np.array(source.crop((x0,y0,x1,y1)).resize((dw,dh),Image.Resampling.NEAREST)); a0=crop[:,:,3]; rgb=crop[:,:,:3].astype(int)
        support=a0>=170; edge=~binary_erosion(support,structure=np.ones((3,3),bool)); strong=((rgb.max(axis=2)-rgb.min(axis=2))>110)&(rgb.min(axis=2)<60)&(rgb.max(axis=2)>130)
        shape,n=label(support & ~(edge & strong),structure=np.ones((3,3),bool));count=np.bincount(shape.ravel());count[0]=0;keep=(shape==count.argmax());assert n>0 and keep.sum()>100
        cleaned=crop.copy(); cleaned[~keep]=0
        reference=Image.new('RGBA',(w,h)); reference.paste(Image.fromarray(cleaned,'RGBA'),(ox,oy))
        native=im.crop((col*w,row*h,(col+1)*w,(row+1)*h));assert native.tobytes()==reference.tobytes(),(kind,row,col,'source mismatch')
        pix=np.array(native); alpha=pix[:,:,3]; assert set(np.unique(alpha)).issubset({0}|set(range(170,256)))
        b=native.getchannel('A').getbbox();assert b and b[0]>=1 and b[2]<=w-1 and b[1]>=1 and b[3]==ay,(kind,row,col,b)
        sw,sh=b[2]-b[0],b[3]-b[1];sizes.append((sw,sh));assert 14<=sw<=36 and 26<=sh<=36,(kind,row,col,b)
        fingerprint=hashlib.sha256(native.tobytes()).hexdigest();assert fingerprint not in seen,(kind,row,col,'duplicate cel');seen.add(fingerprint)
    assert len(row_col)==16
    print(f'PASS {kind} {im.size} 16 source-exact cleaned unique native cels; widths {min(x for x,y in sizes)}..{max(x for x,y in sizes)}, heights {min(y for x,y in sizes)}..{max(y for x,y in sizes)}, feet y={ay}')
assert len(seen)==80
print('PASS all 80 genuine diagonal Vân Du cels, 5 original source hashes; actual renderer/gesture/traversal tests separate')
