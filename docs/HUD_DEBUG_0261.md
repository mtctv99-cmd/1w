# Alpha 0.26.1 — HUD debug and typography

Base: signed Alpha 0.26, commit `0d6fd4459f71b4460b16a2ca54983b90d930a41e`.
No map layout, atlas data, assets, terrain, geography or weather-plan mutation.
No new interface art: keep the existing original Thủy Mặc generated surfaces.
The shared five-tab pane and gear drawer retain their established axes and
viewport-independent canvas/camera dimensions.

## Confirmed source defects and scoped changes

- The avatar and minimap previously always restored their own button/canvas
  focus after a pointer-opened window closed. A subsequent Space could activate
  the button/open the map instead of triggering the game dash. Pointer entry or
  close now restores the playfield; keyboard Enter/Space and Escape retain
  accessible button return focus. Explicit post-panel WASD also resumes actual
  playfield focus. Existing fresh movement controls under a desktop panel are
  intentional; the simulation is not paused and the old opening-stop hook is
  preserved.
- The mount fallback referred to the obsolete Skills route. It now points to
  Nhân vật · Trang bị → Quản lý ngự hành.
- Establish compact type roles of 10 (metadata/shortcut), 11 (label), 12 (data)
  and 13px (body), selected line-height 1.25/1.35. Do not globally scale the
  application or alter game-world labels. All font assets remain self-hosted
  Vietnamese Noto; actual font coverage verified with all six bundled WOFF2,
  154 Vietnamese canonical/decomposed codepoints per face, mark/mkmk tables
  and existing manifest hashes/license.
- Regular desktop skill slots use 70×50px so long labels such as Phong Nhận
  (actual local Noto regular glyph width 64.7px at 11px before kerning) have
  room. Small desktop retains compact hotbar. Mobile keeps the 44px target
  rectangles, exact wheel positions, and smaller utility faces; only captions
  and label/icon proportion rebalance. Vital stats align through consistent
  label columns and tabular numerals. No new button or decorative border.
- Gear cards use the same generated slot art, 58px fixed card height (68px at viewport widths ≤420px), smaller
  contained 24px icons and slightly larger state/caption text. Character drawer
  geometry, ownership, equipment slots and capacity semantics remain unchanged.
  The fixed header retains five tabs and a flush corner close; content scrolls.
- Keep map team's title/projection untouched. Optional touch coordinate text
  now 9px instead of 7px, clock/north 10px.

## Real acceptance gate

1. Managed browser at 1358×860 and larger desktop, 320/390 portrait,
   780×390 landscape: all five tabs, no horizontal overflow/moving shared
   geometry, gear drawer and detail hit areas, no unreadable/clipped labels or
   graphic overlap. Confirm exact real WOFF2 loaded (not font fallback).
2. Desktop pointer Avatar/open/close and minimap modal/open/close, then Space
   directly with no intervening canvas click. Confirm focus and actual
   authoritative dodge; keyboard-only open/Escape retains expected focus.
3. Touch 44px targets, no joystick on PC, true touchscreen/explicit override
   uses existing controls, fullscreen control stays touch only, rotate/rescale
   releases stale gestures. Confirm default/learned hotbar and skill cooldowns
   against actual authority; never seed fake DOM state.
4. Separate fresh save/fixture namespaces in QA only. Original production
   save/setting keys unchanged, no QA observer/fixture on release origin.
5. New Rust WASM required for separate gear loot-projection correctness fix.
   Run exact native, WASM and independent browser tests; no mocked result counts
   or release claim prior to passing actual gates.

## Integrated candidate engine gates

Exact compiled 0.26.1 WASM SHA-256:
`ee61a2cf858012e46d3317ed84ef0fced0d1ba9b69308aab1a79de08181bdd66`.
TypeScript compiled; native Rust 77 passed, zero failed, one explicit
historical-fixture-only ignore. Actual native HTTP six regression scripts
passed (combat, aim, immediate keyboard dash, progression, skill migration,
invalid/future/malformed save fail-closed). All 22 real WASM core/regression
scripts passed, including mounted loot projection, genuine historical skill
and profession migration, storage death and reciprocal Thanh Hà seams.
This is runtime evidence only; independent browser/visual QA still gates
publication.

Independent 320×640 browser QA found two-line gear captions could extend
the status 5px below a 58px card. The narrow-only 68px card height preserves
all text, existing panel geometry, and the actual touch target; independent
320/390 retest is required on the corrected CSS candidate.
