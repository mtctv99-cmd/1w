#!/usr/bin/env python3
"""Verify the actual bundled fonts (not an OS fallback). Run with Python +
fontTools and Brotli (e.g. /usr/bin/python3 tests/verify_vietnamese_fonts.py)."""
import hashlib,json,unicodedata,re
from pathlib import Path
from fontTools.ttLib import TTFont
root=Path(__file__).resolve().parents[1];dir=root/'web/assets/fonts'
manifest=json.loads((dir/'font-manifest.json').read_text())
expected=set('AaĂăÂâEeÊêIiOoÔôƠơUuƯưYyĐđ')
for base in 'AaĂăÂâEeÊêIiOoÔôƠơUuƯưYy':
 for tone in '\u0300\u0301\u0303\u0309\u0323':
  expected.update(unicodedata.normalize('NFC',base+tone));expected.update(unicodedata.normalize('NFD',base+tone))
codepoints={ord(c) for c in expected}
faces=manifest['faces']
assert {(m['family'],m['weight']) for m in faces}=={('1W Viet '+x,w) for x in ('Sans','Serif','Mono') for w in (400,700)}
assert len(faces)==6
assert set(manifest['vietnamese_codepoints'])=={f'U+{c:04X}' for c in codepoints}
for row in faces:
 path=dir/row['file'];data=path.read_bytes()
 assert hashlib.sha256(data).hexdigest()==row['sha256'] and len(data)==row['bytes']
 assert data[:4]==b'wOF2'
 f=TTFont(path);assert f['name'].getDebugName(1)==row['family']
 assert 'Google LLC' in f['name'].getDebugName(0)
 assert 'SIL Open Font License' in f['name'].getDebugName(13)
 cmap=f.getBestCmap();assert codepoints<=set(cmap) and all(cmap[c]!='.notdef' for c in codepoints),(path,'Vietnamese missing')
 features={x.FeatureTag for x in f['GPOS'].table.FeatureList.FeatureRecord}
 assert {'mark','mkmk'}<=features
 assert len(cmap)==row['codepoints']
css=(dir/'fonts.css').read_text()
assert len(re.findall(r'@font-face',css))==6
for name in re.findall(r'url\("([^"]+)"\)',css):
 assert not name.startswith(('http','//')) and (dir/name).is_file()
for html in ('index.html','world-map.html'):
 assert 'href="assets/fonts/fonts.css"' in (root/'web'/html).read_text()
assert 'SIL OPEN FONT LICENSE Version 1.1' in (dir/'OFL-1.1.txt').read_text()
# Canonical atlas source and both built outputs must carry the same font wiring.
assert 'href="assets/fonts/fonts.css"' in (root/'world/atlas/template-prefix.html').read_text()
assert (root/'world/atlas/world-map.html').read_bytes()==(root/'web/world-map.html').read_bytes()

print('PASS 6 bundled real WOFF2,',len(codepoints),'Vietnamese NFC+NFD codepoints per face, mark/mkmk, local asset hashes and OFL license')
