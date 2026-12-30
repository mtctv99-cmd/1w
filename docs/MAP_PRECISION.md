# World atlas precision and catalog integration

The existing Nhân Giới atlas is generated from canonical geography + the world catalog (see WORLD_CATALOG.md). Layout, existing terrain artwork, all 19 source landmark positions, the extra field anchor and the current local maps remain unchanged. Active-zone status, available-zone list, selection readiness and region readiness use the catalog instead of assuming the starter and field are always the only playable places.

## Camera

The exact embedded `atlas-geometry.js` owns world/screen projection, mini-map projection, wheel anchoring, drag, anchored moving-midpoint pinch, fit/clamp and resize. Width/height and pointer positions are CSS pixels, DPR is render density. Render and hit-test use the same transform. Fit still shows the world; max zoom is 32×, close playable settlements focus with a 36 CSS-px separation where achievable. The renderer uses exact vector coastline/regions at high zoom and preserves nearest-neighbor texture rendering. Tile pipeline, new villages, political boundaries, macro-local physical scale and new playable areas are intentionally not integrated.

## Rebuild and verify

```sh
python3 world/build_catalog.py
python3 world/build_catalog.py --check
python3 tests/world_catalog_validation.py
python3 world/atlas/build_atlas.py
node world/atlas/verify-atlas.mjs
node world/atlas/verify-camera.mjs
cp world/atlas/world-map.html web/world-map.html
cargo test
cargo build --manifest-path wasm/Cargo.toml --target wasm32-unknown-unknown --release
node tests/zone_e2e.mjs wasm
node tests/npc_quests_wasm_e2e.mjs
```

Both atlas copies must remain byte-identical. Precise deterministic camera checks run the exact embedded source (including translated mathematical bounds only as a test). They are not a DOM or browser test. For real browser regression, run `CHROMIUM_PATH=/path/to/chromium node tests/verify-map-browser.mjs` with Playwright installed; then exercise the actual embedded in-game map overlay, including touch/desktop, open/close/reopen, resize, pan, wheel, pinch, search, selection, cancel and minimap. The camera candidate addresses pointer drift, pinch tracking and stale hit targets but browser interaction tests remain required before release. Physical phone performance requires physical-device verification.
