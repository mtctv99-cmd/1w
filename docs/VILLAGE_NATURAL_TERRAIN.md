# Thanh Khê Thôn — natural outdoor environment (Alpha 0.9 staging)

This authored layout refines the existing village after feedback that the terrain
and yards looked incomplete. It is **not another map** and does not change
Nhân Giới, the Thanh Khê macro anchor or any zone boundary.

## Design intent

- Riparian meadow follows both banks and both sides of bridge crossings.
  Actual river width, north/south bridges and the underlying water collider
  remain unchanged. Generated wet grass/river edge texture occupies authored
  irregular polygons rather than painting a false navigable/blocked bank.
- Northern tree and pine clusters now sit in a real forest-floor texture
  enclosed by gradual meadow transition. Eastern ore nodes sit on actual
  rocky ground, while east and west wild herbs grow on their real woodland and
  riparian floor instead of a fabricated rectangular cultivated herb bed.
  The existing cultivated herb_a garden, rice, vegetable and orchard lots
  retain their original generated crop tile and semantic ownership.
- Irregular worn soil in small door yards, through lanes, markets, the shared
  well, workshop and training ground, with worn stones at the tea/dược đường
  entrance and quiet shrine. The 11 broad rectangular courtyard path fills
  have been removed and replaced by polygon patches. All 24 original road
  centerlines and all 100 narrow road masks remain, including actual door
  steps and the east seam corridor.
- Southern paddy and orchard have meadow/wet berm transition rather than
  abruptly resting on uniform grass; shrine bamboo is backed by a shaded
  floor and screened from the neighboring meadow. Eastern meadow and wood
  groves feather gradually to the unchanged seam so both outdoor zones join.
- Residential garden beds use small existing generated flower patches at
  the sides of all six home door areas, not random scatter; additional
  bamboo hedges frame courtyards. Existing trees/fences/doors are not
  moved. Physical bamboo and rock props have radius; roots/flower patches
  are purely decorative and cannot be harvested. No invented timber/herb
  nodes or extra NPC economy. All 42 added props use existing generated
  assets, no procedural substitute artwork.

## Typed terrain contract

content/town.json -> design.ground_patches contains 37 stable local polygon
records, each with id, name, kind, bounds [x,y,w,h], surface, and
surface_outline [[x,y], ...]. Bounds are derived only from outline extrema
for chunk culling; the polygon is the real authored ground coverage. Surface
keys agreed with renderer: meadow, forest_floor, rocky_ground, riparian_grass,
packed_earth, stone_wear, shrine_ground (grass/water allowed for future
explicit patch definitions). Renderer uses generated natural terrain texture
assets and blends edge masks at global tile phase. No shape of a texture
creates collision, loot, harvest nodes or settlement ownership.

World::validate_ground_patches ensures valid bounds and finite polygons,
known generated surface types, nonzero polygon area and required wild
resource points inside matching habitat patch. Python validation additionally
rejects crossing polygon edges and new props inside a building/water.
Resource placement, job/crop sites, doors and return points remain authored
unchanged. NPC navigation favors actual road rectangles, gives crop/orchard/
ridge lot cost priority, then favors the actual packed-earth/stone-wear
polygon of walkable courtyards. Existing physical World::blocked rules remain.

Chunk builder adds ground_patches records with deterministic owners and
closed conservative bounds/halo. Partition revision 3 tags the new schema.
Stream reconstruction and seam tests compare polygon NAV cost as well as
real collision. Existing zone identities, macro positions, seam x1024/y266..296,
all room IDs, stores, resident anchors and resource cooldown IDs remain stable.

## Verification / integration

- Run python world/design_village_natural.py for deterministic data. Run
  python world/validate_town_ground.py [original-town.json] to validate 37 simple
  outlines, resource surface correspondence, generated props, and exact
  preservation of old macro/building/POI/resource/gate/bridge/road/economy
  coordinates. It found and corrected two decorative flowers overlapping
  foundation feet before final release.
- Run python world/build_catalog.py && python world/build_chunks.py and
  catalog/chunk/habitat validators. Existing biome/plant art provenance retained;
  renderer agent supplies natural ground texture pack and blending separately.
- Run native Rust tests including all 24 road centerlines, 32 NPC exact
  home/work/market/rest anchors, 10 physical building entries, true colliders,
  all chunk seam ownership and NPC walk costs.
- Run actual WASM 20Hz two-day NPC activity & save/reload test, real household
  indoor/economy conservation/child-caregiver route test, actual entrance and
  interior crafting, continuous seam/AOI and prior save migration.
- This isolated data/domain candidate does not change renderer or publish. Final
  visuals are verified on the combined client by release integrator.

Integrated actual 0.9 gates: combined 41 native tests, compiled WASM and 34/34 prior regression commands pass. Actual household two-day 20Hz route/economy test with prior released 0.8 save confirms all eight resident door journeys, no blocked episodes, finite grain/herb/remedy/meal ledger conservation. Actual 10 door visits and indoor craft, real quest turn-in with native restart, and continuous exterior in both directions. Root visual QA confirms natural ground/paths/forest; no new invented resource, house or job.
