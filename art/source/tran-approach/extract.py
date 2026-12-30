"""Crop, nearest-neighbor downsample, and remove ImageGen alpha haze. Do not paint pixels."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SOURCE = Path(__file__).resolve().parent / "tran-market-entry-sheet.png"
SPECS = (
    ("web/assets/village/village-tran-gate-post.png", (153,385,393,745), (28,42)),
    ("web/assets/village/village-tran-market-stall.png", (782,267,1390,761), (64,52)),
)

def extract(source, crop, native):
    img = source.convert("RGBA").crop(crop).resize(native, Image.Resampling.NEAREST)
    # The generated sheet contains low-opacity framing haze; replace only alpha
    # and normalize RGB of fully transparent pixels. Opaque source RGB is unchanged.
    clean = Image.new("RGBA", img.size)
    clean.putdata([(r,g,b,255) if a >= 128 else (0,0,0,0) for r,g,b,a in img.getdata()])
    return clean

if __name__ == "__main__":
    source = Image.open(SOURCE)
    for rel, crop, native in SPECS:
        out = ROOT / rel
        assert (crop[2]-crop[0])*native[1]==(crop[3]-crop[1])*native[0]
        out.parent.mkdir(parents=True, exist_ok=True)
        extract(source,crop,native).save(out)
        print(f"{rel}: {native}")
