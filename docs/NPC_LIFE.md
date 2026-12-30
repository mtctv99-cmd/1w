# Thanh Khê village life v1 (isolated gameplay prototype)

Eight town residents, plus the two existing field residents. Stable existing id and quest giver remain unchanged; ages are authored roles rather than a simulated birthday/lifespan system. No story gating, no randomly spawned families. Households are data-driven in `content/households.json` with actual home IDs and member IDs. Infant Châu Nam is dependent on Mộc Nhi; his position and facing use her actual movement and he cannot route independently. Child Lâm Vy learns/plays on real navigable village anchors. Youth Lý Minh learns near the forge; no fictional smith production until an actual ore/material loop exists. Elder Hàn Du rests/cultivates. Field NPCs retain prior schedules; the economy below is a bounded village prototype, not a production MMO economy or player-facing shop.

| Household | Members |
| --- | --- |
| Lâm · home_e | Lâm Tâm farmer, Lâm Yên cook, Lâm Vy student |
| Châu · home_b | Châu Sơn guard, Mộc Nhi herbalist/caregiver, Châu Nam infant |
| Hàn · home_a | Hàn Du elder |
| Lý · home_f | Lý Minh apprentice |

Actual simulated quantities: paddy grain grows only during resident tending at the field; harvesting reduces crop stock and adds carried grain; farmer arrives at marketplace to deliver to market stock. Cook arrives and consumes one grain to make two meals with bounded storage and timed work. Meals are eaten from market or household pantry; cook carries meals home before pantry deposit; dependent feeding consumes exactly one meal via actual caregiver at market/home. Hunger increases with active simulation time, energy influences resting, and all transfers conserve goods. Initial finite quantities defined in `npc_life.rs`. No imaginary NPC wealth/ore/recipes; player inventory and quests untouched. Genuine smith economy, currency exchange, NPC interiors, age progression and household growth are later work. NPC `indoors=false` until a real NPC interior-routing state exists.

API: `State.npcs[]` retains legacy fields and adds age_years, age_group, sex, job, task, household_id, appearance_id, hunger, carried_by, indoors, carried_grain, carried_meals. `State.village_life` exposes bounded economy/ledger/household records. Save data adds serde-default optional `npc_save.life`; per-resident hunger, carried items, action task/progress are persisted, existing quest and zone saves preserved. No offline material gain.

Actual native test and real WASM test run two simulated days and check conservation every tick, dependent position, task variety, resource gains and save/reload; old NPC IDs and actual prior quest progression remain. Current measured result: 12 grown, 14 harvested, 12 delivered, 11 cooked grain →22 meals, 16 consumed, 4 meals delivered home. All current production steps executed at actual navigable task destinations.
