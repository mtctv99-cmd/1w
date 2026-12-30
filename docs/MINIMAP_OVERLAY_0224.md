# Alpha 0.22.4 — minimap toàn khung
- A single map card uses its full 3:2 display; 192×128 game backing store, real projection and map open events remain unchanged. Desktop 156×104; touch card width follows existing viewport rules (100×66.67 or 108×72).
- Existing generated Thủy Mặc rim is overlaid without consuming canvas area. Zone name is an internal top label; clock and compass are bottom corners. The labels never capture pointer input; tapping the title still opens the world map.
- Real coordinates moved inside above the bottom indicators; hidden by default, same saved toggle. They do not change card height or avatar-panel placement. Full name remains in canvas accessible name and title; full coordinate string remains in DOM and tooltip.
- Existing ResizeObserver still aligns the desktop avatar panel to the map card's exact bottom edge. Fullscreen remains the separate existing 44px target.
- QA: `node tests/verify-minimap-fill.mjs REAL_GAME_URL [screenshots-dir]` verifies actual card/canvas 1:1 fill, true 3:2 projection, labels in bounds/non-overlap, pointer/keyboard opening, toggle independence, persistence after reload, desktop panel alignment, min 44px touch target and no overlap with action wheel.

Final responsive QA refinement: optional coordinate row is moved two additional pixels above the compass/clock row, preserving the exact map card/canvas height and alignment.

Independent final actual managed QA confirms exact full canvas/card fill at desktop 156×104, portrait 100×66.656, landscape 108×72; optional coordinates and clock no overlap (measured minimum +0.656px landscape, +1.813px portrait, +2.656px PC), no card/panel/canvas resizing when toggling and actual title tap opens the world map. Actual 64,432 minimap projection tests remain green.
