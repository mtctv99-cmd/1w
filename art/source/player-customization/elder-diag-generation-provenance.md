# Lão Tu Sĩ — 4 diagonal ground facings

**Base:** 1W Alpha 0.21.3 commit `b7dc95da0070c77a1b2bded69c14ecc42f02420e`. Existing character: `male_elder_taoist` (silver high topknot, long silver beard, ochre belt, indigo robe). Built-in OpenAI ImageGen mode with alpha; no CLI, no procedural art, no cardinal flips or rotations.

## Original generation and reference purposes

- `elder-diag-walk-source.png`: existing `elder-walk-source.png` identity/style reference. Generation requested "Original production sprite sheet for 1W xianxia retro RPG. Use the reference ONLY as exact identity/style and body scale, generate NEW diagonally oriented poses." Four rows southeast, southwest, northeast, northwest; each row neutral, right-leg-forward, passing step, alternate step. Actual result 16 separate figures.
- `elder-diag-strike-dash-source.png`: existing `elder-strike-dash-source.png` action/style reference and generated diagonal walk source facing reference. Generation requested "Production-quality actual NEW pixel game sprites for the exact elderly Taoist from references." 4×8 matrix: four sword phases + four dodge phases for each true diagonal. Actual 32 isolated figures.
- `elder-diag-melee-source.png`: existing `elder-melee-source.png` action/style reference and diagonal walk reference. Generation requested "Produce an original authentic pixel-art 32-cel attack animation sprite sheet for the exact elder Taoist in reference images". 4×8 matrix, 4 punch and 4 kick phases per row. Actual 32 isolated figures.
- `elder-diag-nw-corrections-source.png`: existing melee/strike references and diagonal walk identity/facing; targeted direction revision because original northwest strike/punch/kick extended right instead of northwest. Prompt requested "Production fix: a NEW exact character, top-down 3/4 retro pixel art sprite sheet of the same silver-haired elder male Taoist wearing indigo robe with pale trim and ochre belt. The twelve figures ALL face NORTHWEST, diagonally moving away from the viewer to the UPPER LEFT." Result 12 figures; all three impact cels extend upper-left. Only the original NW strike/punch/kick rows are superseded; initial NW dodge remains.

All prompts specified exact same actor, front three-quarter for southeast/southwest, back three-quarter for northeast/northwest, muted retro pixel clusters, generous transparent gutters, no text, no shadow, no VFX, no decorative pixels.

## Native output contract

`web/assets/player-customization/elder-diag-walk.png`: 128×160, 32×40 cells, feet [16,38], column 0 idle and 1–3 walking. Four diagonal rows down_right,down_left,up_right,up_left. Each action atlas strike/punch/kick/dodge: 256×256, 64×64 cells, pivot [32,46], four phases in same row order.

Extraction `extract-diagonal-elder.py` uses actual ImageGen alpha connected-component crop boxes, source foot support band, fixed respective scale (walk .12, action .18, NW corrected .115), nearest-only resize, transparent placement. No recolor, drawing, pose generation, mirroring or old sprites. Manifest `elder-diagonal-manifest.json` records each source/crop, fixed scale, scaled size, anchor offset, direction, column, and SHA. Exact 80 unique original pixel cels, source component checks, per-cell alpha bound and bottom pivot ≤2px discrepancy PASS. Visual review native nearest-scaled contact sheets for identity, diagonal orientation, knees and fist/sword pose direction, no overlaps. Native effect vector alignment and actual engine integration remain QA responsibility; no diagonal seated/mount source authored here.

Regeneration:
```sh
python art/source/player-customization/extract-diagonal-elder.py
```
