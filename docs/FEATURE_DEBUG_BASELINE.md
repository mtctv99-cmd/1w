# Functional debug baseline — Alpha 0.25.2 / 0.26

Scope: basic feature regression, separate from world/terrain production,
HUD visual browser QA and equipment transaction audit. The following tests
used actual compiled Rust WASM/real native HTTP commands. No mocked gameplay
state, no edited positive fixtures, no production player save. Deliberately
malformed input is used only for negative save tests.

## Reproducible artifacts
- Alpha 0.25.2 source: Git `70391d13690ea859c7dbebe3bc85875f9fcb0e62`.
- 0.25.2 WASM SHA-256:
  `4c1a13d15b97b62919aea72a3818f10047fbd437681fe668551196cef6a6188d`.
- 0.25.2 native Axum SHA-256:
  `5b343bf93f50c399e962fb10b083d9408f94afde73d4a2c009387231e50b64a5`.
- 0.26 map QA final WASM SHA-256:
  `8b222e9719fd0a0f0e43ffc807de08600b4c729047022a9a409c758aa745bc38`.
- Historical 0.23.2 skill fixture generator validates actual released WASM SHA-256
  `b4b25b924091706d46612149a2ac1b4503c994b50812ce93379e9bd2180b075b`.
  Profession migration uses authentic old 0.22.4 and 0.23.0 releases.
  Save spatial negative tests start from genuine actual Alpha0.18 save
  (fresh town spawn, 12 stones, 1 pill, mastery version 1, layout revision 0).

## Actual WASM regression commands passed on both engines
Run these from game root with the actual release WASM path as first argument,
`SKILL_LEGACY_WASM` pointing to the verified 0.23.2 binary where required,
and historical fixture/engine arguments as described by individual tests.

- `skill_learning024_wasm_e2e.mjs`: only basic attack and dash initially;
  real skill teachers, cost, duplicate denial, learned-zero and prior unlocks.
- `sprint0252_wasm_e2e.mjs`: Shift speed, stamina, diagonal, lease, reload,
  seam, mounted restrictions, meditation.
- `currency0252_wasm_e2e.mjs`: physical linh thạch, capacity, drop/pickup,
  sealed storage and migration.
- `keyboard_dash0212_wasm_e2e.mjs`: immediate Space, cost, cooldown,
  duplicate, seam, river and closed boundary collision.
- `combat_loot_wasm_e2e.mjs`: currency and enemy pickup/drop once,
  corpse harvesting once, no cultivation from monster kill.
- `combat_aim_wasm_e2e.mjs`: auto/manual/target lock/cooldown and actual
  obstacle geometry, persistence, moving cast, no-target denial.
- `player_progression_wasm_e2e.mjs`,
  `player_progression_universal_kick_wasm_e2e.mjs`: skill/mastery,
  equipment independence, potential CAS, actual damage and resource cost,
  no unearned cultivation/XP, durable save.
- `npc_quests_wasm_e2e.mjs`, `interior_wasm_e2e.mjs`:
  actual NPC tasks, cross-zone resources, once-only reward, room/floor
  transitions, physical collision, rest not cultivation, roundtrip.
- `aim_gesture_wasm_e2e.mjs`, `skill_cooldown_wasm_e2e.mjs`:
  gesture direction, cancel, duplicate prevention and exact cooldowns
  (343 display/authority samples).
- `basic_combat_wasm_e2e.mjs`: punch/kick independent XP,
  actual armed/unarmed damage, stamina, dash exhaustion and collisions.
- `hud_action_wasm_e2e.mjs`, `hud_context_wasm_e2e.mjs`:
  interaction availability matches actual transaction/range/resource
  state; remote, capacity, mounted and dead-player denials.
- `floating_joystick_wasm_e2e.mjs`: 4,070 geometry samples, actual
  movement, independent second-pointer charge, cancellation.
- `player_strike_wasm.mjs`: eight directions, four chronological body
  frames, no rewind or new effect during cooldown.
- `professions_wasm_e2e.mjs`: actual prior migration, physical currency
  mass and legacy overflow, default empty professions, real mining and
  trade before learning, source proximity/duplicate/capacity rejection,
  real learned ranks/crafting XP, save/reload, no cultivation gain.
- `save_migration_fail_closed.mjs`: invalid legacy layout coordinates,
  future revision, malformed JSON leave original state unchanged;
  current-layout blocked/out-of-bounds positions intentionally recover
  same-scene spawn, clear traversal but preserve every other durable field;
  recovery is idempotent.

Additional 0.25.2 actual WASM tests passed: charged/double dash, blink
appearance parity, day/night NPC duty schedules, pill/mount quick-tap
gate, sword swing, mount visual (32 actual cels), boar visual (106 frames),
and combat loot UI.

## Real native Axum 0.25.2 tests passed
`basic_combat_http_e2e.py`, `combat_aim_http_e2e.py`,
`keyboard_dash0212_http_e2e.py`, `player_progression_http_smoke.py`,
`skill_learning024_http_e2e.py`, `save_migration_fail_closed_http.py`.
All use isolated saves and ephemeral localhost ports. The keyboard test
observed approximately 3.75ms direct HTTP versus 263.63ms historical
gesture classification in that run; not a claim about device latency.
Native save negative scenarios preserve exact original file bytes.

## Debug decisions
No new engine-runtime correctness defect was observed in this tested scope.
The canonical HUD context and profession harnesses had stale pre-0.25.2
expectations: the 12 starting stones carry 60g physical mass, and current
inventory revision is 2. Updated the canonical harnesses using previously
reviewed release QA expectations; both actual release binaries pass.
The old save failure test conflated legacy source-invalid position rejection
with intentional modern safe spawn recovery. Updated tests and migration docs
to distinguish these policies without changing runtime behavior or map
geometry. Inventory, equipment, coins, XP, NPCs, quests, clocks and other
durable fields remain exactly preserved in modern recovery tests.
Production HUD visual/browser QA and equipment audits are reported separately.
