# Alpha 0.25.2 combined physical currency and sprint regression

All positive gameplay scenarios use actual compiled game WASM or native HTTP
commands and genuine historical fixture saves created in isolated tests.
No fixture saves, user information, binaries, or runtime source modifications
are shipped. Run from the game repository root. Set paths to actual authorized
historical release artifacts and their content directories.

Historical release WASM SHA-256:
- 0.24.3: 82f972feaccf570b4aa4ebf76017717aa26f129472f2c05e18ccdb5865fac254
- 0.25: 52115bf6ca72aad2c67918f233eeb86403606e6d22b9cd35f615021404119e8d
- 0.25.1: 98a841e8940c547b7e49f3bc5fc55dd9dde0e215fd27f82d1b9c195b9dbe2a62
- 0.22.4: use actual published release for old legacy ore overflow.

Example shell sequence (indentation below represents commands):

    QC=./tests/currency-sprint0252
    OLD0243=/path/to/alpha0243.wasm
    OLD025=/path/to/alpha025.wasm
    OLD0251=/path/to/alpha0251.wasm
    OLD0224=/path/to/alpha0224.wasm
    C025=/path/to/alpha025/content
    C0251=/path/to/alpha0251/content
    CURRENT=./wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm
    BIN=./target/debug/tu-tien-sandbox
    OUT=./target/combined0252-qc
    mkdir -p "$OUT/v0" "$OUT/oldgear" "$OUT/v1" "$OUT/wrist" "$OUT/physicalprior" "$OUT/current"
    node "$QC/equipment025_prior_fixtures.mjs" "$OLD0243" "$OUT/v0"
    node "$QC/equipment025_prior_extended.mjs" "$OLD0243" "$OUT/v0"
    node "$QC/verify-equipment.mjs" "$OLD025" "$OLD0243" "$C025" "$OUT/oldgear" "$OUT/v0"
    node "$QC/generate-prior025-fixtures.mjs" "$OLD025" "$OUT/v0" "$OUT/oldgear" "$OUT/v1"
    node "$QC/verify-wrist.mjs" "$OLD0251" "$OLD0243" "$C0251" "$OUT/wrist" "$OUT/v0" "$OLD025" "$OUT/v1"
    node "$QC/bench-equipment.mjs" "$OLD0251" "$OUT/old-bench.json"
    node "$QC/generate-prior-currency-fixtures.mjs" "$OLD0251" "$OUT/wrist/full-belt-return.json" "$OUT/old-bench.json.full-save.json" "$OUT/wrist/all-equipped.json" "$OUT/physicalprior"

Genuine pre-capacity old save: retrieve the original storage_death_wasm_e2e.mjs
from Alpha 0.25.1, with its genuine legacy_skill_fixture.mjs beside it.
Run from the repository root against OLD0251 and OLD0224 with the new old save
output path as the third argument. Needs SKILL_LEGACY_WASM pointing to exact
published 0.23.2. Then set OLD0 to the actual old-overfull save file.

    node tests/storage_death_wasm_e2e.mjs "$OLD0251" "$OLD0224" "$OUT/old-overfull.json"
    OLD0="$OUT/old-overfull.json"
    node "$QC/verify-sprint.mjs" "$CURRENT" "$OUT/v1/horse.json" "$OUT/wrist/death-equipment.json"
    node "$QC/verify-currency.mjs" "$CURRENT" ./content "$OUT/physicalprior" "$OLD0" "$OUT/current"
    node "$QC/verify-currency-quest.mjs" "$CURRENT"
    node "$QC/verify-equipment-combined.mjs" "$CURRENT" "$OLD0243" ./content "$OUT/current" "$OUT/v0" "$OLD025" "$OUT/v1"
    node "$QC/bench-equipment.mjs" "$CURRENT" "$OUT/benchmark.json"
    node "$QC/projection-parity.mjs" "$CURRENT" "$OUT/current/all-equipped.json" "$OUT/current/full-belt-return.json" "$OUT/current/full10.json" "$OUT/benchmark.json.full-save.json" "$OUT/current/migrated-full80.json" "$OUT/v1/flight.json"
    python3 "$QC/verify-native-migration.py" "$BIN" "$OLD0" "$OUT/physicalprior/all22.json"
    python3 "$QC/verify-native-transactions.py" "$BIN" "$OUT/v0/trader.json" "$OUT/v1/fresh.json"
    node "$QC/verify-hosted-backup.mjs" "$CURRENT" ./web-hosted/local-engine.js "$OLD0" "$OUT/physicalprior/all22.json"

The native tests use dynamically assigned localhost ports and isolated
temporary save files; the installed game's live character is never touched.
The hosted harness loads actual JS and WASM, simulating only platform Storage
and fetch behavior to exercise deliberately injected quota/exhaustion faults.

The regression-overrides folder contains exact tested harness adaptations
for intentional physical-currency accounting, sprint-only state, revision2
migration, and release URL. Place reviewed copies in tests/ to preserve
actual relative imports. For the mob parity test:

    node tests/mob_visual_wasm_e2e.mjs "$CURRENT" "$OLD0251" --equipment-expanded

This verifies and normalizes only intentionally different currency weight,
stack, revision and inactive sprint DTO fields, retaining prior exact combat,
movement, world and save state. Other harnesses update expectations for paid
final-candidate mass, including a horse payment that frees 20 grams, and old
appearance crafting now requiring explicitly dropping the carried coins.
For actual pose coverage install the test dependency @napi-rs/canvas and use
actual prior Alpha 0.19 WASM and generated game assets. No physical-device
or UI claim is made. The inherited unrelated modern-coordinate save fallback
is recorded separately and excluded from passing regressions.
