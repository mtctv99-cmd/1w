"""Extract actual generated traversal sprites with measured source anchors.
Only crop, alpha fringe normalization, nearest-neighbor resizing/placement.
No drawn or generated-by-code poses or silhouettes."""
from pathlib import Path
from PIL import Image,ImageFilter
import hashlib,json
p=Path(__file__).parent
cell=96
ground=(48,76)
cols=[0,280,550,818,1086]
entries=[]
def hashfile(f):return hashlib.sha256(f.read_bytes()).hexdigest()
def clean(tile,cut=80):
 a=tile.getchannel('A').filter(ImageFilter.MedianFilter(3))
 bbox=a.point(lambda n:255 if n>120 else 0).getbbox()
 assert bbox
 tile.putalpha(a.point(lambda n:0 if n<cut else 255 if n>=250 else n))
 return tile.crop(bbox),bbox
configs={
 'horse':{
  'rows':[0,362,699,1029,1448], 'scale':.155,
  'anchors':[[(173,339),(444,339),(693,339),(949,339)],
             [(168,660),(434,659),(684,659),(944,659)],
             [(169,987),(430,981),(696,981),(943,980)],
             [(164,1361),(426,1361),(684,1361),(940,1361)]],
  'target':ground,'altitude':0,
 },
 'flying-sword':{
  'rows':[0,365,710,1050,1448], 'scale':.14,
  # Source anchors are measured under the rider's shoes, not blade/tassel
  # extremities. Composite's shoe platform sits 16px above ground pivot.
  'anchors':[[(162,285),(422,285),(685,285),(955,285)],
             [(140,628),(420,628),(685,628),(953,628)],
             [(145,982),(407,982),(680,982),(955,982)],
             [(150,1346),(411,1347),(680,1347),(950,1347)]],
  'target':(48,60),'altitude':16,
 }
}
for name,c in configs.items():
 im=Image.open(p/'source'/f'{name}.png').convert('RGBA')
 atlas=Image.new('RGBA',(cell*4,cell*4))
 info=[]
 for r in range(4):
  for col in range(4):
   x0,y0,x1,y1=cols[col],c['rows'][r],cols[col+1],c['rows'][r+1]
   t,bbox=clean(im.crop((x0,y0,x1,y1)))
   f=c['scale']
   w,h=round(t.width*f),round(t.height*f)
   t=t.resize((w,h),Image.Resampling.NEAREST)
   sx,sy=c['anchors'][r][col]
   px=c['target'][0]-round((sx-x0-bbox[0])*f)
   py=c['target'][1]-round((sy-y0-bbox[1])*f)
   assert 0<px and 0<py and px+w<cell and py+h<cell,(name,r,col,px,py,w,h)
   atlas.alpha_composite(t,(col*cell+px,r*cell+py))
   info.append({'row':r,'col':col,'direction':['down','left','right','up'][r],
    'phase':['idle','travel-a','travel-b','travel-c'][col],
    'source_bounds':[x0+bbox[0],y0+bbox[1],x0+bbox[2],y0+bbox[3]],
    'source_ground_or_platform_anchor':[sx,sy],'scaled_dims':[w,h],'placement_xy':[px,py]})
 file=f'mount-{name}.png';dest=p/'assets'/file;atlas.save(dest)
 entries.append({'id':f'mount-{name}','file':file,'width':384,'height':384,'mode':'RGBA',
  'source':f'source/{name}.png','sha256':hashfile(dest),'type':'mount-composite','collision':'none; art only',
  'cell':[96,96],'rows':['down','left','right','up'],'columns':['idle','travel-a','travel-b','travel-c'],
  'ground_pivot_xy':list(ground),'platform_pivot_xy':list(c['target']),'native_altitude_px':c['altitude'],
  'scale':c['scale'],'rendering':'nearest-neighbor','frames':info})
 preview=Image.new('RGBA',atlas.size,(61,78,56,255));preview.alpha_composite(atlas)
 preview.resize((768,768),Image.Resampling.NEAREST).save(p/'qa'/f'{name}-contact.png')
icons=Image.open(p/'source/mount-icons.png').convert('RGBA')
icon_names=['icon-mount-horse','icon-mount-flying-sword','icon-mount','icon-dismount','item-mount_horse','item-flying_sword','mount-horse-shadow','mount-flying-sword-shadow']
xc=[0,444,887,1330,1774];yr=[0,445,887]
preview=Image.new('RGBA',(320,160),(55,66,53,255))
for i,name in enumerate(icon_names):
 r,c=divmod(i,4);x0,y0,x1,y1=xc[c],yr[r],xc[c+1],yr[r+1]
 tile=icons.crop((x0,y0,x1,y1))
 if i<6:
  t,bbox=clean(tile)
  f=min(44/t.width,44/t.height)
  t=t.resize((max(1,round(t.width*f)),max(1,round(t.height*f))),Image.Resampling.NEAREST)
  out=Image.new('RGBA',(48,48));out.alpha_composite(t,((48-t.width)//2,(48-t.height)//2))
  file='ui/'+name+'.png';kind='ui-icon'
 else:
  a=tile.getchannel('A').filter(ImageFilter.MedianFilter(5))
  bbox=a.point(lambda n:255 if n>50 else 0).getbbox()
  assert bbox
  # Preserve source shadow silhouette/alpha softness; adjust opacity only to
  # keep a subtle ground-contact cue under the actual mounted sprite.
  cap=137 if i==6 else 87
  tile.putalpha(a.point(lambda n:0 if n<8 else round(n*cap/255)))
  size=(60,14) if i==6 else (48,10)
  out=tile.crop(bbox).resize(size,Image.Resampling.NEAREST)
  file=name+'.png';kind='ground-shadow'
 dest=p/'assets'/file;out.save(dest)
 entries.append({'id':name,'file':file,'width':out.width,'height':out.height,'mode':'RGBA','source':'source/mount-icons.png','source_bounds':[x0+bbox[0],y0+bbox[1],x0+bbox[2],y0+bbox[3]],'sha256':hashfile(dest),'type':kind,'rendering':'nearest-neighbor','anchor':'center'})
 preview.alpha_composite(out,(c*80+(80-out.width)//2,r*80+(80-out.height)//2))
preview.resize((960,480),Image.Resampling.NEAREST).save(p/'qa'/'icons-contact.png')
manifest={'schema_version':1,'generator':'OpenAI built-in ImageGen using actual Vân Du swordsman sheet and existing approved pixel UI icon atlas; original transparent source atlases preserved. Crop, alpha cleanup, nearest-neighbor scaling, hand-measured stable anchor placement only.',
 'references':['art/source/swordsman-sheet.png','art/source/combat-loot/source/icons.png'],
 'reference_sha256':{'art/source/swordsman-sheet.png':'482f488fce73963bec4ae2cd1b2bb343395782475af7c051bf206453fd946d6a','art/source/combat-loot/source/icons.png':'227ed22c9790894a0f76f25edae5938cd63137aaf4fbb0a8ffdb5d1906d9fa8d'},
 'sources':[{'file':'source/'+n+'.png','sha256':hashfile(p/'source'/f'{n}.png'),'dimensions':list(Image.open(p/'source'/f'{n}.png').size)} for n in ['horse','flying-sword','mount-icons']],
 'assets':entries}
(p/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n')
print('PASS',len(entries),'runtime generated mount/icon/shadow assets')
