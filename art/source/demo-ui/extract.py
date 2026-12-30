"""Crop generated RGBA atlas; no generated geometry or drawn glyphs."""
from hashlib import sha256
from pathlib import Path
from PIL import Image
import json

root = Path(__file__).resolve().parent
source = 'source/van-du-ui-atlas.png'
im = Image.open(root / source).convert('RGBA')
spec = [
    ('portrait-van-du', (0, 0, 507, 887), (96, 112), (92, 110)),
    ('menu-bag', (507, 0, 885, 460), (32, 32), (30, 30)),
    ('menu-cultivation', (885, 0, 1315, 460), (32, 32), (30, 30)),
    ('menu-skills', (1315, 0, 1774, 460), (32, 32), (30, 30)),
    ('menu-craft', (507, 460, 885, 887), (32, 32), (30, 30)),
    ('menu-map', (885, 460, 1315, 887), (32, 32), (30, 30)),
    ('menu-settings', (1315, 460, 1774, 887), (32, 32), (30, 30)),
]
assets=[]
for name, cell, canvas_size, max_size in spec:
    raw = im.crop(cell)
    bbox = raw.getchannel('A').point(lambda a: 0 if a<100 else 255).getbbox()
    sprite = raw.crop(bbox)
    sprite.putalpha(sprite.getchannel('A').point(lambda a: a if a>=24 else 0))
    sprite.thumbnail(max_size, Image.Resampling.NEAREST)
    canvas = Image.new('RGBA', canvas_size, (0, 0, 0, 0))
    x = (canvas.width - sprite.width) // 2
    y = canvas.height - sprite.height - 1 if name.startswith('portrait') else (canvas.height - sprite.height) // 2
    canvas.paste(sprite, (x,y))
    out = root/'assets'/f'{name}.png'
    canvas.save(out, optimize=True)
    with Image.open(out) as check:
        assert check.mode == 'RGBA' and check.size == canvas_size
        alpha = check.getchannel('A')
        assert alpha.getextrema()[0] == 0 and alpha.getextrema()[1] >= 245
        assert all(alpha.getpixel(pos)==0 for pos in [(0,0),(check.width-1,0),(0,check.height-1),(check.width-1,check.height-1)])
    assets.append({'file': f'assets/{name}.png', 'width': canvas_size[0], 'height': canvas_size[1], 'format':'RGBA', 'source_crop':[cell[0]+bbox[0],cell[1]+bbox[1],cell[0]+bbox[2],cell[1]+bbox[3]],'anchor':'bottom-center' if name.startswith('portrait') else 'center','sha256':sha256(out.read_bytes()).hexdigest()})
(root/'manifest.json').write_text(json.dumps({'source':source,'generator':'ImageGen (built-in)','source_size':im.size,'assets':assets},indent=2)+'\n')
print('PASS: generated atlas extracted, 7 exact-size verified transparent PNGs.')
