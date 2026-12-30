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
