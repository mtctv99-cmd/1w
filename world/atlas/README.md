# Nhân Giới Atlas v0.3
Copy the built `world-map.html` directly to `1w-game/web/world-map.html` and Site `dist/world-map.html` on integration. This is fully offline/self-contained, including generated art texture and existing Jade UI assets. Keep or archive the source images and build files in this folder for reproducibility.

- `world-layout.json` is copied unchanged from actual project canonical world data. Bounds, 11 polygons, 4 rivers, 4 mountain ranges, 6 geographic regions, 19 original locations and route IDs are unchanged.
- Actual field metadata comes from `field.json`. Added only as a separate display anchor at (6360,4100); canonical town remains (6300,4100).
- Both map modes use the same projection and exact clipping; art contains textures only. Texture atlas built with built-in ImageGen using existing project world art as style reference: 6 equal grid textures (ocean, snowy terrain, sandy terrain, green meadow, temperate forest, humid forest), no text, maps, roads, landmarks, rivers or coastline.
- Main and mini map use identical coordinate data. Routes and regional overlay available in either mode. Field marker disambiguation: overview hides it only when too close to village marker; sidebar and search always show both, focus zooms to 1200%.
- `python build_atlas.py`; `node verify-atlas.mjs` tests actual HTML data and its runtime projection logic against original project, including 11,760 screen/mini round trips. No mocks. Browser/touch interaction QA pending integration, since Site preview is in use.
