# Gameplay map streaming — scalable world roadmap

## Owner's requirement

Nhân Giới may be huge, but never load every region at once. Preserve the approved macro atlas and the current local geography. Macro atlas tiles and gameplay chunks are different concepts: the overview need not contain playable terrain. No new physical macro-to-local scale, map boundary, or village is approved here.

## Implemented foundation (candidate only)

- Authored geometry is still `content/town.json`, `content/field.json`, and catalog identity. `world/build_chunks.py` deterministically generates separate chunk payloads and a tiny index from those actual zone files. No geometry or authored entity IDs changed.
- Spatial key: `(zone_id, cx, cy)`. Immutable cache key also includes the source revision digest. Coordinates remain the current local world-pixel plane, never rebased on crossing a chunk. Baseline chunk = **32×32 tiles**, i.e. 512×512 px at current 16 px tiles. Partial chunks at edges are clipped.
- Manifest: `web/chunks/index.json` has zone ID, source revision, local dimensions, chunk/tile sizes, spawn, NPC home IDs, per-chunk bounds, neighbor keys, relative file path, byte count and SHA-256. Payload `web/chunks/<zone_id>/<cx>_<cy>.json` has same zone/revision/key, exact bounds, clipped halo bounds, original river geometry, records with original data and stable ownership. Every entity has exactly one owner key; copies in overlap/halo are read-only, not independent resources or monsters. Existing objects with authored IDs retain them. Trees/paths without authored IDs receive content-hash keys and source order; geometry edits intentionally change anonymous keys. Add durable authored IDs before permitting player ownership/modification of such entities.
- Collision halo is 192 px, exceeding current maximum skill reach 166+7 px, collision radius 5 px, and NPC navigation edge sampling. This is a **minimum for current rules**, not a hard future limit. Derive maximum from new combat rules before extending them. Static crossing shapes retain original geometry; do not clip collision boxes to chunk core.
- Rust `State.chunk_interest` reports actual authoritative player/current zone interest: `{zone_id,chunk_px,current:{cx,cy},authority:[{cx,cy}],prefetch:[{cx,cy}]}`. Authority covers a 192 px radius square plus all intersected cores. Prefetch covers a 320 px margin and a 1.25 s projected displacement along validated live movement; lists are disjoint and bounded. WASM and native domain share this calculation. Save data is unchanged; the key is recalculated from real player position after reload. This is an interest protocol, not yet the rendering/collision streaming engine.
- Static files are individually fetchable by a later client on native Axum or static Site. Do not upload the full per-zone chunk directory as one eager JSON response; its index is the only startup metadata. Current 4 village chunks and 6 outer-field chunks deliberately prioritize overlap correctness; total duplicate bytes exceed two tiny original maps and are **not** proof of a bandwidth improvement.

## Critical distinction: not yet full streaming

The current Rust world registry still parses both active full-zone files and ticks all residents/timers. `World::blocked`, combat, NPC pathing, `GET /api/world` / `web_world`, and JS canvas background cache retain whole-zone behavior. No existing gameplay behavior changed or fake frame-rate result asserted. This candidate prepares deterministic chunks, validates their collision data, and exposes live interest. It is unsafe to drop arrays/sim actors before the following phases.

## Phase 2 — real visual streaming

1. Add a renderer `ChunkProvider` abstraction. Load index plus current-zone metadata only; use real camera world bounds calculated by renderer (`camX,camY,viewW,viewH`) to compute intersecting chunks, one-chunk draw halo and directional lookahead. Union render interest, server authority/prefetch as needed, and pinned transition assets. Prioritize visible center/core then approaching direction and halo. At fit/minimap, use a separately generated tiny coarse layer or marker index; do not fetch every gameplay tile to draw an overview.
2. Fetch immutable payloads asynchronously by revisioned URL, verify revision/key/hash, deduplicate in-flight requests by key, cap concurrent downloads initially 4 desktop/2 mobile and measure. On zone transition use monotonically increasing request/zone epoch to discard stale responses. Failed requests retry with backoff and prioritize visible missing chunks; no global blank screen for a distant failed chunk.
3. Cache decoded art and chunk draw surfaces independently. Suggested starting budgets subject to profiling: 64 MiB mobile/128 MiB desktop gameplay cache, LRU evict nonvisible chunks outside extra hysteresis ring; never evict a visible/pinned chunk. Dispose Canvas/ImageBitmap/textures explicitly. Shared sprite/tileset assets loaded once by asset ID and reused. Render only visible core using stable world coords and global feet-Y ordering; overlap shapes rendered exactly once by entity ID, keep tree/path source visual variant. Generate per-chunk background surfaces; remove whole-zone background canvas allocation. World map remains its own precise data-driven atlas.
4. Prewarm destination spawn and camera bounds before confirming gate viewport transition. Keep last valid frame/loading affordance if missing, never display false terrain or accept client decisions about passability. Retain existing input and save schema. Add real HTTP and browser verification for desktop/mobile; inspect Network panel to prove no fetch of distant zones, and cold/warm loads, cache eviction and no stale cross-zone responses.

## Phase 3 — authoritative physics and game simulation paging

