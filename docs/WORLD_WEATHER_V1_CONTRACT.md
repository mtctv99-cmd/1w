# World/Map · Climate & Weather v1 (phase after 0.26)

**Planned contract only.** No change to the current game, macro, active catalog, save, movement, combat, clock speed or assets. First bounded release: all five Thanh Khê/Thanh Hà exterior zones share one weather cell, nineteen linked interiors shelter characters. Do not expose planned regions as playable because climate design exists. See WORLD_MAP_TEAM.md for programme.

## Source authority

- Canonical macro 12000×8000 SHA 956261440aca949687dea6000b6be3eff097c916a2e23e6842db6a5a563b7169, six regions, 19 anchors, 11 biome legend entries. Climate is a separate layer referencing canonical IDs; no coastline, route, mountain or anchor edits, no political-border dependency.
- climate-contract.json is proposed source; climate-schema.json shape; semantic validator binds actual reference catalog and clock. Reference hashes bind actual combined 0.26 repository files via repo-relative paths. The package deliberately contains no duplicate clock source, catalog, or master snapshots. Validator reads these directly from the target repository and verifies exact scene display labels. Re-run after integration; later deliberate source changes need a new reviewed source manifest.
- Rust owns time/weather, client presentation only. NPC simulation already saves elapsed f64. START_HOUR=6, SECONDS_PER_HOUR=10; day=floor((6+elapsed/10)/24)+1 and hour mod24. Game::tick advances this simulation with dt clamped up to .2 seconds. Use elapsed f64, not rounded world_hour f32. No Date.now, real clock, offline advancement, independent timer, RNG per tick or client weather command.

## Seasons, interval and deterministic state

Proposed 30 in-game days per season (Spring, Summer, Autumn, Winter), 120 days/year; same global calendar, different local probabilities. Interval six in-game hours (60 active seconds), transition first 30 game minutes (5 active seconds). These are tuning proposals; do not modify existing clock. Fixed v1 world seed for current single-player realm, not per character/chunk. Future multiplayer uses immutable authoritative persisted world seed and compatible migration.

Absolute game minute M = floor((6+elapsed_active_seconds/10)*60), interval I = floor(M/360). Season index = floor(M/1440)//30 mod4. Choose seasonal weights at interval start. ASCII hash payload concatenates contract ID, fixed seed hex, climate cell ID and decimal interval separated by vertical bars. FNV-1a u64 wrapping (offset 0xcbf29ce484222325, prime 0x100000001b3), then SplitMix64 as in weather_reference.py. Unsigned result % 100, cumulative weights in exact weather_ids order. Previous interval max(0,I−1). Same consecutive weather valid, no forced toggle. Integer transition numerator=min(M%360,30), denominator=30. O(1) derive on reload; no replay or reseed. Cosmetic client interpolation from received snapshot only.

Snapshot fields: climate_cell_id, profile_id, absolute_game_minute, season_id, interval_id, weather_id, previous_weather_id, transition_numerator, transition_denominator, sheltered. Version/seed immutable; no separate mutable weather clock or save RNG. Future region transitions must be specified separately; no abrupt seam rerolls. Do not send full climate matrix every tick.

## Climate regions

Catalog defines default + lookup for every canonical biome per region. These are planning defaults, never automatic playable assignments. Survey stable climate cell by actual terrain, biome, catchment, elevation and exposure; same connected exterior plane may span neighboring macro anchors. Snow only in surveyed boreal, alpine, cold_steppe, not merely because winter arrived in warm climates.

| Macro region | Default profile | Examples |
|---|---|---|
| Bắc Hàn Vực | boreal | snow/alpine, cold steppe; riparian requires survey |
| Tây Hoang | arid | desert/dry steppe, dry wind; cold highland only if surveyed |
| Trung Châu | temperate_inland | meadow/forest/riparian; high alpine separate survey |
| Đông Vực | coastal_humid | wet forest inland; marine only actual coastal/sea |
| Nam Mộc Vực | humid_forest | seasonal rain, forest fog; drier biome overrides |
| Đông Hải | marine | island coastal exposure; mist and wind; no fake marine travel |

Initial cell trung_chau_thanh_khe_thanh_ha_basin, temperate_inland, same for Thanh Khê Thôn, Ngoại Vực, Tây Lộ, Tây Bắc Lộ and Thanh Hà Trấn·Khu chợ Đông. All 19 linked interiors inherit this cell sheltered=true, including 4 Thanh Hà interiors. Biome defaults do not imply actual hydrology. Country ownership, chunk coordinate, camera, movement and loading cannot alter schedule.

## Visual & asset plan

Weather follows restrained Thủy Mặc pixel style, muted palette, no giant panels. Generated original assets: small transparent pixel drop/splash, mist-band alpha texture, snowflakes for future cold regions only, dust motes for arid and wind streaks for marine. Cloud dim as subtle presentation, no sky-box. No snow accumulation, water level change or fake flooding. Use provenance + nearest-neighbor and real screenshot checks. One reusable camera-sized overlay max, 96 particles desktop / 48 mobile, reduced-motion static tint only. Limit fog opacity 20%, cloud dim 18%; day-night remains main lighting. Weather particles render before name labels/aim/HUD; preserve player/terrain readability. Small weather glyph/tooltip next to existing clock optional, minimap accurate, no new big panel. Indoors suppress precipitation/fog/dust/wind and retain warm room lighting, no clock or weather reroll. Exit shows outdoor current weather even if interval changed while inside. No weather audio required.

## Non-goals

No combat/HP/speed/friction/target vision/cultivation/loot/economy/NPC schedule/crop/flood/flight/water-depth changes. Weather visibility cosmetic only, no fog-of-war or collision modifications. Any gameplay effects require future simulation/balance approval. No new region activation or macro edits.

## QA acceptance and handoff

1. Run python tests/weather_contract_validation.py from the repo after importing these authoring-only files (install jsonschema if missing). For verification outside the repo, pass --repo-root pointing to actual checkout. Python semantic/schema static validation against actual repo source files (not runtime): checks mandatory biome/region coverage, all real active exterior/interior graph assignments and scene labels, reference hash, clock source, 80 explicit golden vectors and year checks. Revalidate against final integrated catalog. Missing assignment must fail closed and not display fake weather.
2. Rust actual native + WASM arithmetic parity with golden vectors; test save retains exact elapsed and state after restore. No fabricated mock snapshots. For elapsed runtime tests call actual Game::tick (dt clamps .2s); season arithmetic vectors are distinct from actual long-runtime evidence. Verify boundary, midnight, transition, stable seed, season and weather weather IDs.
3. Actual browser: observe at least three live intervals, midnight, save/reload mid-transition, cold boot. Move all five exterior zones both directions while weather stays same, enter actual inn/tea house/forge and return with shelter and no reroll. No new full world payload, no camera jump or loading fade.
4. Screenshot real day/night/fog/rain and indoor, test mobile landscape/portrait, desktop, reduced-motion and slow network. Actual compare memory, frame time p95, FPS, cache and requests to 0.26 baseline; particle cap test. Reject performance regressions above agreed threshold before release. Caps are proposed, not measured claims.
5. Golden schedule checks for all profiles and seasons (cold future areas remain unbuilt), no snow all year in current cell. Verify deterministic same-core state on all 24 scene IDs regardless scene order. Static visual only: run actual matched combat/movement/trade/loot/NPC/save sequence and compare unaffected gameplay state. Independent QA signs off; root approves commit/push only after pass.

Status: data specification, JSON schema, reference arithmetic and golden vectors prepared. Runtime, generated art and independent browser testing are future milestone work.
