"""Actual diagonal PNGs and source provenance; renderer/browser QA separate."""
from pathlib import Path
from PIL import Image
import argparse, hashlib, json
R=Path(__file__).resolve().parents[1];A=R/'web/assets';P=A/'player-customization';S=R/'art/source/player-customization'
p=argparse.ArgumentParser();p.add_argument('--previous',type=Path);args=p.parse_args()
sha=lambda x:hashlib.sha256(x.read_bytes()).hexdigest()
rows=['down_right','down_left','up_right','up_left'];catalog=json.loads((R/'content/player_appearance.json').read_text());assert len(catalog)==4
manifests={}
for f in P.glob('*diag*manifest.json'):
 d=json.loads(f.read_text());identity=d.get('preset_id') or d.get('appearance_id') or d.get('preset',{}).get('id');assert identity and identity not in manifests;manifests[identity]=d
assert set(manifests)=={p['id'] for p in catalog}
if args.previous:
 old=json.loads((args.previous/'content/player_appearance.json').read_text())
 for a,b in zip(catalog,old):
  c=json.loads(json.dumps(a));del c['art']['diagonal'];assert c==b,'prior identity/cardinal metadata unchanged'
  for k in ('portrait','walk','strike','punch','kick','dodge','posture','horse','flying_sword'):
   path='web/assets/'+b['art'][k];assert sha(R/path)==sha(args.previous/path),path
count=0;allfiles=set()
for identity in catalog:
 a=identity['art']['diagonal'];m=manifests[identity['id']]
 assert m['generation']=='OpenAI built-in ImageGen' or 'ImageGen' in m['generation']
 sources=m['sources'];assert isinstance(sources,dict) and sources
 for source,value in sources.items():
  digest=value if isinstance(value,str) else value['sha256']
  assert sha((R/source) if source.startswith('art/') else (S/source))==digest,(identity['id'],source)
 entries={x['file']:x for x in m['assets']}
 assert [a['walk_columns'],a['idle_column']]==[4,0] or [a['walk_columns'],a['idle_column']]==[3,1]
 for key in ('walk','strike','punch','kick','dodge'):
  f='web/assets/'+a[key];assert f in entries and f not in allfiles;allfiles.add(f);meta=entries[f];file=R/f
  assert sha(file)==meta['sha256'],f
  cell=(32,40) if key=='walk' else(64,64);anchor=(16,38) if key=='walk' else(32,46);cols=a['walk_columns'] if key=='walk' else 4
  assert tuple(meta['cell'])==cell and tuple(meta['anchor'])==anchor and meta['rows']==rows and meta['columns']==cols,(f,meta.keys())
  im=Image.open(file);assert im.mode=='RGBA' and im.size==(cell[0]*cols,cell[1]*4),f
  hashes=set();frames=meta['frames'];assert len(frames)==4*cols
  for r in range(4):
   for c in range(cols):
    frame=next(x for x in frames if x['row']==r and x['column']==c);assert frame['facing']==rows[r] and frame['source'] in sources
    crop=im.crop((c*cell[0],r*cell[1],(c+1)*cell[0],(r+1)*cell[1]));bbox=crop.getchannel('A').getbbox()
    assert bbox and bbox[0]>=0 and bbox[1]>=0 and bbox[2]<=cell[0] and bbox[3]<=cell[1],(f,r,c,bbox)
    h=hashlib.sha256(crop.tobytes()).hexdigest();assert h not in hashes,(f,r,c,'duplicate image');hashes.add(h);count+=1
 print('PASS',identity['id'],'5 original-source exact distinct diagonal sheets, intended row order/pivots')
assert len(allfiles)==20
print('PASS diagonal source/PNG catalog',len(allfiles),'sheets',count,'distinct actual cels; no claim all mobile hardware tested')
