# Thanh Khê Thôn 0.19 — compact proportional interiors (authored candidate)

Scope: preserve 10 existing building identities and 12 actual floor scene IDs. No change to West 0.18, macro map, story, or service authority. Approved exterior survey from `1w-village-scale-plan/world/geography/village-scale-layout-candidate.json`; interior source `content/` re-authored with `world/author_rooms.py`. Original 0.17.1 room data read-only baseline. New room sizes are physical usable floor bounds; reserve at least8px each exterior wall side, no prior oversized demonstration rooms retained. All current fixtures, bed/rest, altar, trades/craft, POI/door/household and resident IDs preserved. Art stays real existing generated source, no placeholder new sprites. Solid footprint width is capped at rendered art width−4, and all fixture bounds remain within the real floor. No new interactable fixture or invented output.

| Room type | Usable inside floor | Scene extent |
|---|---:|---:|
| Modest home_a/c/d/f, shrine | 128×96 | 160×160 |
| Family home_b/e | 160×112 | 192×176 |
| Apothecary / forge | 160×128 | 192×192 |
| Tea ground and 2nd | 192×160 | 224×224 |
| Tea attic | 160×112 | 192×176 |

Tea stair pair ground/up and second/down aligned x176, second/up and attic/down aligned x48; real targets near aperture. Attic reduced under roof, no fictitious 3rd full built level. Tea retains 2 beds upstairs, actual service at ground. Public return points updated after independent QA flagged >34 interaction distance: tea486,230; apothecary698,230; forge894,196. All other approved returns exact. Ground entries actual safe spawn from contract. Actual room furniture reflow includes mirrored modest houses, family central hearth/cradle away from bed heads and accessible resident/caregiver anchors. NPC and economic simulation unchanged, actual remapped NPC route needs independent runtime proof.

Migration contract `world/room-migration-contract.json` includes old/new actual floor bounds/spawn for all stable room IDs and new exterior door/return coords. Demo migration owner handles actual Rust revision/version: preserve valid prior raw position; if blocked or outside new floor use normalized same-ID floor coordinates and deterministic valid reachable same-room fallback (never teleport outside). Exterior blocked relocation nearest safe same dry bank. Old inventories/potential/quest/household/cooldown, citizen state, loot IDs and other durable fields must survive; test actual prior engine saves from all twelve floors, and old town both banks. No save mock/manually injected fixtures. West release coordinates independent.

Validation `tests/validate_rooms.py`: independent actual 1px radius5 BFS all service/door/stair/spawn/work/customer/resident/household/arrival anchors, real sprite alpha bounds in each scene and collider constraints; all 12 pass after chair and public return refinements. `qa/ROOM_PLACEMENT_STATIC.png` actual generated art from real authored rooms, static inspection only (not live actor screenshot). `qa/geometry-results.txt`. Final Rust native/WASM, old real save migration, 2-day actual NPC zero-block/economy, floor doors/actual trade/rest/craft/altar and managed browser desktop/mobile remain release gates. No canonical changes yet.
