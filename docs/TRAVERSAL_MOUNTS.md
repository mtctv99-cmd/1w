# Tọa kỵ và ngự kiếm — Alpha initial traversal

Two real, optional acquisitions. Starter characters have neither:
- Ngựa: purchase a transferable Khế Ước Ngựa (mount_horse) from the existing trader, within 42 world px. Costs 8 of the 12 initial linh thạch. No stable NPC or story quest invented.
- Phi Kiếm Ngự Hành (flying_sword): craft at actual Luyện Khí Phường using 4 gathered linh thiết (ore); requires Trúc Cơ (realm=2), attainable through normal meditation and breakthrough. This is a distinct travel artifact, not the normal weapon sword, and doesn't change equipped weapons/mastery.

Both are catalogued as kind:mount, one unit of carried storage per item. The deed represents access to the horse rather than putting a physical horse inside a pouch. One inventory ledger is authoritative; no separate mount ownership or duplication. Losing/dropping the container or mount item removes access until actual recovery. Both transfer by existing item/loot/death rules. Bound storage retains actual contents but injury/death still forces landing. Buying a duplicate while owning one is rejected without spending. Ordinary unbound storage drops once on death; mounted status does not protect the item.

## Wire contract

- {type:"trade",action:"buy_horse"} and {type:"craft",recipe:"flying_sword"}.
- {type:"equip_mount",mount:"horse"|"flying_sword"} selects an owned, unlocked option (not automatic mounting).
- {type:"mount"} toggles selection on/off. While active only input, toggling off and save commands are allowed. Deliberately dismount before combat, dodging, work/loot, meditation, trade and actual doors.
- Old commands remain compatible. State.traversal = mode (ground/horse/flying_sword), selected (nullable), altitude_px, speed_px_per_second, can_toggle, reason (nullable), options with kind/item_id/name/owned/realm_required/unlocked/can_select/acquisition/price_stones/recipe_ore/can_acquire. Acquisition capability checks current location and storage/resources. Mode is real simulation state. Player.traversal is persisted with backward-compatible default; stale selected/no actual item, dead/interior/invalid position or depleted energy cannot remain mounted.
- item_catalog[].quick_action optional; only real Hồi Xuân Đan has "use_item". Use {type:"use_item",item:"pill"}. No placeholder talismans or treasures and no unsupported quick actions yet. Mount items use separate mode chooser rather than pretend pill activation.

## Actual movement

Base speed = 92 + 7×realm world px/sec. Horse multiplier 1.65, costs 12 stamina/sec moving (no stamina regeneration while moving; can rest to recover); flight multiplier 2.1, costs 7 qi/sec moving and 3 qi/sec hovering idle (no qi regeneration while mounted). Minimum reserve: 12 stamina or 7 qi respectively. Motion continues from WASD/joystick using same swept axis collision and exterior handoff. Chunk interest uses authoritative mounted velocity rather than walk speed. No teleport or new map.

Phi kiếm initial low hover pose is **16 px visual altitude**, deliberately constrained to navigable ground footprint including bridges. It cannot cross unsupported river, building, cliff, unloaded exterior, boundary, or interior. True terrain-overflight height/landing maps are future work. Every supported point is valid ground; energy depletion consumes only affordable motion fraction and lands in place, not across a barrier. A real hostile hit applies normal damage and forces in-place landing; no mount invulnerability, attack or mount-specific skills. Doors require dismount; no mount inside rooms/stairs. Actual seam remains continuous without loading-screen transition.

## Tests

cargo test --offline and actual native-derived WASM node tests/traversal_wasm_e2e.mjs <new.wasm> <previous.wasm>: actual purchase/duplicate/remote rejection, movement and energy, cast/dodge gating, seamless mounted transitions, old saves and active mount save, real PvE hit/death/carry, indoor door gate, 4 ore and two genuine breakthroughs, flight separate from weapon, river blocked, safe exhaustion, exact item and bag transfer once, full pouch purchase rejection (23 actual mining interactions/cooldowns), no free item/progression. Existing native combat, economy, quest and storage tests unchanged.

## Integrated Alpha 0.12.0
Engine SHA `9614449dd69b6de2c7bd1a48c15ad2b318ba4c36bf4585dd76458bff4ab9c767`. Actual native 43/43 PASS. Real native HTTP `python tests/traversal_http_e2e.py` PASS: near trader purchase, remote/duplicate denial, equip separate from mounting, mounted movement and stamina, cast gate, real process save/restart. Actual WASM full traversal with previous 0.11 save PASS: real 4 ore and 2 breakthroughs, distinct sword artifact, flight collision, safe depletion, same physical seam, doors, PvE death storage/loot transfer, full pouch purchase rejected atomically and item recovery. `node tests/traversal-quick-tap-wasm.mjs <engine>` uses real pill/catalog/authority and proves duplicate, foreign pointer, swipe, cancel, scene and viewport changes never consume. Mounted visual tests and source pack in MOUNT_ART.md.

Hosted persistence bridge must recognize `mount`, `equip_mount`, existing `trade` buy_horse and `craft` flying_sword, existing use_item/drop/storage/death actions. Persist actual Rust player traversal; do not store transient client quick gesture, lock, or synthetic ownership. Local loadout preferences remain local UI choices.
