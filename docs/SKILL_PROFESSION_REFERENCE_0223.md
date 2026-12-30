# Alpha 0.22.3 · Kỹ năng và Nghề nghiệp — mẫu giao diện đã chọn

The selected visual reference's third and fourth panels are implemented inside the existing shared avatar shell, without altering the outer frame, engine, directional animation, saved game, or HUD. Matte charcoal, warm ivory, subdued brass, muted green active rows/actions, restrained divider; only genuine authored pixel icon and decorative station art assets.

## Kỹ năng
- A single accessible nested tablist Chiêu thức / Bố trí / Ngự. ArrowLeft/Right, Home and End switch nested tabs without firing gameplay controls. Previous outer tab focus, geometry and scrolling remain intact.
- Chiêu thức shows seven icon-first list entries: the six current combat slots and Thân pháp. One selected row and one stat card only, with truthful unlocked/locked text, hotkey label and accessible full Vietnamese mouse key descriptions.
- The selected stat card uses actual TechniqueView rank, original base damage, mastery damage bonus, cost/resource, cooldown, range, and mastery XP. Its meter is the actual Rust `technique_rank(xp)=1+(xp/20).min(30)` in-rank progress (20 XP, capped at rank 31), not fabricated artwork progress. Locked/unarmed entries explicitly label requirements. Dodge uses DodgeChargeView for actual distance, ordinary cost/cooldown, hold and double gesture; no invented rank or mastery.
- Learning R/X keeps actual command, currency and authoritative gate; successful learning updates the same selected row and returns focus to it. Pressing a locked combat hotkey opens its own stat card/learn action rather than the wrong default row. Empty mobile arc opens Bố trí.
- Bố trí retains all four real loadout controls, effective/unavailable options and persistence; the active weapon/mastery/stone summary remains available there. Ngự retains actual mount information, purchase/forge/select actions, requirements, and V control without fabricated options. Other owned learned weapon techniques remain in the techniques view.

## Nghề nghiệp
- Five selectable current XP profession rows with icons and a restrained outline, matching the reference. Default selection: Luyện đan. Station interaction opens the chosen actual nearby station's associated detail.
- One selected profession detail at a time. Herb/mining details display the current inventory quantity, real nearby actionable resource or cooldown information and game interaction guidance. No craft button is invented for gathering.
- Bách Thảo Đường detail contains recipe Hồi Xuân Đan, real herb count vs requirement, gated Luyện đan action and station readiness. The smithing detail contains exact material count/cost/current weapon rank and real forge actions. Commerce shows actual wallet, purchase/sale action rows and readiness.
- Decorative station artwork uses the approved `assets/ui/panel-profession-{herbalism,mining,alchemy,smithing,commerce}.png` paths. When unavailable, fallback is the existing authored resource or station image, not an invented label or content. Art is decorative and not authoritative.
- All game commands remain unchanged. In-panel result is adjacent to the real action taken, and buttons use existing craftBlock/groundActionBlock/learning authority. The selected pane cannot accidentally trigger a hidden recipe.

## Validation
TypeScript/JS syntax and exact unchanged WASM action regression passed in isolated stage. Existing browser regression `tests/verify-skillcraft-0222-browser.mjs` was adapted to explicit nested skill and profession selections, verifying seven rows / single visible detail, live engine skill stats and XP meter, dodge no fake XP, actual R learning/charge and slot selection, keyboard nested navigation, selected mount options, gather info without actions, actual material and profession values, real merchant and gathering/forge interactions, tab/canvas geometry and touch targets. Actual browser QA runs against the final combined candidate, not mocks.
