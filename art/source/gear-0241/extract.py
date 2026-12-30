"""Reproduce approved equipment background from the unchanged ImageGen PNG.
Only exact center crop and nearest-neighbor scaling; no code drawn art.
"""
from pathlib import Path
from PIL import Image
import json
import hashlib

ROOT = Path(__file__).resolve().parents[3]
SOURCE = ROOT / "art/source/gear-0241/gear-portrait-alcove-source.png"
DEST = ROOT / "web/assets/ui/gear-portrait-alcove.png"
MANIFEST = ROOT / "art/source/gear-0241/manifest.json"

def sha(p):
    return hashlib.sha256(p.read_bytes()).hexdigest()

img = Image.open(SOURCE).convert("RGB")
w, h = img.size
ratio = 128 / 192
if w / h > ratio:
    crop_w = round(h * ratio)
    box = ((w - crop_w) // 2, 0, (w - crop_w) // 2 + crop_w, h)
else:
    crop_h = round(w / ratio)
    box = (0, (h - crop_h) // 2, w, (h - crop_h) // 2 + crop_h)

DEST.parent.mkdir(parents=True, exist_ok=True)
img.crop(box).resize((128, 192), Image.Resampling.NEAREST).save(DEST, optimize=True)
native = Image.open(DEST)
assert native.size == (128, 192) and native.mode == "RGB"
asset = {
    "runtime_path": DEST.relative_to(ROOT).as_posix(),
    "runtime_sha256": sha(DEST),
    "file": DEST.relative_to(ROOT / "web/assets").as_posix(),
    "width": 128,
    "height": 192,
    "alpha": False,
    "source": "Original OpenAI ImageGen raster illustration, native nearest-neighbor crop",
    "source_path": SOURCE.relative_to(ROOT).as_posix(),
    "source_sha256": sha(SOURCE),
    "source_dimensions": [w,h],
    "crop_xyxy": list(box),
    "resampling": "NEAREST",
    "anchor": "UI portrait backdrop only",
    "collision": "none; decorative UI illustration",
    "source_manifest": MANIFEST.relative_to(ROOT).as_posix(),
    "review_scope": "source_hash_native_crop_and_visual_review",
    "placement_visual_status": "pending_actual_browser_review",
    "description": "Unoccupied muted ink-slate portrait alcove, no people, gear or text; actual selected identity rendered separately"
}
MANIFEST.write_text(json.dumps({"schema_version":1,"status":"source_and_native_crop_verified","assets":[asset]},indent=2,ensure_ascii=False)+"\n")
print(json.dumps(asset,ensure_ascii=False))
