#!/usr/bin/env python3
"""Build renamed Vietnamese/Latin WOFF2 subsets from locally acquired OFL Noto fonts.
Usage: /usr/bin/python3 tools/build_vietnamese_fonts.py [SOURCE_FONT_DIRECTORY] [OUTPUT_DIRECTORY]
Defaults match the documented local Noto installation. This only reads the font
sources and their licensed metadata; no network or external runtime calls.
"""
import hashlib,json,sys,unicodedata
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont
SOURCE=Path(sys.argv[1] if len(sys.argv)>1 else '/usr/share/fonts/truetype/noto')
OUTPUT=Path(sys.argv[2] if len(sys.argv)>2 else Path(__file__).resolve().parents[1]/'web/assets/fonts')
OUTPUT.mkdir(parents=True,exist_ok=True)
# Basic Latin, Latin-1, Extended A/B, modifiers and combining diacritics,
# Latin Extended Additional (Vietnamese), punctuation, currency, math/arrows/
# geometric symbols supported by source. CJK signs remain intentional fallback.
RANGES=((0x20,0x7e),(0xa0,0x024f),(0x02b0,0x036f),(0x1e00,0x1eff),(0x2000,0x206f),
        (0x20a0,0x20cf),(0x2100,0x22ff),(0x2500,0x25ff),(0x2600,0x27bf))
codepoints={p for a,b in RANGES for p in range(a,b+1)}
sample=set('AaĂăÂâEeÊêIiOoÔôƠơUuƯưYyĐđ')
for c in 'AaĂăÂâEeÊêIiOoÔôƠơUuƯưYy':
 for mark in '\u0300\u0301\u0303\u0309\u0323':
  sample.update(unicodedata.normalize('NFC',c+mark));sample.update(unicodedata.normalize('NFD',c+mark))
sample_cp={ord(c) for c in sample}
family_map={'NotoSans':'Sans','NotoSerif':'Serif','NotoSansMono':'Mono'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
records=[]
for family,suffix in family_map.items():
 for weight in ('Regular','Bold'):
  source=SOURCE/(family+'-'+weight+'.ttf')
  original=TTFont(source,recalcTimestamp=False)
  assert sample_cp<=set(original.getBestCmap()),(source,'missing Vietnamese')
  source_version=original['name'].getDebugName(5)
  copyright=original['name'].getDebugName(0)
  assert 'SIL Open Font License, Version 1.1' in original['name'].getDebugName(13)
  options=subset.Options()
  options.name_IDs=['*'];options.name_languages=['*'];options.name_legacy=True
  options.layout_features=['*'];options.hinting=True
  sub=subset.Subsetter(options=options);sub.populate(unicodes=codepoints);sub.subset(original)
  fam='1W Viet '+suffix; full=fam+' '+weight; post='1WViet'+suffix+'-'+weight
  rename={1:fam,2:weight,3:'1WViet-1.0;'+post,4:full,5:'Version 1.000; 1W Vietnamese subset',6:post,16:fam,17:weight,21:fam,22:weight,25:post}
  names=original['name']
  for record in names.names:
   if record.nameID in rename:record.string=rename[record.nameID].encode(record.getEncoding(),errors='replace')
  # Canonical Windows and Unicode names for browser family recognition.
  for id,val in rename.items():
   if id in (1,2,3,4,5,6,16,17):names.setName(val,id,3,1,1033)
  original.flavor='woff2';original.recalcTimestamp=False
  out=OUTPUT/('1w-viet-'+suffix.lower()+'-'+weight.lower()+'.woff2');original.save(out)
  check=TTFont(out)
  cmap=check.getBestCmap()
  assert sample_cp<=set(cmap),(out,'missing Vietnamese subset')
  assert not any(cmap[p]=='.notdef' for p in sample_cp)
  assert check['name'].getDebugName(1)==fam
  assert check['name'].getDebugName(0)==copyright
  features={r.FeatureTag for r in check['GPOS'].table.FeatureList.FeatureRecord}
  assert {'mark','mkmk'}<=features,(out,features)
  records.append({'file':out.name,'family':fam,'weight':400 if weight=='Regular' else 700,
   'original_file':source.name,'original_sha256':sha(source),'original_version':source_version,
   'copyright':copyright,'sha256':sha(out),'bytes':out.stat().st_size,'codepoints':len(cmap),
   'verified_vietnamese_codepoints':len(sample_cp),'gpos_features':sorted(features)})
manifest={'schema_version':1,'source':'locally installed Noto OFL fonts, upstream https://github.com/notofonts/noto-fonts',
          'license':'SIL Open Font License 1.1; see OFL-1.1.txt','derived_names':'1W Viet Sans / Serif / Mono (renamed modified subsets)',
          'ranges':[[hex(a),hex(b)] for a,b in RANGES],
          'vietnamese_codepoints':sorted(f'U+{v:04X}' for v in sample_cp),'faces':records}
(OUTPUT/'font-manifest.json').write_text(json.dumps(manifest,indent=2,ensure_ascii=False)+'\n')
print('PASS',len(records),'WOFF2 faces,',len(sample_cp),'Vietnamese NFC/NFD codepoints per face, mark+mkmk shaping retained; total bytes',sum(r['bytes'] for r in records))
