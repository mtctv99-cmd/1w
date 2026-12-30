"""Exact catalog and actual asset provenance consistency; no fake art entry."""
from pathlib import Path
from PIL import Image
import json,hashlib
R=Path(__file__).resolve().parents[1];A=R/'web/assets';P=A/'player-customization';rows=json.loads((R/'content/player_appearance.json').read_text());assert rows[0]['id']=='male_adult_van_du';assert len({p['id'] for p in rows})==len(rows)
manifest_by_id={}
for f in P.glob('*manifest.json'):
 if '-diag' in f.name:continue
 d=json.loads(f.read_text());manifest_by_id[d['preset']['id']]=d
for p in rows:
 art=p['art'];assert p['sex'] in ('male','female') and p['age_style'] in ('young','adult','elder')
 for k in ['portrait','walk','strike','punch','kick','dodge','posture','horse','flying_sword']:
  file=A/art[k];im=Image.open(file);assert im.mode=='RGBA'
  expected=(96,112) if k=='portrait' else (art['walk_columns']*32,160) if k=='walk' else (64,160) if k=='posture' else (384,384) if k in ('horse','flying_sword') else (256,256)
  assert im.size==expected,(p['id'],k,im.size,expected)
 if p['id']!='male_adult_van_du':
  d=manifest_by_id[p['id']];assert d['preset']['body_id']==p['body_id'] and d['preset']['hair_id']==p['hair_id'] and d['preset']['outfit_id']==p['outfit_id'] and d['preset']['apparent_age']==p['age_style'] and d['preset']['sex']==p['sex']
  verified={a['file']:a['sha256'] for a in d['assets']};portrait=d.get('portrait') or {};verified[portrait['file']]=portrait['sha256']
  for k in ['portrait','walk','strike','punch','kick','dodge','posture','horse','flying_sword']:
   file='web/assets/'+art[k];assert verified[file]==hashlib.sha256((R/file).read_bytes()).hexdigest(),(p['id'],k)
 print('PASS',p['id'],'9 actual asset paths, dimensions and identity tuple')
print('PASS complete actual active preset catalog',len(rows))
