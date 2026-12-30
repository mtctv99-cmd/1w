# Thanh Hà Trấn · Khu chợ Đông — Alpha 0.26 candidate

This milestone opens **one real eastern market ward**, not the whole town. The canonical macro marker Thanh Hà Trấn [6100,3940] is unchanged. Future wards, city administration, defensive walls and outer streets remain planned; north/west/south edges stay closed until separately surveyed and built. Do not place a portal that skips the footpath. World coordinates, elevation and seam are geography-owned. This is a dry local zone; the town's larger basin/water routes are not invented.

## Local plan and scale

- Zone `thanh_ha_tran`: 1024×832, 16 px tiles, 32 px adult reference, exterior plane origin [-3328,-135], road seam toward the east x=-2304 global, y=-54..-24. Local entry [1000,96]; reciprocal NW [24,96]. Walk seam, not door teleport.
- Enter from the east slope via fixed centerline width 30: [1024,96]→[896,96]→[768,72]→[640,72]→[512,112]→[416,144]→[320,144]→[224,144]. The flat town pad [32,32,608,544] at z=64 supports buildings.
- Two small stone marker posts at [512,76],[512,152], native 28×42 original generated sprites, blocker 12×10 each. No fake town wall or overhead north-facing arch across an east-west road.
- Main pedestrian market spine width 24 [224,144]→[224,552]→[440,552]; cross lane width 24 [112,342]→[560,342], residential spur [128,342]→[128,370] and south lane [128,552]→[224,552]. Market court x238..344,y212..350 with accessible stalls, a well and walkable fronts. Generated large stall 64×52 at [272,244], blocker 48×24; reused small 36px NW market stall at [330,244], block 28×16. Market trader actual Rust-backed trade at [260,269].
- Building facades all face south; entrances face the street/courtyard, no door facing a blocked lane. Native art width physical footprint +4px; interiors wall allowance 8px each side. Existing generated original pixel architecture reused, no procedural facade drawings.
- North home [56,188,144,112], doorway [128,318]→`thanh_ha_home_n_ground`; southern home [56,388,144,112], doorway [128,518]→`thanh_ha_home_s_ground`. Each true floor 128×96; each real bed rest.
- Khách Điếm [352,184,176,128], doorway [440,330]→`thanh_ha_inn_ground`. True floor 160×112; real two separate bed rest fixtures, table, shelves, hearth.
- Luyện Khí Phường [352,384,176,144], doorway [440,546]→`thanh_ha_forge_ground`. True floor 160×128; actual blacksmith service at [76,125] using existing crafting rules (profession teaching uses the engine's explicitly registered same-scene workbench source; no fabricated NPC mentor); anvil, tool rack, ingot rack and bench.
- Four interior exits return four pixels in front of the matching exterior door. Every building in this ward has an authored actual room, no decorative fake entrance.
- Two residents, guard Lưu Trực and herbalist Hạ Lan, have schedules, home/market/work/rest/food route anchors, and real paired home scenes. Herb point [676,586] among authored trees; ore [315,26] on ridge, within 48px of actual rock. Existing town-specific economy is not extended by pretending these residents run a fully simulated farm/trading ledger. Garden on x560..634,y390..544 is visual horticulture with fences, not a fake harvestable crop system. Forest and meadow persist on the east/south outskirts; the ward has no monster spawning in the market.
- Keep room scene IDs, NPC and POI IDs stable in subsequent changes to avoid save corruption. Source geometry and assets are separate, never derive collision from decorative art color.

## Source/validation

`world/author_thanh_ha_tran.py` deterministically authors seven JSONs from existing source and geography height data. It uses shared helpers from `world/author_tay_bac_lo.py`. Baseline commit is 70391d13690ea859c7dbebe3bc85875f9fcb0e62. Existing NPC/household records retain the exact ordered prefix; two records appended in each. Geography owns additive NW seam connection.

Reproduction from unchanged baseline checkout:
```
python world/author_thanh_ha_tran.py --baseline /path/to/base --height world/geography/thanh_ha_tran-elevation.json --check
python tests/verify-thanh-ha-environment.py . 
```
Static geometry uses actual authored collision, 5px body radius, elevation grade support, road full-width plus shoulder, true floor dimensions and reachable service points. This is **not** a Rust/WASM or browser release certificate. Independent real QA must test chunk streaming, both crossing directions, all doors, merchant transaction, real forge and commerce teaching only at registered sources, forge service with learned profession/resources, gathering, accessibility and save/reload, plus visual ground and asset layering. Do not claim deployment before those results pass.
