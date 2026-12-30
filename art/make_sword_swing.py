"""Normalize four actual ImageGen cels; no pixels of the effect are drawn in code."""
from pathlib import Path
import hashlib
import json
from PIL import Image

root = Path(__file__).resolve().parents[1]
source = root / "art/source/sword-swing-source.png"
target = root / "web/assets/fx-sword-swing.png"
art = Image.open(source).convert("RGBA")
w, h = art.size
sheet = Image.new("RGBA", (256, 64))
for f, edge_x in enumerate((43, 53, 58, 58)):
    x, y = f % 2, f // 2
    cell = art.crop((x*w//2, y*h//2, (x+1)*w//2, (y+1)*h//2))
    # Remove only low-alpha fringe/noise from the generated sprites.
    cell.putalpha(cell.getchannel("A").point(lambda a: 255 if a >= 128 else 0))
    cell = cell.crop(cell.getchannel("A").getbbox())
    cell = cell.resize((round(cell.width * .107), round(cell.height * .107)), Image.Resampling.NEAREST)
    sheet.paste(cell, (64*f + edge_x-cell.width, (64-cell.height)//2))
sheet.save(target, optimize=True)
reopened = Image.open(target).convert("RGBA")
assert reopened.size == (256,64)
for f in range(4):
    assert reopened.crop((64*f, 0, 64*f+64, 64)).getchannel("A").getextrema() == (0,255)
print(f"Verified {target.name}: four nonempty alpha cels; sha256 {hashlib.sha256(target.read_bytes()).hexdigest()}")
