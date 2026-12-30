# World Catalog v1 — stable geographic identity

Current geometry is frozen exactly (existing coordinates, polygons, all 19 canonical locations and all six proposed trade routes). This phase does not choose a macro-to-local scale, add country borders, add map content, or change saved positions.

Authoritative files:

- `world/world-layout.json` — original canonical geometry. SHA-256 pinned in `world/catalog.json` so accidental edits fail.
- `world/catalog.json` — stable country IDs with provisional starting ownership only; explicit zone-to-location relationships; zone availability and gateway endpoint IDs. No new spatial boundary or political claim.
- `content/town.json` and `content/field.json` — source of actual world dimensions, tile size, local coordinate positions and gate destinations (not duplicated in authoring).
- `world/build_catalog.py` — deterministic generator checks anchors are inside canonical land and their declared region, stable parent chains, route references, zone dimensions, gateway endpoints/return routes and planned-vs-active status. It generates exact copies of canonical geometry, runtime catalog metadata and Rust active world/gate registries. Only registered active worlds and gates work in gameplay.
- `world/atlas/build_atlas.py` — compiles the same derived registry into the existing offline atlas; no hard-coded playable-zone set. The old fixed `field.json` input in the atlas directory is unused.

The starting chain remains Nhân Giới → Thiên Nguyên Đại Lục → Trung Châu → Đại Chu Quốc (initial ownership) → Vân Lạc Thành → Thanh Hà Trấn → Thanh Khê Thôn. Other landmarks retain canonical identity and are planned; the field is an active subordinate zone under Thanh Khê. Future countries, boundaries, physical macro footprints and new route corridors need their own approved revisions. Current save schema/key and zone IDs remain unchanged.

Generate/check:

```sh
python3 world/build_catalog.py
python3 world/build_catalog.py --check
python3 tests/world_catalog_validation.py
python3 world/atlas/build_atlas.py
node world/atlas/verify-atlas.mjs
cp world/atlas/world-map.html web/world-map.html
cargo test
cargo build --manifest-path wasm/Cargo.toml --target wasm32-unknown-unknown --release
node tests/zone_e2e.mjs wasm
node tests/npc_quests_wasm_e2e.mjs
```

Catalog validation is structural and geometric: it does not imply new roads or unbuilt regions are playable. Actual Rust collision, NPC routes, gates, material collection and save migration remain tested through commands on real engines. New geography revision requires explicit approval to update the pinned digest.
