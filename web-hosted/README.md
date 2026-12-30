# Hosted single-player Rust/WASM adapter

Native Axum serves `web/index.html` and provides HTTP API endpoints; this
adapter must **not** be loaded by the native server. The browser-only hosted
build copies `web/` to its static distribution, copies the validated release
WASM as `engine.wasm` at the published origin root, copies
`web-hosted/local-engine.js` as `local-engine.js`, and inserts its ordinary
script before the existing game module. Preserve the existing original save
key `1w-rust-alpha-save-v1`. Do not add developer fixtures, fixture-seeding
buttons, or debug endpoints. No backend substitute: the exact Rust authority
is instantiated from the release WASM.

For Alpha 0.19, the adapter checks successful `web_init` before registering
any tick or persistence callbacks. On an actual revision advance, store the
original raw browser save in a separate verified, non-overwriting
`.pre-village-v1` rollback key (suffix if needed) before tick/persistence.
Invalid saves or denied backup leave the original untouched and present
a persistent error. Native equivalent backs up the original save file.
Managed-browser review in an isolated developer origin used the exact
production adapter and final WASM; see `qa/world019-release-evidence.json`.

Alpha 0.20 keeps the same save key and migration guard. Successful
`set_appearance` is saved before the successful response; a failed localStorage write reverses only the cosmetic CAS in the same synchronous authoritative game and denies the command, without resetting state. A newly observed real `dodge` or
`blink` effect in a successful command state or periodic state polling is
also saved once per event; this captures the delayed single tap resolved by
the Rust tick. Pending contacts remain transient. Normal pagehide and
periodic save remain in place.

The focused actual release WASM + production bridge test
`tests/hosted_appearance_mobility_persistence.mjs` injects only a storage write failure and verifies actual rollback, successful save, and exactly-once completion persistence. It does not claim physical-device verification.

Alpha 0.21 keeps all previous transaction/persistence logic and original key; sole adapter change cache bust `engine.wasm?v=0.21.0`. Native and hosted fixture diagnostics remain QA-only, never publish.

Alpha 0.21.1 is UI-only. Original save key and authoritative 0.21 engine bytes unchanged; adapter cache token engine.wasm?v=0.21.1.

Alpha 0.21.2 is keyboard-input-only. Exactly the same authoritative 0.21/0.21.1 WASM and original save key, with only the adapter engine fetch cache token changed to 0.21.2. The direct already-supported dodge event and existing generic successful-action save both write the same durable state; subsequent state polls and denied actions do not add writes. Delayed single/blink event persistence unchanged.

Alpha 0.21.3 is display-only. Original production save key and authoritative 0.21 engine bytes unchanged; sole adapter edit is cache token 0.21.3. New boolean own-name and opt-in coordinate preferences stay in existing local UI settings key, separate from gameplay save.

Alpha 0.22 adds player-only 8-way facing and actual diagonal art. New authoritative WASM required and original production save key/schema remains. Hosted fetch cache version 0.22.0. No test fixture, observer, debug page or QA key in deployment.

Alpha 0.22.1 is an avatar-window UI-only revision; original 0.22 engine and production save key retained, fetch cache token advanced. New single tab rail, fixed corner close, body-scroll and accessible nested routes.

Alpha 0.22.2 is a presentation-only content revision for all five avatar tabs. The exact previous engine, save key, assets and map are retained; the cache token advances. See docs/AVATAR_CONTENT_0222.md.

Alpha 0.22.3 refines the approved five-tab reference with new original decorative UI art and live controls. The exact prior engine, save key, and world remain unchanged; cache tokens advance.

Alpha 0.22.4 adds an inventory-only character/equipment disclosure. Original engine, save key, generated art, local Vietnamese fonts, map and gameplay remain unchanged; hosted cache token advances.

Alpha 0.23.1 introduces explicit profession study and cumulative rank progression. The authoritative engine preserves all prior inventory slot/mass checks, and positive previously earned profession XP migrates into learned professions; learned zero XP persists thereafter. The existing save key remains unchanged. An independent `.pre-profession-v1` backup preserves exact raw pre-migration data (non-overwriting collision suffix), alongside village and inventory backups. Successful `learn_profession` uses the existing action-save path. New fetch cache token 0.23.1. See docs/PROFESSIONS_023_SPEC.md for the real command and migration contract.

Alpha 0.23.2 is a UI-only inventory layout revision; reuse the exact 0.23.1 engine WASM and local-engine bridge, retaining the same save key and all migration behavior. The hosted game module/title/style cache token may be updated to 0.23.2; no engine rebuild required. See docs/INVENTORY_LAYOUT_0232.md.

Alpha 0.24 introduces real skill mentorship, skill learning revision 1 and exact legacy skill backup with the same save key. Build a new Rust WASM, use the 0.24 cache tokens, and preserve the existing village/inventory/profession rollback copies. Skills panel only shows actual accessible skills; mount UI belongs to inventory.

Alpha 0.24.1 changes only gear presentation. Use the exact signed Alpha 0.24 engine WASM and local-engine bridge (including skill migration backup); do not copy an older preview bridge or QA fixture directories. The hosted game/style/title may use the 0.24.1 cache token.

Alpha 0.24.2 changes only desktop/touch layout and UI preference. Reuse exact signed Alpha 0.24.1 engine/bridge (all save migrations unchanged), replacing only game.js/style.css/index.html with cache tag 0.24.2. See docs/DESKTOP_LAYOUT_0242.md.

Alpha 0.24.3 moves the actual character/equipment interface into a single global side drawer shared across avatar tabs. Reuse the exact signed Alpha 0.24.2 engine/bridge and 508-file base, replacing only game.js/style.css/index.html with client cache tag 0.24.3. See docs/SHARED_GEAR_0243.md.

Alpha 0.25 maps exact-instance `equip_gear`, `unequip_gear` and `buy_gear`
through the same native/WASM Rust authority. Use the matching bridge and WASM
together, with the same save key. The generated equipment icons and four-direction
rabbit sprite are static raster assets under `assets/`; the companion's position
and state are supplied by the engine, not invented by the UI.

Alpha 0.25.1 adds four real wrist/bracelet positions; use its exact WASM and
bridge cache version together. The same save key and engine migration preserve
0.25 owners. No extra HUD mode selector; Settings may explicitly override
automatic detection. Fullscreen remains a browser-backed touch affordance.

Alpha 0.25.2 uses revision-2 physical coin capacity and the optional sprint
flag in input commands. Pair the bridge with the exact new WASM while
preserving owner save keys and migration backup. No additional currency ledger
is maintained by the client.

Alpha 0.26.1 is a focused HUD typography/input and mounted-loot projection
correctness patch on the signed 0.26 geography. Pair the new release WASM
with cache token 0.26.1 and the matching client, retain all production save
and migration keys. Preserve the exact 0.26 atlas/chunks/weather-plan data
and never publish test-only wrappers or fixtures.
