# Alpha 0.22.3 — approved avatar reference

The selected five-column user reference (SHA256 `474681f66ea5ad5e0db4f793e124b6abe097e47d746d936a408289005d203b6a`) guides these five actual tab contents, not a raster screenshot UI. The original user-supplied image is not included in this repository. New decorative image assets are original generated pixel art with separate reproducible provenance. The live controls and text are rendered from authoritative game state.

The visual rules are dark ink, warm ivory serif section titles, subdued brass fine dividers and forest-green selected/action surfaces. Original authored game icons continue to identify real objects, techniques, navigation and selected appearance. Same compact five-tab strip and corner close, fixed right panel aligned beneath the actual minimap, independent body scrolling and existing touch layout are maintained.

- **Tu luyện** — decorative mountain/meditation hero with live realm and aptitude text, actual roots/current technique and cultivation progress. Real meditate/breakthrough commands, actual cap-segment potential tracks, derived values and reasons; no sample stats or new realms.
- **Hành trang** — true storage usage measured in units, expandable management and cancellation, wallet, equipped rows, search/category, four-column owned item icons and explicit inspection. Empty decorative cells are labeled inert display, never treated as capacity or actual items. Detail actions remain owned and authoritative.
- **Kỹ năng** — internal Chiêu thức, Bố trí and Ngự navigation. Seven actual selectable rows and one selected detail; real engine cost/resource/cooldown/mastery and learning gates, existing configurable four slots and owned/acquisition mount controls.
- **Nghề nghiệp** — five actual profession XP rows and one selected detail. Decorative scene art is illustrative only; real materials, recipes, rank, station proximity, price and actions derive from existing state and rules.
- **Cài đặt** — compact icon route rows, actual five persistent Bật/Tắt toggles, fullscreen status, explicit real manual save. Nested journey and appearance functionality unchanged.

No engine, geography, combat, world art, save schema/key, appearance identities or prior progression change. Existing 8-way movement/animation, Space immediate dodge and touch gesture semantics remain. No fake item, skill, profession, recipe, capacity or stat. Native source and hosted adapter only advance presentation and cache version to 0.22.3.

QA checks selected-detail navigation, actual game commands and save persistence, reference-style visual hierarchy, touch targets, content scrolling and exact fixed panel/canvas geometry on desktop and mobile. Physical device hardware remains a separate verification.

## Original art and Vietnamese typography

The [original generated UI illustration provenance](PANEL_REFERENCE_ART_0223.md) provides six exact 360×180 decorative native crops from a 1448×1086 original ImageGen scene sheet, with deterministic extraction and original SHA. The hero and five stations are illustrative, not actual world scenery or claims about present resources, selected appearance, or player state. The image reference itself is not embedded.

[Self-hosted Vietnamese fonts](VIETNAMESE_FONT_0223.md) provide original OFL-licensed Noto-derived sans, serif and monospace regular/bold families renamed for the modified subsets. Each actual WOFF2 verifies 154 Vietnamese NFC/NFD codepoints and mark/mkmk shaping, with license and exact source/runtime hashes. Main Canvas and both map renders use the same local typefaces; the atlas builder regenerates both map HTML outputs byte-identically with local geography and tiles unchanged. The initial actual provisional managed QA verified loaded fonts, longest minimap title fit, real state/actions and stable shared panel geometry. Nested appearance select touch target is now 44px; final browser recheck covers the exact updated stylesheet and generated illustrations.

Actual integrated TypeScript build, 15/15 real WASM/bridge/UI-helper regression commands after font changes, 7/7 actual atlas source/geometry/render checks, original artwork source/crop regeneration plus static gate all passed. Independent final managed browser approval is required before publishing.

## Final exact QA

Independent managed Chromium passed all 25 final desktop/mobile five-tab layouts, no P0/P1, no horizontal overflow, no shared panel/canvas movement or minimap drift. Actual all six original-generated illustrations loaded and visually verified, deterministic source crops exact. All six real Vietnamese font faces loaded from local assets; composed/decomposed Vietnamese metrics match, longest minimap title fits on one line, Canvas labels use the intended local font and nested appearance selects now meet 44px touch targets. The final build exercised real progression/potential, learning and slot assignment, inventory inspect/equip/filter/search, profession context and actual trade/craft actions, appearance and settings persistence, save/load and gameplay actions; no mock state. Root reviewed the actual production-entry visual reference match independently. User's later optional equipment collapse is a separate 0.22.4 change, not part of this signed release.

Exact final hosted artifact hashes: engine `293b60b0326d5ba2913c78fb64c86fec7415cc39d2823a24637485c120ab5c56`; game module `4cffa90a20222ce71e55647f3fc8b1a677d0a41b390d274102efbe0e7bee631e`; stylesheet `d0c13719df0c7088f7aca4978c77924d4fecbe8bfcca61b6dc513062ed85a4d9`. Physical phone hardware remains unverified; actual managed mobile viewport and touch emulation used.

Evidence: [qa/reference0223-release-evidence.json](../qa/reference0223-release-evidence.json), SHA256 `082bd05cccb654fbb1714597eb32188826ced94501d26e50426e5b8bcc541734`. All signed source and runtime hashes verified against the frozen release, no QA wrappers or fixture saves packaged.