- Server/store is source of truth; client chunk payload is for presentation, not deciding collision/loot/skill targets. Replace `World::blocked`, `nearby`, combat ray/range and pathfinding with spatial queries over loaded immutable collision chunks plus overlap and halo, preserving exact old geometry. Closed edge checks and swept movement across chunk boundaries must include both sides. Unknown/missing authoritative chunks are not passable until validated; server loads next required chunks before moving, never teleports to client-provided coords.
- Simulation AOI union across players, NPC active routes and combat/projectiles. Dynamic entities use durable IDs and exactly one live owner by current position, not spawn position. Transfer across seam atomically after collision validation; use spatial index queries over halo without duplicate damage, XP, loot, NPC quest or inventory mutation. Keep combat actors and projectiles pinned until safe completion. Distinct authority radius from visual render interest; camera zoom does not grant larger attack range.
- NPC coarse routing: authored home/work/rest/shop anchors retain stable IDs. Route graph between active chunks and gates, A* inside core+neighbor halo with same actual collision predicate, line-of-sight simplification. Save `current_zone_id, chunk_coord, local_position, goal, energy, route_id, route_progress, simulation_clock` per stable NPC ID with serde-default migration. Coarse inactive schedule advances deterministic route/travel/time only while server world clock runs, then snaps/interpolates to valid position when activated. Quest commands still verify actual NPC current zone and <=34 px, not home zone. Pin moving NPC when observed, never duplicate NPC in two chunks or teleport on reload.
- Resource cooldown, mob HP/respawn, quest progress, economy and entity ownership persisted independently of loaded chunks; keyed by stable entity IDs and zone namespace. Store elapsed/remaining against a persisted world tick; cold chunks compute due state transitions without ticking every frame, no offline resource gain beyond agreed rules. Dirty chunks flushed atomically with world clock; on crash use journal/version, idempotent transactions, then evict only after persistence acknowledgment. Existing saves `world_id + local_position`, `zone_states`, NPC, quest progression remain compatible. If content revision changes, validate existing position via same collision; relocate nearest reachable valid point in same zone then safe spawn fallback; archive unavailable zone data rather than reset. Persist no ephemeral cache interest.
- Native Rust architecture: small zone/chunk manifest registry always resident, provider on disk/object storage with bounded cache, async reads off main tick, worker for route computation. WASM browser single-player currently statically embeds entire zones; true streaming requires an async JS-to-Rust resource ingestion/reset bridge and readiness state machine, not pretending `include_str!` fetches chunks. Build tests for both modes before claiming smooth world streaming.
- Snapshot protocol: `world_id, revision, epoch, server_tick, chunk_key, entity_id, entity_revision` + deltas/tombstones for moving or retired elements; immutable geometry referenced by hash, not resent on each tick. On transition clear previous AOI only by epoch, carry player and persistent IDs safely.

## Flight and large-world travel

WASD remains. Flight/ngự kiếm/ngự khí altitude and speed are server validated; no client unlock. Increase prefetch horizon dynamically using actual verified speed × measured p95 fetch/decode latency + braking/stopping distance + halo. Prioritize swept route/corridor and next gates. Flight may pass ground blockers only per actual altitude/access rules, not unavailable geography. Clamp simulation and prediction at validated loaded boundaries; at high speed render lower-detail distant layers first. Chunk coordinate remains local, altitude independent; large regions link by explicit validated local-map gateways/routes, future real seamless chunks share one lattice only once approved.

## Acceptance and metrics (future release gate)

Current foundation evidence: deterministic export of 10 real chunks; exact ownership/cardinality, file hashes, reciprocal neighbors and partial boundaries; actual Rust `World::blocked` equivalence at >100k points including chunk seams, plus real WASM player movement through horizontal/vertical seams, active zone gate, partial interest subset and save/reload. Existing gameplay regressions remain required.

Full streaming release requires:
- cold start and flight/walking movement real browser/network traces: only manifest + visible/prefetch requested; no entire map startup payload or giant Canvas; request count/bytes/latency tracked, chunk eviction and memory bounded;
- no collision difference at any seam, no double damage/harvest, no missing NPC or resources; native + WASM actual command tests with delayed chunk loads and real crossings; reload after movement, combat, NPC errands, cooldown and eviction;
- actual desktop/mobile viewports, WASD/joystick, resize, DPR 1–3, cross-zone stale-fetch/cancel recovery, real device profiling. Target desktop 60fps/mobile 30fps under measured device/network profiles, no claim until benchmark. Keep UI and existing player data intact.

## Reproduce current candidate checks

```sh
python3 world/build_catalog.py --check
python3 world/build_chunks.py
python3 world/build_chunks.py --check
python3 tests/chunk_manifest_validation.py
cargo test
cargo build --manifest-path wasm/Cargo.toml --target wasm32-unknown-unknown --release
node tests/chunk_interest_wasm_e2e.mjs
node tests/zone_e2e.mjs wasm
node tests/npc_quests_wasm_e2e.mjs
```

Native chunk delivery smoke (`cargo build && python3 tests/chunk_http_smoke.py`) launches a separate Axum process and temporary save, obtains live authoritative chunk interest through HTTP, fetches only manifest + current chunk, verifies revisioned payload bytes/hash. This confirms independently fetchable payloads, not real renderer streaming.

## New village metadata compatibility

The proposed new Thanh Khê layout retains the same local world bounds, tile size, zone IDs, macro anchor and gateways. Chunk schema v1 is extended additively: zone manifest includes authoritative `name`, `river`, optional `design:{status,layout_revision,terrain}`. New record categories `roads`, `lots`, `districts`, `river_source` store the exact authored data, with source ordinal. Rebuild `design.road_graph`, `design.lots`, `design.districts` from records in stable order, and retain zone-level terrain metadata. Props retain exact authored `block_size` (centered AABB expanded by player radius) and `art_width`; compiler overlap bounds conservatively include both collision and actual PNG aspect/feet pivot. Cache revision incorporates world data, partition revision and art dimensions. Geometry owner key and IDs remain stable; duplicate halo entries never create separate entities. Native verification reconstructs roads and lot costs, collision props, and compares against actual `World::blocked` + `npc_walk_cost` including precise fence edges.
