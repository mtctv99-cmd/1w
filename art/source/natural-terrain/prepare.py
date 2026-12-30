"""Extract actual generated ground swatches; normalize narrow opposing edges only."""
from pathlib import Path
from PIL import Image,ImageChops
import hashlib,json
p=Path(__file__).resolve().parent
root=p.parents[2]
im=Image.open(p/'terrain-natural-atlas.png').convert('RGB')
w,h=im.size
names=['natural-grass','natural-meadow','natural-forest','natural-earth']
out=[]
def blend_edge(img, feather=5):
 pix=img.load()
 def mix(a,b,amount):
  c,d=pix[a],pix[b]; m=[(x+y+1)//2 for x,y in zip(c,d)]
  pix[a]=tuple(round(x+(v-x)*amount) for x,v in zip(c,m))
  pix[b]=tuple(round(x+(v-x)*amount) for x,v in zip(d,m))
 for x in range(feather):
  for y in range(img.height):mix((x,y),(img.width-1-x,y),(1-x/feather)**2)
 for y in range(feather):
  for x in range(img.width):mix((x,y),(x,img.height-1-y),(1-y/feather)**2)
 return img
qc=Image.new('RGB',(512,512))
for i,name in enumerate(names):
 r,c=divmod(i,2)
 box=(c*w//2+18,r*h//2+18,(c+1)*w//2-18,(r+1)*h//2-18)
 tex=blend_edge(im.crop(box).resize((128,128),Image.Resampling.NEAREST))
 assert ImageChops.difference(tex.crop((0,0,1,128)),tex.crop((127,0,128,128))).getbbox() is None
 assert ImageChops.difference(tex.crop((0,0,128,1)),tex.crop((0,127,128,128))).getbbox() is None
 dest=root/'web/assets/terrain'/f'{name}.png'
 tex.save(dest,optimize=True)
 out.append({'id':name,'file':'terrain/'+dest.name,'width':128,'height':128,'mode':'RGB','alpha':False,'source':'art/source/natural-terrain/terrain-natural-atlas.png','source_rect_xyxy':list(box),'sha256':hashlib.sha256(dest.read_bytes()).hexdigest(),'world_repeat_px':128,'type':'repeating-ground','tileable_x':True,'tileable_y':True,'rendering':'nearest-neighbor','collision':'None; texture overlay only','approval_status':'authored isolated candidate'})
 for dy in range(2):
  for dx in range(2):qc.paste(tex,(c*256+dx*128,r*256+dy*128))
(p/'manifest.json').write_text(json.dumps({'source_method':'OpenAI ImageGen, original texture atlas; source crop, nearest-neighbor resize and narrow opposing edge blending only','source_dimensions':list(im.size),'source_sha256':hashlib.sha256((p/'terrain-natural-atlas.png').read_bytes()).hexdigest(),'assets':out},indent=2)+'\n')
qc.resize((1024,1024),Image.Resampling.NEAREST).save(p/'qa-texture-repeat.png')
print('PASS 4 generated 128x128 tileable texture PNGs')
