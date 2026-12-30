# Nhân Giới Atlas — streamed texture and survey-density mode

Independent integration from the camera/catalog candidate. Core camera and geography (atlas-geometry.js) are unchanged. Actual canonical content/world-layout.json and content/world-catalog.json are verified against embedded atlas snapshots. No new geography, landmarks, or gameplay zone extents.

## Run / copy

- Source: this folder contains existing runtime files, original generated texture art, build_tiles.py, tile-layer.mjs, build_atlas.py, verify_tiles.py, verify-render-lod.mjs, existing camera and geography verifiers.
- Built outputs: ../../web/world-map.html, ../../web/local-atlas.json (lazy drilldown), and **entire ../../web/atlas-tiles/**; copy those together into actual game's web/ and Site dist/. Former single self-contained HTML must now be served with raster tiles from same directory. HTTP/static host required (file:// may prevent tile fetch; vector fallback still works).
- atlas-tiles/ contains real generated terrain raster hierarchy, manifest, and SHA-256 per file. Existing original 1536×1024 ImageGen texture atlas is clipped to canonical masks. Each tile 512 logical px, 2px shared gutters, 256-color palette derived from source; 6/24/96 tiles at L0/L1/L2. Master bundle SHA bound to manifest; regenerate tile levels when source master changes.. No synthetic local details.
- HTML 125 KiB vs prior 1.2 MiB. Exact encoded byte sizes are in the manifest; only visible tiles requested. No external network service required.

## Modes and diagnostics

- tiles: actual raster levels L0–L2 selected by physical scale, visible tiles only, at most six HTTP/decode in-flight, coarse fallback and exact vector base while loading. Decoded cache max 64.
- vector-detail: at 1000% semantic survey zoom or when physical pixel density exceeds 1.2× finest raster source, exact canonical shapes with muted low-noise region fills and screen-width coastline. Current map knows geographic anchors, not surveyed area detail. Hint explicitly explains this; canonical rivers, mountains, labels, search and marker clicks still work.
- vector-manual: user toggles off art. Existing routes and region overlays remain independent.
- Minimap always uses exact same vector geometry/projector with low noise.
- Main canvas #map exposes real data attributes terrain-mode, tile-lod, tile-visible, tile-ready, tile-fallback, tile-decoded, tile-pending, tile-errors. In vector mode tile LOD=-1 and visible=0; cache may remain, queue suspended. Pending older in-flight requests may finish and settle. Actual diagnostics, no fabricated status.

## Rebuild / tests

From atlas folder:

    python build_tiles.py --world ../../content/world-layout.json --art terrain-textures-source.png --master ../geography/master.json --out /tmp/1w-atlas-generated
    # Copy generated manifest.json and tiles/ from /tmp/1w-atlas-generated to atlas-tiles/.
    # Generated qa/ masks can be copied to ../../qa/ for verification.
    python build_atlas.py
    node verify-atlas.mjs
    node verify-camera.mjs
    node verify-render-lod.mjs
    node verify-local-atlas.mjs
    python ../../tests/local_atlas_validation.py
    python verify_tiles.py --world ../../content/world-layout.json --art terrain-textures-source.png --master ../geography/master.json --out atlas-tiles --qa-dir ../../qa

Tests passed for actual embedded runtime data and camera (11,760 coordinate/mini transforms, 4,634 camera assertions), actual manifest/loader LOD and vector policy at 1200% / 1959% for 5 desktop/mobile sizes DPR1/2, 126 actual tile hashes/dimensions, 217 shared pixel gutters, 17,824 independent geometric samples, all original landmarks on land. Browser rendering/input await root's actual browser test; no mock UI or claim of verified browser performance. No engine files or canonical repository changed.

## Remaining visual work

Current texture uses existing generated art with interpolated master biome presentation weights and subtle relative relief shading. New high-quality relief/forest/water/coast sprites and authored biomes still required for geographically rich artwork. Accurate local footprint and surveyed-detail assets must be authored before drawing zone-level landscape on macro atlas. Do not magnify texture noise to fake detail.

Local drilldown: see [LOCAL_ATLAS_DRILLDOWN.md](../../docs/LOCAL_ATLAS_DRILLDOWN.md). Build automatically regenerates local data from actual web/chunks manifest, owner records and source art; static deploy must include local-atlas.json and four terrain assets. No macro-to-local scale.
