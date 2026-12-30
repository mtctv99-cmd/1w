# Bảng Kỹ năng và Nghề nghiệp · Alpha 0.22.2
This is a content redesign within the existing shared avatar window. Its outer geometry, compact title strip, tab focus, HUD, combat, abilities, NPCs and engine are not modified.

## Kỹ năng
- The upper row shows actual equipped weapon, weapon XP, currency and matching authored menu icon.
- Six combat rows show real action label, bound key, unlock state, rank, mastery XP, original base damage and actual mastery bonus, plus engine cost/range/recovery. No fake XP bar or fabricated skill levels; an unarmed player's Q says it needs a weapon.
- R and X retain actual server learning commands and pricing (including currency shortage and ground-action gates). Status is near those rows. Learned skills cannot be purchased again.
- Four mobile loadout slot selectors are grouped in a compact 2×2 grid; their existing choices, duplicate-swap, local preference and effective hotbar code is preserved. Configured but unavailable skills stay explicit.
- Mobility/mount rows show the existing ground/owned/unlocked/acquisition state and actual mount selection/acquisition commands. Other owned learned weapon techniques remain visible when they are not currently equipped.

## Nghề nghiệp
- Actual player inventory counters for Thanh Linh Thảo, Linh Thiết and linh thạch are grouped before actions.
- Craft/trade entries are compact rows: authored item art, product/name, exact cost/current rank, then actual actionable button. Each entry remains governed by existing craftBlock and Rust validation; common station/dismount block is shown once, with item-specific absence/capacity/cap warnings in individual rows.
- Click result uses the same real status region, positioned beside the action taken. No fake recipe, profession, inventory/crafting mutation, or added command.
- Five real profession XP counters shown with matching authored icons; no unsupported rank or production-loop claim.

## Layout and evidence
Namespaced `sc-*` styles apply solely to skill/craft inner containers. Single column scrolling, quiet ink dividers, existing icon PNGs/effect tiles only. Touch action buttons/selects remain ≥44px high and wide. Desktop and mobile outer panel/header/canvas must remain exact. TypeScript build and JS check passed in isolated staging; unchanged engine real `hud_action_wasm_e2e.mjs` gate passed remote rejection, nearby trade, resources/craft/equip, inventory capacity and mount locks. `tests/verify-skillcraft-0222-browser.mjs` targets actual hosted game with fresh isolated browser contexts, learned R and slot assignment, actual merchant purchase, actual gather/craft movement and no mocked/injected state. Browser QA still must be performed against the integrated candidate.
