# Thanh Khê Thôn — interiors and floors

## Scope of this vertical prototype
The user wants to deepen the village rather than widen the map. Exterior open
world remains its own seamless geometry target. Interiors are legitimate local
spaces reached only by walking to an existing building's door and interacting
(F/touch). Each stair point joins only neighboring levels of the same building.
There is no arbitrary teleport menu or additional macro location.

- Trà Quán (tea): ground-floor counter uses the same real trader commands;
  second floor guest beds restore HP/Qi over time without giving cultivation;
  climb to attic storage and return. Attic furniture is decorative; no storage
  permission/inventory functionality is claimed.
- Nhà khách (home_d): unlocked public-demo residence floor with bed/hearth,
  allows real rest. Access is explicitly public_demo; this is not player ownership.
- Other buildings, private locks, furniture placement, chest inventories, rent,
  player-owned houses/family routines and shop economics remain future work.

## Contract
Stable floor zone IDs are registered under the existing village macro anchor and
existing building ID, with floor ordinal, authoritative room bounds and access
policy. Every registered doorway links the exterior building foot to its ground
floor. The compiler rejects mismatched entrances, skipped floors, or stairs
connecting unrelated buildings. The exterior and floor maps share existing
World/SaveData position, zone and quest persistence. A saved interior position
restores to that floor; ongoing rest stops on reload to avoid offline gain.
Physical steps and doors are designated `stairs_up`, `stairs_down`, `door`
POIs validated against the active reciprocal registry. Their arrivals stand
clear of furniture and avoid instant reverse-triggering. Walls use the floor
rect and furniture uses real Rust AABB collision. No direct floor-index player
teleport command. Future ownership must validate owner/guest access on the server.

Chunk output uses the existing chunk schema; each floor has an independent
payload and explicit interior metadata. Current authority still loads authored
zones; independent world streaming remains a later runtime change. Macro atlas
filters interior floor IDs so no duplicate settlement markers are created.
Interior visuals use generated sprites, a cutaway north wall, wood tile floor
and centered camera. Browser layout remains subject to actual visual QA.

## Verification
- Rust unit/integration commands and geometry checks.
- Catalog and chunk generator deterministic validation and collision seam test.
- Real WASM `node tests/interior_wasm_e2e.mjs` for door, floor, trade, rest,
  collisions, save/reload and returning. NPC and combat regressions.
- Native HTTP through separate disposable save and browser QA if available.
