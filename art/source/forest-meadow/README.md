# 1W — Thanh Khê Ngoại Vực forest and meadow asset pack

Production original generated terrain/prop assets, isolated candidate. Copy needed PNGs from assets/ into the agreed runtime asset locations; source manifest retains exact hashes, dimensions, original source crop rectangle, tileability or bottom-center anchor. No new gameplay map/geography/collision/resource data in this pack. Existing actual town grass, dirt, cobble, water, riverbank, waterfall remain unchanged.

## Ground tiles
- meadow.png — 64×64 RGB: matching town grass color, sparse blades and tiny flowers.
- forest-edge.png — 64×64 RGB: generated mottled grass/moss transition, midpoint color between meadow/forest floor.
- forest-floor.png — 64×64 RGB: subdued olive/brown leaf litter.
- scree.png — 64×64 RGB: muted gravel and grass, no implied ore collection.
All opposing pixels match exactly, through the same narrow edge feathering method as the current terrain pack. Do not place hard biome boundary at the actual east village seam. Continue existing grass there, blend meadow and forest edge farther from entry and paths. Terrain nearest-neighbor, repeat every 64 world pixels.

## Props
All true RGBA transparent edges, bottom-center anchor [width/2,height-1]. Sizes chosen at existing gameplay sprite scale. Art geometry alone **does not authorize collision or resource semantics**.

- meadow-clump 18×14, meadow-flower-patch 24×16, forest-mushrooms 19×16 — low decorative clumps, nonharvestable.
- forest-root-edge 38×22, forest-leaf-cover 25×20, forest-scree-patch 24×16 — visual ground treatments. Can sit under actual resource entities only when data owns those semantics. Avoid painting false ore/herb nodes.
- forest-pine 37×45 and forest-broadleaf 43×40 — individual tree variants consistent with original sizes; preserve actual tree footprints.
- forest-pine-cluster 60×56 and forest-tree-cluster 60×49 — optional paired foliage; render only where actual tree grouping/collision or purely background treatment explicitly allows.
- forest-rock-cluster 40×28, forest-boulder 32×26 — mossy stone variants; actual map content defines collision.
- forest-riverbank 40×64, forest-waterfall 72×96 — optional variants only on actual existing water edge/cascade; no new rivers/waterfall topology created.

## ImageGen source briefs

Built-in ImageGen (not code-drawn) generated three native original atlases.

1. terrain-texture-atlas.png — 2×2 equal square swatches: meadow, darker forest floor, muted rocky scree, olive grass/moss transition. References actual current grass and dirt PNG; target subtle repeating low-noise game texture at 64px, no baked map, routes, text or large objects.
2. foliage-prop-atlas.png — transparent 2×4 atlas: small grass, tiny wildflowers, mushrooms, exposed roots/fern, single pine, single broadleaf tree, paired conifers, paired broadleaf group. References original generated tree/pine/herb asset; muted same world style, transparent gaps, full canopy, visible trunk/root.
3. rock-river-prop-atlas.png — transparent 2×3 atlas: moss rock cluster, moss boulder, leafy cover, stone patch, vertical riverbank and compact cascade. References original generated rock/herb/riverbank/waterfall. Same slightly elevated top-down perspective, muted palette and clear full prop silhouettes.

No static landscape image or hidden labels. Source/grass-reference.png is an unchanged copy of current terrain grass used solely for color continuity normalization. Meadow and edge generated art shifted only by a deterministic mean-color adjustment; no source reference pixels copied into new tile. Resize/crop/alpha trim/edge normalization preserve actual artwork. See assets/manifest.json for source and artifact SHA-256, exact extracted rectangles, color deltas, dimensions and anchors.

## Build and verification

    python extract.py
    python verify.py

PASS: all 18 runtime asset hashes, exact pixel provenance, alpha/transparent corners/edge gutters, and 4×64 opposing repeat edges. Meadow mean RGB delta from real town grass [0.34,0.16,0.79]. Forest edge means intermediate between meadow and forest floor. Actual 2×2 repeated textures and all native-scale prop contact sheets inspected. No mock interaction or game runtime claims; field integration belongs to map_overlay. Internal QA images not user-facing preview. No publication/canonical repo writes.
