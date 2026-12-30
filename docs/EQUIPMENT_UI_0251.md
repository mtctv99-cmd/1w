# Alpha 0.25.1 — Nhân vật, tu vi và HUD

User feedback supersedes 0.25 paper-doll order. The shared drawer is still independent of all five avatar tabs; opening it never narrows inventory or changes camera geometry.

1. Compact character identity and cosmetic appearance; four clothing layers first.
2. Centered actual avatar, neck slot above. Each side has the actual hand, wrist wrap, bracelet and foot, in that order. The new wrist and bracelet slots use separate exact-instance equipment identities. No cosmetic override/invented stats.
3. Linh thú, Ngự hành and Vật trữ directly beneath the avatar, preserving real managers.
4. Belt plus three actual belt-dependent attachments.
5. Two compact two-cell ring groups titled Tay trái and Tay phải; four rings remain independent of occupied hands and belt, without any new gate.
6. One visible arrow opens/closes the drawer; accessible label, expanded state and Escape remain. On desktop it moves from the main panel edge into the gear header; narrow touch layout uses the existing reserved header target then the drawer header. Title is Tu vi nhân vật. No separate X or vertical text.

All 22 slots remain authoritative; player-owned exact instances, capacity, migration and storage rules are in [engine rules](EQUIPMENT_LAYOUT_0251.md). Touch targets remain at least 44px; drawer content scrolls independently, with no horizontal overflow.

The cultivation tab uses compact real profile text, not a decorative hero: current realm, aptitude, roots, existing fixed default Thanh Khê Dẫn Khí Quyết, live status and progress. Actual meditation, breakthrough and potential controls remain. Custom technique creation/import has not been implemented and is not advertised.

HUD input mode defaults to Auto from real capability and trusted game input. The old HUD control preference is not inherited; optional explicit override is only in Settings and is separately persisted. The HUD control selector is removed, and fullscreen is a fully functional touch/mobile-only affordance. Actual PC hotbar and mobile joystick/skill arc remain distinct.

Regression: verify exact 22 slots, ordering, ring independence, wrist/bracelet real purchase/transfer, both old and new saves, compact arrow accessibility on all tabs, unchanged geometry, real cultivate progress/breakthrough, PC/mouse vs touch layout, mobile fullscreen with browser capability explanation, and no hidden old HUD dropdown. No fixture mocks or fake art. Generated wrist icon source and provenance accompany the actual runtime assets.
