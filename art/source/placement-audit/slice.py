"""Crop real generated source art to native dimensions, no procedural drawing."""
from PIL import Image
from pathlib import Path
import json,hashlib
P=Path(__file__).parent
root=P.parents[2]
A=root/'web/assets'
def sprite(source,box,size,out):
 i=Image.open(P/source).convert('RGBA').crop(box)
 # Only transparent fringe cleanup; art pixels otherwise retained.
 alpha=i.getchannel('A').point(lambda a: 0 if a<96 else 255)
 i.putalpha(alpha)
 i=i.crop(alpha.getbbox()).resize(size,Image.Resampling.NEAREST)
 i.save(A/out)
 return {'file':out,'source':source,'sourceCrop':list(box),'width':size[0],'height':size[1],'alpha':True,'sha256':hashlib.sha256((A/out).read_bytes()).hexdigest(),'source_sha256':hashlib.sha256((P/source).read_bytes()).hexdigest()}
entries=[]
entries.append(sprite('oblique-side-gate-source.png',(100,0,970,1430),(50,100),'prop-seam-gate.png'))
entries.append(sprite('gate-bridge-source.png',(160,780,1190,1160),(104,36),'village/village-bridge.png'))
for name,box,size in [
 ('home_a',(50,10,710,440),(100,73)),
 ('home_b',(720,10,1410,440),(100,69)),
 ('forge',(25,440,710,1040),(114,104)),
 ('herb',(760,530,1425,1040),(115,82)),
]:
 entries.append(sprite('centered-buildings-source.png',box,size,'building-'+name+'.png'))
# One end-to-middle pair of posts, preserving source pixels and a real rail.
entries.append(sprite('fence-h-source.png',(0,0,54,40),(54,40),'village/village-fence-short.png'))
(P/'manifest.json').write_text(json.dumps({'source':'OpenAI ImageGen; original generated sprites style references; fence is a crop from existing generated prop','entries':entries},indent=2)+'\n')
