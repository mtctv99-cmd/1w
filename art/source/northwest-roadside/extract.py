"""Extract original ImageGen art into native pixel sprites. No new drawn pixels."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SOURCE = Path(__file__).resolve().parent
SPECS = (
    ('lodging-source.png', 'web/assets/building-guest-nw-proportional.png', (68,48,1418,1008), (180,128)),
    ('market-stall-source.png', 'web/assets/village/village-nw-market-stall.png', (161,152,1169,1048), (36,32)),
)

if __name__ == '__main__':
    for source, file, crop, native in SPECS:
        out = ROOT / file
        out.parent.mkdir(parents=True, exist_ok=True)
        image = Image.open(SOURCE / source).convert('RGBA').crop(crop).resize(native, Image.Resampling.NEAREST)
        image.save(out)
        print(f'{file} {native}')
