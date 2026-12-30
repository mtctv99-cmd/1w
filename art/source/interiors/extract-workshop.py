"""Crop transparent ImageGen prop sprites, normalize alpha edge noise and preserve source."""
from pathlib import Path
from PIL import Image, ImageFilter
import json,hashlib
p=Path(__file__).parent
im=Image.open(p/'source/workshop-home-atlas.png').convert('RGBA')
# name, width, height, collider relative to feet, optional real light point
names=[
 ('herb-rack',64,60,[-28,-20,56,20],None),
 ('medicine-cabinet',64,64,[-28,-20,56,20],None),
 ('mortar-table',64,48,[-28,-28,56,28],None),
 ('anvil',48,40,[-21,-29,42,29],None),
 ('workbench',80,48,[-35,-28,70,28],None),
 ('forge-hearth',64,64,[-28,-30,56,30],[0,-15]),
 ('ore-ingot-rack',64,48,[-28,-20,56,20],None),
 ('tool-rack',48,64,[-21,-16,42,16],None),
 ('dish-storage',48,56,[-21,-16,42,16],None),
 ('sacks',48,40,[-21,-28,42,28],None),
 ('wall-lantern',24,40,None,[4,-19]),
 ('candle',16,24,None,[0,-19]),
]
rows=[0,355,725,1086]
cols=[0,365,725,1087,1448]
out=[]
hashes=[]
for i,(name,w,h,box,light) in enumerate(names):
    r,c=divmod(i,4)
    roi=(cols[c],rows[r],cols[c+1],rows[r+1])
    t=im.crop(roi)
    a=t.getchannel('A').filter(ImageFilter.MedianFilter(3))
    bbox=a.point(lambda n:255 if n>120 else 0).getbbox()
    t.putalpha(a.point(lambda n:0 if n<80 else 255 if n>=250 else n))
    t=t.crop(bbox).resize((w,h),Image.Resampling.NEAREST)
    assert t.getchannel('A').getextrema()==(0,255),(name,t.getchannel('A').getextrema())
    file='interior-'+name+'.png'
    t.save(p/'assets'/file)
    hashes.append(hashlib.sha256(t.tobytes()).hexdigest())
    out.append({'id':'interior-'+name,'file':file,'worldWidth':w,'worldHeight':h,'layer':'prop','pivot':{'x':w//2,'y':h},'suggestedColliderRelativeToPivot':box,'lightAnchorRelativeToPivot':light,'sourceCell':[c,r],'sourceCrop':[roi[0]+bbox[0],roi[1]+bbox[1],roi[0]+bbox[2],roi[1]+bbox[3]],'mode':'RGBA'})
assert len(set(hashes))==len(names)
(p/'manifest.json').write_text(json.dumps({'generator':'OpenAI ImageGen; transparent 4x3 prop sheet, matched to existing generated 1W interior atlas. Crop/alpha cleanup/nearest-neighbor only.', 'source':'source/workshop-home-atlas.png','reference':'1w-interior-assets/source/interior-atlas.png','notes':'All bottom-center feet pivots. Colliders are suggested x,y,w,h in world pixels relative to pivot; null is non-blocking décor. Light anchor is x,y relative to pivot if the placed prop should emit illumination; only art, no gameplay functions or ambient light unless existing code implements that.','assets':out},indent=2)+'\n')
preview=Image.new('RGBA',(400,270),(70,64,52,255))
for i,o in enumerate(out):
    r,c=divmod(i,4)
    t=Image.open(p/'assets'/o['file'])
    preview.alpha_composite(t,(c*100+(100-t.width)//2,r*90+(90-t.height)//2))
preview.resize((800,540),Image.Resampling.NEAREST).save(p/'preview.png')
print('PASS: 12 distinct generated transparent assets with exact dimensions.')
