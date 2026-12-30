#!/usr/bin/env python3
"""Check migration source against the exact old Git revision, not only a claimed hash."""
import argparse,hashlib,json,subprocess
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--repo',type=Path,required=True);p.add_argument('--capture',type=Path,default=Path(__file__).resolve().parents[1]/'content/migrations/legacy_village_v0.json');a=p.parse_args();m=json.loads(a.capture.read_text());assert m['schema_version']==1 and (m['from_revision'],m['to_revision'])==(0,1);assert len(m['scenes'])==13 and sum(e['world'].get('interior') is not None for e in m['scenes'].values())==12
for id,e in m['scenes'].items():
 raw=subprocess.check_output(['git','-C',str(a.repo),'show',m['legacy_source_revision']+':'+e['source_path']]);assert hashlib.sha256(raw).hexdigest()==e['source_sha256'],id+' old exact byte SHA mismatch';d=json.loads(raw);assert d['id']==id and d==e['world'],id+' actual legacy source differs'
print('PASS 13 exact legacy scene payloads against verified Git source',m['legacy_source_revision'])
