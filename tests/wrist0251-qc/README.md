# Real Alpha 0.25.1 wrist QC

Run these tests from the game repository root (native binary loads content there).
They use exact published Alpha 0.24.3 and Alpha 0.25 engine WASMs, and generated
test saves earned through actual engine commands. No fixture saves or binaries
are shipped. Set these path variables to actual local paths.

```sh
QC=./tests/equipment0251
OLD0243=/path/to/alpha0243.wasm
OLD025=/path/to/alpha025.wasm
CURRENT=./wasm/target/wasm32-unknown-unknown/release/tu_tien_web_core.wasm
BIN=./target/debug/tu-tien-sandbox
OLD025_CONTENT=/path/to/alpha025/content
OUT=./target/wrist-qc
mkdir -p "$OUT/v0" "$OUT/oldgear" "$OUT/v1" "$OUT/current"
node "$QC/equipment025_prior_fixtures.mjs" "$OLD0243" "$OUT/v0"
node "$QC/equipment025_prior_extended.mjs" "$OLD0243" "$OUT/v0"
node "$QC/verify-equipment.mjs" "$OLD025" "$OLD0243" "$OLD025_CONTENT" "$OUT/oldgear" "$OUT/v0"
node "$QC/generate-prior025-fixtures.mjs" "$OLD025" "$OUT/v0" "$OUT/oldgear" "$OUT/v1"
node "$QC/verify-wrist.mjs" "$CURRENT" "$OLD0243" ./content "$OUT/current" "$OUT/v0" "$OLD025" "$OUT/v1"
node "$QC/bench-equipment.mjs" "$CURRENT" "$OUT/benchmark.json"
node "$QC/projection-parity.mjs" "$CURRENT" "$OUT/current/all-equipped.json" "$OUT/current/full-belt-return.json" "$OUT/benchmark.json.full-save.json" "$OUT/v1/flight.json"
python3 "$QC/verify-native-migration.py" "$BIN" "$OUT/v0/ring.json" "$OUT/v1/all-equipped.json"
python3 "$QC/verify-native-wrist.py" "$BIN" "$OUT/v0" "$OUT/current"
node "$QC/verify-hosted-backup.mjs" "$CURRENT" ./web-hosted/local-engine.js "$OUT/v0/ring.json" "$OUT/v1/all-equipped.json"
```

Exact old artifacts: Alpha 0.24.3 SHA-256
`82f972feaccf570b4aa4ebf76017717aa26f129472f2c05e18ccdb5865fac254`;
Alpha 0.25 SHA-256
`52115bf6ca72aad2c67918f233eeb86403606e6d22b9cd35f615021404119e8d`.
Native tests run on dynamically assigned localhost ports and isolated temporary
saves, never the installed game's player save. Negative schema tests deliberately
edit only invalid inputs; positive gameplay saves are produced by actual engines.
The hosted backup test uses actual shipped bridge and real WASM; storage and fetch
test harness simulates failure and reads genuine historical raw bytes.

Optional regression overrides (install reviewed versions into repository
`tests/` to preserve relative imports; do not add runtime source):
- `mob_visual_wasm_e2e.mjs` compares 0.25.1 against actual 0.25 with
  `--equipment-expanded`, normalizing only the verified four wrist slots,
  two catalog/offer entries and schema revision.
- `player_appearance_wasm_e2e.mjs` expects revision 2 migration.
- `hosted_appearance_mobility_persistence.mjs` expects release URL 0.25.1.
- Legacy skill harness needs env `SKILL_LEGACY_WASM` pointing to actual
  published Alpha 0.23.2; appearance compare uses actual Alpha 0.19 old WASM
  and the real `@napi-rs/canvas` dependency.
