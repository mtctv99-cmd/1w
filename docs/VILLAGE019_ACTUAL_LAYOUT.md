# Thanh Khê Thôn 0.19 — actual proportional scene authoring

Status: authored source candidate; no live activation. The prior planning audit
`THANH_KHE_VILLAGE_SCALE_PLAN.md` explains the proportions and staged design.
The working source now supersedes its candidate doorway clearance assumptions
with measured actual geometry, including the corrected public return coordinates.

## Authoring contract

The actor remains 32×40 canvas cell, collision radius 5px. Physical building
bounds must be at least actual floor dimensions +16px, leaving 8px walls
each side. Separate semantic building kind and art_key preserve service and
household behavior. The facade must use matching native generated art, not
stretch old sprites. Each building has exact planned rectangle, centered
entrance, body-clear return and actual room spawn; physical room sizes are
128×96,160×112,160×128,192×160 as appropriate. West proportional buildings
are a separate release; no West data is changed by this author.

`world/design_village_proportional.py` reauthors the two actual content files
from pinned old snapshots in `world/layout_sources` and approved
`world/geography/village-scale-layout-candidate.json`. The machine-readable
`village019-relocation-audit.json` records authored changes, old/new entrances,
returned coordinates, and reviewed safe migration points. Existing stable
town and interior IDs, dimensions 1024×704, chunk size512, local origin[0,0],
macro anchor[6300,4100], river x96..180 with two bridges, exact west/east seam
center aperture y266..296, spawn, resource and mob coordinates are retained.
No macro layout or geometry change. Existing 134 props retained (85 repositions);
37 ground patches retained; newly authored road graph and 180 masks reflect
the route corridors, with explicit retired road aliases. No source world scale.

NPC work/rest anchors are changed only for affected references. Mộc Nhi now
uses herb_a+[10,0]=[410,520], not the old obstructed [382,512]. Eight residents,
households, jobs, resource IDs and item/economy identifiers remain stable.
All ten entrance IDs and their twelve room/floor IDs remain stable.
Physical public returns tea [486,230], apothecary [698,230], forge [894,196]
are all within existing interaction range.

Existing valid saves should preserve exact player coordinates; unsafe newly
blocked town coordinates must migrate deterministically within the same dry
bank only, with reviewed west anchors [36,281],[36,544] and east anchors
[204,281],[519,359]. Actual save migration belongs to integration, not the
geometry author; do not silently reset stats/items/quests. Indoor invalid
points migrate using reviewed room anchors, not arbitrary exterior spawn.
Keep cache revisions bound to real art dimensions and authored content.

## Source checks

    python world/design_village_proportional.py --check
    python world/validate_village_habitats.py
    python world/validate_town_ground.py
    python tests/village019_geometry_validation.py

Actual source proof: four geometry tests pass, 18,270 body center/shoulder
samples clear, 25,426 of 25,434 sampled dry cells form connected walkable
component, 73 goals reachable (including 40 resolved NPC anchors, both seams,
resources and entrances/returns); all stable identity checks pass.
Independent actual room source QA passed 29,961 valid radius-5 nodes,
fixture AABB nonoverlap, the twelve stable room/floor IDs, reachable services
and stairs, reciprocal returns.

Pending release gate: final generated facade art/manifest and per-door visual
checks; regenerate catalog, content registry, chunks, ground rasters, master
binding and local atlas against exact final SHA; independent source QA,
native and WASM actual gameplay/doors/seams, save migration, NPC day cycle,
mobile/desktop real browser (standing at each door, correct roof depth,
resource visibility, no muddy layout or oversized sprites). No mock test,
no activation until required checks pass.
