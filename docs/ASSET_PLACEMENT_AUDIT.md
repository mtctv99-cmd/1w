# Kiểm định bố trí asset Thanh Khê (Alpha 0.11 visual-only pass)

**Method.** Reconstructed both outdoor maps from all 10 actual pre-rendered
ground rasters, the current catalog coordinates and generated PNGs with the
same bottom-center, width, height and feet-Y transform as the client;
annotated the unexpanded physical collision shapes and actual POI coordinates.
These technical static composites are an audit of placement, not purported
browser gameplay screenshots. The rendered client subsequently uses the same
asset/controller transforms. Actual engine tests are separate, compiled WASM.

|Severity|Real IDs / evidence|Decision|
|---|---|---|
|High|All four physical bridges: village river x96..180 at y256..304 and y520..568; exterior x448..528 at y384..448 and y656..720. The north-south reference deck visibly puts side rails across both E-W entrances.|Replace with new native, generated horizontal deck with railings north and south. Three-slice compositing keeps rail thickness, stretches only deck to collision band; no visual bridge where engine water blocks. This rebakes all 10 exterior rasters through the actual 0.11 shared compositor.|
|High|Town `world_gate` legacy x1004,281 showed front-facing north-south asset on east-west seam. `field_west_gate` is already hidden in the live client (legacy stable ID still exists).|Draw one oblique side-view generated gateway with two legible near/far footings using authored chunk link `thanh_khe_east` (x1024, y266..296), never duplicate gates or re-enable portal transition. Original `prop-gate.png` retained for a future north-south gate.|
|High|Six homes `home_a,b,c,d,e,f` have doors roughly right of center; forge and apothecary had visually indistinct/offset door. Engine entrances at fixed front-center.|New generated home variants and workshops preserve original native dimensions/footprint and have visibly open doors. Measured nearest threshold center lateral error 5–11 px for replacements; tea/shrine center unchanged. Threshold approach stays 10–16 px south of sprite feet and all actual registered doors tested.|
|Medium|`home_d_fence_l/r`, `home_a_fence_l/r`, `south_yard_fence_l/r/b` previously scaled entire 96×40 three-post fence down to 22–32px width: posts implausibly became 9–13px high.|Crop real generated one-section two-post fence from original atlas and render 28px high, retain authored width, anchor, block_size and intentional yard gaps. Large farm fence unchanged.|
|Medium / future physical geometry|`field_natural_northwest_grove_copse_01`, `field_natural_east_south_grove_copse_35` and 19 other multi-tree clusters have broad canopy art (~70–86px wide) with a single foot-circle (radius10–12); branch/canopy can overhang traversable ground. Outer crowns at map boundary may be clipped by presentation viewport.|Keep collision unchanged: actual roots anchored centrally, dense canopies can occlude actors correctly through feet-Y layering. Precise individual trunk colliders inside multi-tree artwork would be a separately approved domain/nav geometry change, not silently added in this visual pass.|
|Low / reviewed|Town river-source pines, bamboo at workshops and shrine; field single broadleaf/pine/rocks, lanterns at bridges and gate, market stalls, well, shrine. Front building roofs overlap northward, props sorted by bottom foot y; red collider annotations align to base rather than canopy body. Lanterns draw on physical foot point and flame above.|No geometry changes. Keep existing bottom-center anchor, shadows and depth sort. Short fence art adjusted as above only.|
|Low / consistent|Town `herb_a` at garden, `herb_b`, `herb_west_bank` wild; `ore_a/b` rocky fringe. Field `field_herb_west/grove/river/north_east` plant/forest; `field_ore_south/east` rocky slope. Farm plot, orchard and vegetable art visibly agricultural; resource sprite on actual POI, not fake harvest from decoration.|No coordinate, habitat, POI, timer, collider, NPC schedule or job changes. Existing visual crop/wood/ore categories preserved.|

**Provenance.** `art/source/placement-audit/`: actual ImageGen source sheets
with exact crop/nearest-neighbor transforms, source and output hashes. Retain
original 0.11 base source atlases; replacing runtime PNGs does not overwrite
source reference art. Ground build updates renderer revision + all 10 lossless
WebP raster entries deterministically. Chunk JSON, macro atlas, content and
Rust binary remain byte-identical. The bridge asset is selected from the first generated sheet; its ambiguous initial gate variant and a second single-visible-post variant were rejected. Final oblique gate uses a third generated source with two distinct footings.

**Tests.** `python tests/asset_placement_validation.py {baseline}` verifies
source/output hashes and pixel crop provenance, dimensions, alpha, measured
doorway coordinates, ten raster manifest entries and exact baseline
content/chunks/atlas equality. `npm run build:web`, `npm run build:ground` and
`npm run check:ground` exercise actual TS and decoded Canvas2D ground pixels.
Original actual WASM SHA
`64af2fd06224b187077c637f7ca002e85cc3cbb8e28a47c94cc7836444aa23e3`:
9600 real ticks over two days + save/reload, zero blocked resident samples;
household maxBlockedTicks=0, 8 actual residents enter/exit; all 10 buildings
actual enter/return, floor save and indoor craft; continuous outdoor seam in
both directions, off-lane blocked. No mock engine, no claimed multiplayer.

**Alpha 0.12 integration.** The visual audit itself remains geometry-only. Separate traversal domain work changes Rust/items, not town/field geometry. Exact chunk index, both world-map/local-atlas outputs and geometry remain byte-identical to Alpha 0.11; merged ground derivatives rebuilt with renderer `503ee94a989508105ce15d76e6338127da214b869294b65ff3287dc2befc0fe0`, 10 files / 2,373,936 B / 1,785,856 decoded pixels exact. Final `tests/asset_placement_validation.py` PASS without baseline (catalog items intentionally changed); actual final 0.12 engine household test maxBlockedTicks=0, all ten doors/craft/return and continuous seam PASS.
