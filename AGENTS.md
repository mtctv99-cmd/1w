# 1W project instructions

Read `docs/UI_STYLE_GUIDE.md`, `docs/GAME_DESIGN.md`, and the current implementation status before changing the game.

All UI artwork (frames, icons, controls, decorative surfaces) must come from the approved/generated Thủy Mặc v2.0 asset kit or an image-generation pass referencing it. CSS/HTML/Canvas only layout, render, clip or update functional state. Never replace approved pixel UI art with procedural drawing, modern dashboard visuals or unrelated artwork. Keep assets and source atlases versioned. Verify actual gameplay and desktop/mobile UI before delivering. Keep the HUD compact and balanced on desktop and mobile. Touch devices use the generated round Thủy Mặc joystick, never a D-pad; releasing or cancelling touch stops movement. Desktop hides the joystick entirely and preserves WASD. Preserve the Rust domain rule that monster kills improve skills, not cultivation.

## Swarm and release quality
Split independent changes by file ownership: Rust domain, data/content, web client, generated pixel art, and independent QA. Establish a shared interface contract first; integrate only after implementations agree. Do not have two agents edit the same files concurrently. Integrator owns build, cross-module review and release.

Do not use mocked APIs, fabricated state, placeholder gameplay, or mocked test results as acceptance evidence. Test actual commands against the native Rust/Axum server with a separate temporary save; build the same Rust domain to WASM and exercise actual exported commands; use the real browser build to validate player controls and visuals. Test old save migration and save/reload. A local test world, unit test or simulated mobile viewport is not a production multiplayer or physical-device test; report such limits accurately. Never overwrite the player's existing save. Do not publish a build until the affected real game path passes.

## Latest UI decision (owner feedback)
No full-width title header, no footer and no persistent controls-help line inside the playfield. Keep map/save controls compact next to the minimap; preserve WASD desktop and joystick mobile. Owner selected Thủy Mặc (C): graphite ink gray, thin neutral borders, subdued ivory and antique bronze accents; avoid thick ornate gold borders and disconnected cards. Follow approved concept in art/reference and UI_STYLE_GUIDE v2.0. New art must be generated/image-based.

- Owner approved full demo reference in art/reference/approved-demo-20261230.png. Prefer map full-bleed and docked inventory; character HUD desktop max 280px by default. Map overlay in-game, journal toggle below minimap, help and voluntary NPC errands only; no storyline. Only sword basic swing VFX revised; do not add other skill effects without agreement.
