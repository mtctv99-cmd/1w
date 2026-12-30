# Thanh Khê Thôn • rural layout V2 (staging)

Feedback: the first layout had isolated houses and trees on a repeated grass field,
over-large stone square and disconnected functions. V2 uses the village as a
riverside settlement: two compact residential compounds with shared dirt lanes,
small front yards and fences with actual collision, a market facing the main road,
field and water access, and separate quiet/craft areas. Existing generated sprite
assets are reused; no programmatically drawn replacement art.

## Spatial layout
- **Xóm Bắc**: four houses form two rows between the river and market, with shared
  alley x328, north lane y114, southern courtyard lane y244. Houses face the
  actual walkable southern doors. Home_d remains the real public guest entrance.
- **Chợ ven đường**: market frontage immediately south of tea/apothecary, dirt
  and stone only where people actually walk. Two reserved stall shelters on
  frontage y326 face a narrow market lane y350; they are real collidable props,
  not new player shops. Well at (566,381) serves the market and residential lanes.
- **Nam Điền**: homes home_e/home_b are now adjacent facing the shared lane at
  y532; paddy and vegetable garden beyond the yards, orchard adjacent. Farmer Lâm
  Tâm walks from home_e to the actual crop lot, then toward the actual food delivery
  yard. Mộc Nhi lives beside the herb garden and has an actual gatherable herb POI.
- **Xóm Lò / Võ Trường**: forge and timber/stone storage on the dry rocky fringe;
  mộc nhân in separate small training courtyard, not next to shrine. Ore deposits
  in actual rock patches reachable via tracks.
- **Tĩnh Viên**: shrine remains near southern shared path and screened by bamboo,
  blossom trees limited to shrine entry. East meadow is quiet, not a scatter of
  identical houses. Tree types follow authored groups: riparian, upstream, ridge,
  orchard, shrine bamboo, meadow. No fake timber harvesting.
- Main road bends gently from north bridge toward the east seam; road graph
  generates short overlapping terrain masks for diagonal edges rather than
  oversized path rectangles. Local roads and lane width are collision-checked.
  Bridge openings and stream footprint remain exact server geometry. The
  original river is retained intentionally rather than painting misleading
  water bends over a rectangular collider.
- Stable macro anchor [6300,4100], spawn [519,359], two actual river crossings,
  east seam x1024/y266..296. Existing tea/home_d doors and paired interior return
  coordinates, all quest and resource IDs and original resource cooldowns remain.

## Resource habitats and economic sites (real data)
`content/town.json` now associates each herb/ore POI with `habitat_lot_id`.
A lot has habitat, optional generated surface, bounds, and type. Coordinates
are actual feet/interaction points rendered by the existing generated resource
sprite, chunk payload carries the full POI record. Validation uses the same
Rust collider and authoritative node positions; no visual-only resource nodes.

| Resource ID | Actual habitat lot | Spatial reason |
| --- | --- | --- |
| herb_a | farm_herbs | cultivated herb bed by the southern homes |
| herb_b | east_herb_patch | woodland herb patch with nearby tree cluster |
| herb_west_bank | west_herb_patch | riparian soil less than 48 px from the water |
| ore_a | forge_ridge | dry rocky outcrop beside forge track |
| ore_b | east_ore_edge | rocky southeast fringe |

`design.economy_sites` identifies existing `farm_paddy_a`, new
`market_food_yard`, and actual farmer/cook IDs. The Rust NPC simulation resolves
these from world data and asserts farmer work lies within the rice lot, delivery
lies within market, cook work lies within that same market, with valid collider
positions. Rice, vegetables and orchard art represent scenery/NPC production;
no player crop/wood harvesting feature claimed. Preserved real grain/meal economy
and existing quest rewards/material costs.

## Validation / integration
`python world/design_village_v2.py` regenerates authored local arrangement
only. `python world/validate_village_habitats.py` verifies habitat/site IDs,
asset existence, land proximity, and exact resource or economy anchors.
Then run `python world/build_catalog.py && python world/build_chunks.py`,
TS, Rust Native and WASM builds and real regression suites.

Native `World::validate_habitats` enforces valid resource coordinates, free
collider, appropriate herb/ore lot and nearby rock/wooded habitat; actual NPC
sim asserts crop/market job locations. Real collider flood-fill tests every
road centerline, POI, door and reachable map; old saves preserve IDs and valid
local positions or relocate safely under preexisting migration rule. Existing
generated art manifest now has a layout-use note rather than changing provenance.
Visual browser acceptance still required; this file is not a screenshot and
does not imply the staging layout has been published.

### Route robustness at 20 Hz
The tightened compounds exposed a genuine navigation edge case: with 50ms ticks
Lâm Tâm could stall at a thin fence corner although 200ms-tick tests completed.
NPC path segment validation now analytically checks the same fence/furniture
AABBs, building rectangles and tree/prop collision circles in addition to
authoritative World::blocked sampling at 0.5px. All 32 actual village NPC home,
work, market and rest anchors checked for exact free positions and a route.
A two-day 9,600-tick actual WASM audit with save/reload at 4s found **zero**
blocked samples across both exterior zones; no instant teleport used.
