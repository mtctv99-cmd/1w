# 1W — NPC animation pack, adult v1

This production asset pack is generated using the built-in ImageGen tool, using the game's previous actual sprite sheet as a character/style reference. No artwork is drawn with code. Deterministic extraction crops transparent source cells and resamples uniformly per sheet to original game scale (roughly 36px upright) with nearest-neighbor sampling.

## Integration

Copy assets/manifest.json and the four NPC PNGs into web/assets/npc-animations/. Store original source, extract.py and verify.py together for reproducibility under art/source/npc-animation-assets/. QA contact sheets are internal, not runtime assets. Do not install duplicate nonfunctional roles or pretend missing directions have been generated.

- Frame cell: 48×56, 8 columns, row-major frame indices.
- World feet pivot: [24,49]; draw at native scale, position x-24, y-49.
- Transparent gutters, including a 7px airborne offset baked into actual generated leap sprite placement. No extra runtime hop/bob needed.
- Schema version 1. Manifest variants keyed by villager/herbalist/guard/wanderer. Each variant lists file, SHA-256, frame count, animations by action and direction (frames, fps, loop), full source crop provenance. Shared animation contract permits modular replacement of entire skin atlases; these are not separately composited clothing/body rigs.

## Actual coverage

| Role | Actual poses | Locomotion | Work direction |
|---|---:|---|---|
| villager | 30 | idle, walk, run, jump (all four) | down: work_trade |
| herbalist | 30 | idle, walk, run, jump (all four) | down: work_gather |
| guard | 36 | idle, walk, run, jump (all four) | down: work_guard; down/left: work_smith |
| wanderer | 30 | idle, walk, run, jump (all four) | down: work_labor |
 
Each role has a genuine stationary down-facing seated rest sprite and two distinct talking gestures; each has true opposite walk/run strides in four directions. Walking loops stride/pass/stride/pass at 8fps. Running loops two real poses at 11fps. Jump is nonlooping at 8fps; down has real crouch/leap/crouch/idle, side/up directions have idle/leap/idle only (no dedicated directional takeoff and landing). Work is two real authored gestures at 3fps; smithing has 3 authored gestures at 5fps. Idle/rest are static poses, not fabricated multi-frame clips. No climbing/swimming/death/sleep horizontal/carrying/mounting claims. Adult pack has no children or infants. Keep movement direction exact; stationary work/rest/talk may use actual down-facing only clip and explicitly orient stationary NPC toward it. Only activate run/jump/work based on real gameplay/domain state.

## Generated image briefs

Four individual role locomotion image calls: prior game NPC sprite image as style/identity only; generate one costume-consistent character in precise four rows (down, left, right, up), six columns (idle, opposite walk strides, opposite run strides, knees-bent leap), transparent RGBA, complete chibi-size body, distinct pose in each cell, muted antique pixel palette, no background, shadows, UI, text or grids. Villager straw conical hat and brown linen; herbalist low tied dark hair/green cream hanfu and satchel; guard slate blue cloth armor with dark hair/leather trim; wanderer indigo-grey robe and cream sash/topknot/travel satchel. 

One four-role action image call: role rows as above, six down-facing columns (two genuine labor actions specific to role, seated rest, two talk gestures, crouch prep). Villager trading cloth bundle; herbalist gather herbs; guard alert/hand-halt signal; wanderer two sweeps with broom. Same costume, muted palette, cell spacing and transparent background. 

One smith image call: guard role appearance with handheld small smith hammer, 2 rows (down/left) and 3 columns (raise hammer, strike toward external work surface, recover), no anvil/scene/background or combat. Source sheet contains all original artwork; extraction only crops and resamples.

## Build and validate

    python extract.py
    python verify.py

Actual output: PASS 4 role atlases, 6 original generated source sheets, 126 pixel-exact authored poses, 82 registered directional/action sequences. Checks include source hashes, reproduction of every source crop at exact anchor/scale, transparent frame edges, actual atlas hashes and dimensions, legal frame indices, distinct pixel hashes for real animated sequences, valid full-direction movement and authorized action coverage. All four native-scale contact sheets visually inspected for direction/pose/identity. Source image variants are independently generated and minor changes in hair/cloth details may remain; no reuse-by-recolor or invented skin layers.

Browser/game state integration is managed separately by runtime agent. No canonical repo write or publishing was performed here.
