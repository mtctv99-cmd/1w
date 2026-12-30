# Thanh Khê Thôn — completion of building interiors

## Player-facing scope (staging, no new external region)
All ten exterior building IDs now lead to real interior spaces through their
physical exterior door; tea house still has the three existing connected
floors (ground, second, attic). No exterior footprint, V2 habitat, spawn,
road, macro coordinate, continuous town/forest seam, quest ID or existing
outdoor service point was changed. Room IDs are separate local floors; the
macro atlas still exposes only the original two outdoor zones, not household
or workshop pins.

| Building | Local room ID | Use in the actual prototype |
| --- | --- | --- |
| tea | thanh_khe_tea_ground/second/attic | existing actual trade, guest rest, upstairs/attic |
| home_d | thanh_khe_home_d_ground | existing guest room and bed |
| home_a | thanh_khe_home_a_ground | Hàn Du's authored home, bed |
| home_b | thanh_khe_home_b_ground | Châu/Mộc household; beds, cradle and actual resident anchors |
| home_c | thanh_khe_home_c_ground | unassigned residential room, bed; no fabricated resident |
| home_e | thanh_khe_home_e_ground | Lâm household; beds, shared table and anchors |
| home_f | thanh_khe_home_f_ground | Lý Minh's authored home and bed |
| apothecary | thanh_khe_apothecary_ground | actual alchemy bench consumes two herbs for one pill |
| forge | thanh_khe_forge_ground | actual forge workbench consumes two ore for weapon tier |
| sect_shrine | thanh_khe_sect_shrine_ground | same altar/meditation rule as existing exterior altar |

Current access is explicit **public_demo**, unlocked for exploration. There
is no fabricated ownership, lock, burglary, purchase/rent or private chest
inventory mechanic. Furniture is generated art with actual collision;
decorative tools/ingredients/storage/rugs/cradle are not fake player
harvest or economic nodes. Workshop service location uses a physical
`fixture:true` POI (no duplicate NPC sprite). Outdoor service points remain
for legacy gameplay. Player crafting costs/yields and meditation balance
unchanged; shrine altar neither multiplies nor stacks bonus.

## Schemas and actual NPC coordination
`World.interior`: parent zone ID, immutable exterior building ID, floor
ordinal, authoritative floor bounds, existing access policy. Optional
`resident_anchors: {npc_id:[x,y]}`, `household_anchor:[x,y]`,
`work_anchor:[x,y]`, `customer_anchor:[x,y]` are stable real positions;
all actual positions validated free by Rust at load. Family rooms 224×208;
single rooms 192×192; workspaces 256×224. Exterior entrance IDs
`<building_id>_entrance` and interior return `<building_id>_exit` use existing
reciprocal registered door POI shape and actual target spawn; never arbitrary
map teleports. Arrivals intentionally stand more than 34px away from reverse
door triggers. Domain save restores floor ID and exact free position and
clears ongoing bed rest on reload. NPC identities remain authored separately
and interior-aware routing is owned by companion NPC simulation integration:
same resident must exist only once in the actual current scene, not as an
interior duplicate. Infant follows caregiver scene. This interior-only
candidate supplies all route anchors; it does not claim NPC indoor migration
until companion runtime tests pass.

## Artwork
Previously generated 16-piece interior pack reused. New generated
12-piece workshop art from ImageGen is preserved in
`art/source/interiors/` and `web/assets/interiors/workshop-manifest.json`.
Workshop cabinet, herb rack, mortar table, anvil, forge hearth, workbench,
ore/tool rack, sacks and candle use authored bottom-center pivot and collider
footprints. Tall furniture is deliberately placed with feet far enough below
top wall; no generated image is stretched into a walkable floor or painted
across colliders. Existing chunk renderer loads the actual prop asset by kind.

## Verification and integration
- Reproducible data `python world/complete_village_interiors.py`.
- `python world/build_catalog.py && python world/build_chunks.py` produces
  14 active local scene IDs (2 outside, 12 rooms) and 22 chunks.
- Native Rust World validates all room anchor/POI collision, all ten ground
  door pairs and non-reverse return arrivals.
- Actual WASM test `node tests/village_complete_interiors_wasm_e2e.mjs`
  walks the actual exterior geometry to each of the ten physical doors, enters,
  saves/reloads same floor and inventory/quest/household state, rests or meditates
  where present, exits to paired location. It then gathers actual outdoor herbs
  and ore, enters alchemy/forge workshops and verifies recipe output and actual
  input consumption. No seeded/mock state used.
- Existing tea upper floors, combat/economy, prior save migration, seamless
  exterior, chunk interest and streaming regression suites remain.
- Browser visual acceptance requires live renderer QA; no claim of browser
  verification from unavailable local Chromium.
