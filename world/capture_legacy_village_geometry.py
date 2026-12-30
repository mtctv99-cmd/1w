#!/usr/bin/env python3
"""Capture the exact verified pre-change town and paired floor collision sources for one versioned migration."""
import argparse,hashlib,json
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--source',type=Path,required=True);p.add_argument('--revision',required=True);p.add_argument('--out',type=Path,default=Path(__file__).resolve().parents[1]/'content/migrations/legacy_village_v0.json');p.add_argument('--west-anchor',type=float,nargs=2,default=[36,281]);p.add_argument('--east-anchor',type=float,nargs=2,default=[519,359]);a=p.parse_args();src=a.source.resolve();scenes={}
for f in sorted((src/'content').glob('*.json')):
 raw=f.read_bytes()
 try:d=json.loads(raw)
 except ValueError:continue
 if not isinstance(d,dict):continue
 if d.get('id')!='thanh_khe_thon' and (d.get('interior') or {}).get('parent_zone_id')!='thanh_khe_thon':continue
 key=d['id'];assert key not in scenes
 # Retain exact original World payload, including geometry/anchor/POI metadata. No world editing or geometry reconstruction.
 scenes[key]={'source_path':str(f.relative_to(src)),'source_sha256':hashlib.sha256(raw).hexdigest(),'world':d}
assert len(scenes)==13 and sum(v['world'].get('interior') is not None for v in scenes.values())==12
m={'schema_version':1,'from_revision':0,'to_revision':1,'legacy_source_revision':a.revision,'safe_same_bank_anchors':{'west':a.west_anchor,'east':a.east_anchor},'scenes':scenes}
a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(m,ensure_ascii=False,separators=(',',':'))+'\n');print(f'Captured {len(scenes)} exact scenes of {a.revision}; {a.out.stat().st_size} B; verify against released Git before activation')
