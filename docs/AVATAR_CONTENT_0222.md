# Alpha 0.22.2 — complete avatar content layout

Design-only follow-up to [Alpha 0.22.1](AVATAR_TABS_0221.md). The exact 0.22.1 shared fixed right window, five compact tabs, corner close and independent body scroll remain; no resize of playfield or minimap, no new fake actions, no extra nested heavy frames. Mobile preserves previous full-safe-area panel and 44px interactive targets. Flat matte Thủy Mặc, restrained ink grey, section separators and existing authored game icons; no new procedural illustrations.

- [Hành trang](INVENTORY_0222.md): wallet/storage capacity and recovery, actual equipment, owned item grid with quantity or rank, search/category, optional selected item details. Existing equip/use/drop/trữ vật authority and cancel preserved.
- [Kỹ năng and Nghề nghiệp](SKILL_PROFESSION_PANEL_0222.md): current weapon, actual available techniques and mastery, purchase requirements, real four quick-cast slots, mount controls; crafting ingredients and precise live location/ownership/rank/material gates; actual profession XP.
- [Tu luyện and Cài đặt](CULT_SETTINGS_0222_UI.md): actual realm/root/aptitude, cultivation state and progress, meditate/breakthrough, real allocatable potential and derived stats; grouped appearance/journey, display and keyboard toggles, fullscreen and manual save. No cultivation for combat kills, no extra fictional stats.

Engine, world, artwork, save schema, original production localStorage key, character customization, eight-direction motion/combat and skill mechanics all unchanged. Only presentation and existing action status/readability changed; hosted cache tokens advance to 0.22.2. Existing real authoritative commands/gates and persistence remain.

Tests: integrated TypeScript build passed. Independent managed browser QA on exact candidate checks full contents and current real actions, desktop/mobile geometry and actual save transitions. Physical handset hardware is not certified by desktop browser emulation.

## Final QA

Integrated exact runtime engine SHA256 `293b60b0326d5ba2913c78fb64c86fec7415cc39d2823a24637485c120ab5c56`, game module `7e71af6f47090a4d06185536607ced65780155fea56bbd94b5fbda4559987c67`, stylesheet `feaa07e2ee7cab01a9a4c628af56f32c835c81d26259f5666ef7fee221804692`. TypeScript build and 15/15 actual WASM/bridge/UI helper regression commands passed, including progression/potential, storage/death, actual HUD trade/craft, all four appearance and blink, real hosted persistence, directional strike, cooldown, minimap and joystick.

Independent managed browser passed 25 exact five-tab responsive checks on desktop and mobile, no P0/P1, unchanged canvas/panel/minimap/player geometry across tabs, no horizontal overflow, actual touch controls at least 44px. Real breakthrough and potential allocation; learn X, assign and reload; blade equip and inventory filtering/use; ring purchase/drop/cancel/pickup; buy/sell and alchemy; sword upgrades to cap; horse and flight purchase/craft/select/riding and mounted restrictions; settings/appearance/save/reload; diagonal WASD, Space, strike animation and map open/close. Root separately reviewed all five tabs and real original-key production actions (learn R reduced stones 12→10 and unlocked-count 4→5; coordinate toggle retained live panel alignment). Physical handset hardware remains unverified.

Evidence: [qa/panels0222-release-evidence.json](../qa/panels0222-release-evidence.json), SHA256 `134b2967c0e8a38acc182144075801d7511bb665c7fd6e583de321feeb61155e`. Exact runtime and source hashes verified. Fullscreen was not invoked in the managed iframe; the original underlying fullscreen functionality is unchanged. QA-only wrapper and genuine generated fixture saves are not deployed.
