# Equipment portrait alcove — Alpha 0.24.1

Original built-in OpenAI ImageGen raster. The visual task was a single subtle equipment character backdrop, not an entire mock UI, and it does not alter the player or depict fake gear.

## Prompt provenance

The existing generated Thủy Mặc `web/assets/ui/thuy-mac/{panel,ink-paper,slot}.png` were provided as palette/material references only. New standalone UI backdrop, crisp deliberate 128×192 pixel cluster aesthetic, vertical two-to-three aspect, muted carbon ink and slate grey. Hints of a shallow ancient wooden study alcove at the outer edges, whisper of distant mist and one faint lower pine, very dark floor lines near the bottom. Leave middle 25–75% horizontally and 20–83% vertically intentionally quiet and empty for separately rendered actual player sprite. No people, weapon, text, glyphs, buttons, signs, bright colors, gold trim or full UI mockup.

## Native output

- `art/source/gear-0241/gear-portrait-alcove-source.png`: unchanged generated 1024×1536 PNG, SHA256 `37dc845fb5f55a7d903c17359ade9d6e80019d07d6239c66ea4517264aaac5cd`.
- `web/assets/ui/gear-portrait-alcove.png`: native 128×192 opaque RGB PNG, SHA256 `928c2eb433e8a4026a142ffa7ae8afbb6ea35b3070899804d61d582f15ef5922`. Original exactly 2:3, so no edge crop occurred; solely exact nearest-neighbor downsampling.
- `art/source/gear-0241/extract.py` and `manifest.json`: deterministic crop/native resize and exact source hash/runtime hash provenance.

The original and native art were visually reviewed: no text, player, icon or gear baked into either. Matte empty center and restrained architectural hints remain legible at native resolution. Slot visuals use existing generated assets, not a new frame or invented equipment. Actual panel layout, sprite rendering and gear functionality are tested separately on the integrated runtime.
