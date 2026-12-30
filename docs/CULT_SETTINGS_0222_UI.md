# 0.22.2 – Tu luyện và Cài đặt nội dung gọn, Thủy Mặc

Scope: the two existing character-tab bodies only. The shared tab rail, window position/dimensions, controls, minimap, world canvas and art assets are unchanged. Nothing here adds a class, fake cultivation stage, character reset, ascension shortcut or ability not supported by the engine.

## Tu luyện

- Current realm is the primary heading; actual aptitude, roots and current fixed Thanh Khê Dẫn Khí Quyết below.
- The secondary meditation badge is bound to the current engine state. Progress uses actual cultivation and breakthrough threshold, with the same authored meter frame and numeric accessible progressbar.
- Begin/stop meditation and breakthrough are adjacent, easy to find, and keep the original IDs and command handlers. The disabled reason is explicitly shown: insufficient cultivation, unreleased realm, or existing actual ground-action blocker. No fake readiness or new costs.
- Potential has a right-aligned count drawn from actual unspent points, total earned and real grant-per-breakthrough. Five compact rows each show the actual allocation, cap fraction, and existing CAS +1 button. No pointer event or server logic changed. Health/qi/stamina/physical/mastery derived values rendered as simple two-column readouts instead of an opaque wall of text.
- Cultivation tips remain visible below real controls. No mob kills are claimed to grant cultivation.

## Cài đặt

- Sequential sections Nhân vật (appearance/journey), Hiển thị (coordinates, own label, NPC/place labels, fullscreen), Điều khiển máy tính (quickcast/autotarget) and Lưu tiến độ.
- All five real toggles preserve data-ui-setting, aria-labelledby, aria-pressed, persistent setting key and original values. Active and inactive buttons use muted ink/moss styling and readable Bật/Tắt; their dot only indicates the actual boolean. Fullscreen still reflects browser support, with its original status.
- Descriptions are shorter and navigation/save controls retain the original IDs. Nested views still route through the shared header; none is a new skill or item.
- Scoped CSS, thin separators, consistent 8px gaps, body scroll only, no stacked texture frames. Actual mobile hit areas at least 44px for scoped controls; no canvas/window resizing when switching tabs.

## Regression gate

Staged client checked by TypeScript compiler. The separate real-game browser suite tests/verify-cultsettings0222-browser.mjs exercises five viewports: exact geometry, actual realm/progress/attribute values, real meditation → breakthrough → +1 allocation (one fresh context), settings groups and toggles, preference persistence, nested returns and actual save/reload. It should run on the final combined release, not against mocked state or an edited save. Existing independent progression and responsive/old-pref tests remain applicable.
