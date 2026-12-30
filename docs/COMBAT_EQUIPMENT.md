# Combat and equipment engine — Alpha 0.3 foundation

No player class locks a weapon, profession, or learnable skill. Weapon ownership comes from actual crafting at the forge. Skills and professions progress from successful actions, not from selecting a class. Monster damage and kills never increase cultivation.

## Persisted player fields

| Field | Meaning |
|---|---|
| `equipped_weapon` | Equipped stable ID: sword, blade, fan, seal. |
| `weapons` | Map of owned IDs to item rank (1–3). Starter owns sword at rank 1; forge uses 2 ore to create another weapon at rank 1 or increment rank. Crafting does not auto-equip. |
| `weapon_xp` | Separate accumulated combat proficiency per weapon. |
| `learned_skills` | Q/E learned initially; R/X can be learned using 2 spirit stones each, no realm, profession or weapon gate. Basic attack is innate. |
| `skill_mastery` | Skill-keyed practice counters (strike, q, e, r, x). Hits add practice; E grants practice once per successful guard activation when an actual enemy attacks. Casting without a meaningful hit does not grant XP. |
| `profession_xp` | Independent practice: herbalism and mining +1 per harvest; alchemy and smithing +3 per successful craft; commerce +1 per valid trade. |

Existing Alpha saves migrate `sword_rank` and `sword_xp` to the owned sword and independent weapon proficiency map. The older fields remain as mirrors for compatibility, and other player fields remain unchanged. New fields are defaulted. World ID, zone state, resource and attack cooldown timers continue to persist. Invalid equipped IDs fall back to the starter sword.

## Authoritative commands

- `{"type":"equip_weapon","weapon":"blade"}`: rejects unknown/unowned weapon IDs; no inventory changes; no skill cooldown reset.
- `{"type":"learn_skill","skill":"r"}`: rejects unsupported or previously learned skills, or insufficient spirit stones. Deducts 2 stones exactly once.
- `{"type":"craft","recipe":"blade"}`: requires valid forge proximity, 2 ore, and weapon rank below 3. Same for fan/seal/sword.
- Existing `strike`, `skill`, `interact`, `trade`, `meditate`, `breakthrough`, `dodge`, `save` remain valid; new skill slot IDs r and x use matching command schema.

## Weapon combat balance

Costs are Qi; range is world pixels; cone is a minimum normalized aim dot product (smaller = wider). Strike recovery 0.34 s; Q recovery 1.4 s for every weapon, preventing equip-switch cooldown exploits. Q and strike damage scales with current weapon rank and that weapon's mastery.

| Weapon | Strike cost / range / dmg / cone | Q cost / range / dmg / cone | Effect event |
|---|---|---|---|
| Thanh Phong Kiếm | 4 / 48 / 15 / 0.40 | 13 / 128 / 29 / 0.80 | strike / slash |
| Trảm Phong Đao | 4 / 42 / 18 / 0.18 | 13 / 102 / 34 / 0.25 | blade_slash |
| Linh Vũ Phiến | 5 / 82 / 11 / 0.88 | 13 / 150 / 24 / 0.55 | fan_wave |
| Huyền Linh Ấn | 6 / 96 / 13 / 0.96 | 14 / 166 / 27 / 0.96 | seal_strike |

## Universal skills

| Slot | Name | Effect / cooldown key | Qi | Recovery | Effect |
|---|---|---|---:|---:|---|
| E | Hộ thể | guard | 9 | 5s | Reduces incoming attack damage during 2.6s. |
| R | Linh Chấn | burst | 22 | 6s | Radius 88 around caster, 20 base damage; no aim direction required. |
| X | Phong Nhận | wind | 18 | 3.8s | Cone 0.90, range 155, 22 base damage. |

R/X scale with their own skill mastery and realm, not the equipped weapon. No weapon need be chosen to learn them. Effects are visual events from validated Rust actions (no client damage authority). Burst uses `tx=x+radius`, `ty=y`; other attacks use their server-validated directional endpoint. E, R and X are independent of weapon type.

## Boundaries

This foundation models one owned item per supported weapon type with a rank; future crafting will expand to individual item IDs, materials/provenance, modifiers, and user-designed modular skills and training recipes. It does not claim those systems yet. The private hosted game still uses the shared Rust WASM rules locally; authoritative multiplayer, player-driven economic transactions and remote persistence are distinct future work.

## Candidate Alpha 0.7.x: ordinary unarmed and dash
Owner requested punch/kick with no class locks. See `BASIC_COMBAT.md` for authority, cost, collision, persistence and test evidence. Unarmed is a valid equipment state, not an item; punch and kick use stamina and independent mastery on actual hits. Q remains equipped-weapon technique, E/R/X universal. Existing weapon numbers unchanged. Space dash validates actual geometry and consumes stamina; transient evade protects against ordinary incoming hits for 0.18s, not the whole cooldown. No kills increase cultivation.

## Alpha 0.8.0 merged contract (browser QA pending)

Normal attack uses the equipped weapon, or innate punch while unarmed. Kick is universally available with/without equipped weapon; stamina-based, own skill:kick mastery, zero weapon proficiency gain, independent cooldown with body-pose overlap guard. Q remains weapon-specific and unavailable when unarmed; E/R/X remain universal. Individual equipment instances now own rank/identity; old weapon map and sword rank/XP are compatibility projections. See [COMBAT_LOOT](COMBAT_LOOT.md), [STORAGE_DEATH](STORAGE_DEATH.md), and [PLAYER_PROGRESSION](PLAYER_PROGRESSION.md). Unequipping a nonstarter item validates storage capacity; no starter duplication or free XP. Combat does not award cultivation.
