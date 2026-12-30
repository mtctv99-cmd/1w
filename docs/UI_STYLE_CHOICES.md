# 1W — UI style direction, owner selected C (Thủy Mặc)

Owner feedback (30/12/2026): no wide title/header bar, no footer, no permanent control legend over the game. Reject ornate gold borders on character HUD, minimap, skill bar, menu and inventory. UI must feel like one coherent system, not disconnected cards. Use ImageGen for visual artwork; code handles layout, logic, and real state only. Mobile joystick, desktop WASD, map/save remain accessible.

Six generated visual concepts are comparison references, NOT gameplay screenshots, NOT tests. A (Mộc Mạc) warm brown classic; B (Thanh Ngọc) muted jade; C (Thủy Mặc) ink gray; D (Vô Vi) graphite with thin neutral edges; E minimal warm brown; F minimal dark jade. Actual item counts and UI text in concept are illustrative only. Do not create fake inventory content to match concepts. Only implement functional actions; no discard, quickbar or capacity controls unless actual validated rules exist.

Implementation after owner chose C on 30/12/2026:
1. Generate a coherent UI asset kit based on chosen visual reference: scalable panel/edge, slot/active slot, buttons/default+pressed, tab selected/unselected, plain meter background, minimap frame, optional subdued icon replacements; keep only necessary chrome. Avoid using screenshot as runtime panel art.
2. Create style guide version 2.0, record palette, asset dimensions, crop/anchor, nine-slice strategy, typography, spacing and accessible contrast.
3. Integrate into Alpha 0.3 actual inventory and hotbar, keep real Rust state and ownership checks. Keep grid+detail panel on desktop and natural touch flow with quantity and action on mobile. Recheck 360/390/430 width and landscape. Never restore removed header/footer/control text.
4. Test real native/Axum and Rust WASM browser entry points, migrate old saves, prevent overlapping controls, verify no fake actions and release only passing changes.
