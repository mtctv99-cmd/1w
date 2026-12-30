# World/Map Team — Atlas & Minimap continuation contract (0.26)

The atlas is cartography, never travel authority. The World/Map workstream remains separate from combat/HUD/character/equipment work.

## Source of truth and map levels

- Freeze `world/world-layout.json` (12,000 × 8,000 macro units; 6 regions, 19 initial anchors). Do not translate or warp geography to fit illustration. Add surveyed records through the geography owner. Macro units are not metres and have no established numerical conversion into local gameplay pixels.
- Macro atlas: use immutable geography, relief/biome sample grid, named river/routes and registry status. Art is visual texture only. A planned road or town is not a traversable route. Planned/unbuilt stays distinct, even when illustrated.
- Local atlas: use exact owner records in verified `web/chunks/index.json` and chunk files, including original coordinates, footprints, paths, waters, relief grid, seam corridors. Exclude interiors from exterior atlas. The selector enumerates actual authored exterior zones, never planned anchors. No separate navigation page; open within the game overlay; zoom/pan do not mutate gameplay.
- Tactical minimap: same local logical X/Y projection as gameplay terrain, with equal scales, actual interpolated actor/facing, and nearby resident owner records. No additional chunk requests from this map. Ground projection and vertical world rendering do not change logical coordinates. Active walk apertures may be marked only when resident on both sides; no portal icons or invented roads.
- Alpha 0.26 Thanh Hà Trấn must use registry coordinates and actual town source; new west seam global x=-2304, y=-54..-24, adjacent NW route. Report as active solely after actual playable geometry, route, QA and derived files pass. No fake town, no extrapolation into unbuilt spaces.

## Performance and growth

Macro map uses on-demand verified tile levels. Local atlas currently fetches one compact *static cartographic index of the authored Thanh Khê exterior only*; this is not the full world or live actor simulation. It streams visible ground detail only (up to 6 decoded visible rasters, 2 concurrent fetches); absent, incomplete, failed, or projected ground stays schematic, not stretched. Local-detail zoom limit is relative to current fit with at least 2 CSS pixels per world pixel reachable; labels use absolute local scale rather than percentage, so expansion does not prematurely display noisy labels or prevent close inspection. Reuse the map frame across close/reopen; release pending and decoded terrain detail on hide.

When an independent exterior space/continent is built, add a per-space atlas index keyed by space ID (with explicit region metadata and player context); do not append all continents to this one index. Budget compact local index metadata and split per-zone record blocks if the single local-space payload becomes large; actual data loading shall remain view-bounded. New seam layouts must extend the explicit top/bottom/left/right aperture contract before changing renderer support. Do not claim infinite world streaming until tested with real separately indexed spaces.

## Layer ownership and QA gate

Geography owns macro geography, altitude datum, authored routes/boundaries and climate planning; climate is not a real-time weather overlay until the simulation emits an authoritative weather state for the map region/time. Environment owns proportional settlements, architecture/orientation, assets, path footprints, water crossings and interiors. Engine owns deterministic catalog/chunk/geography/master/tile and ground build outputs; atlas owner consumes these, builds the two HTML atlas bundles and local-atlas index, then verifies. Never run overlapping output builders in the same checkout. QA uses actual manifest/assets, real WASM movement and browser interactions, including pointer/wheel/pinch/keyboard, seam crossing, player tracking, TV/desktop/portrait/landscape and no duplicate or wrong-world markers.

Validation before commit:
1. Frozen macro identity, canonical anchor positions; explicit active/planned status.
2. Every local cartographic owner source hash, seam corridor and visible link; altitudes, paths, river and building geometry exact. No derived drift.
3. `npm run build:web`; `node tests/minimap_projection.mjs`; `python tests/local_atlas_validation.py`; `python world/atlas/build_atlas.py`; `node world/atlas/verify-local-atlas.mjs`; run the map camera, macro geometry and local relief verification suite.
4. Independent real browser map/minimap checks against actual running candidate, including actual travel into the town and back. Verify no forced gameplay camera movement while viewing atlas, stable map scale, correct current-zone marker and that zoomed pixels stay sharp. Inspect screenshots of both scales, including the minimap at the route aperture.
5. Only after real QA passes, root merges source and reproducibly derived artifacts and performs commit/push/release. Unbuilt places remain planning markers.
