# Alpha 0.25 · Trang bị nhân vật

The equipment drawer remains independent of the five avatar tabs; opening it never changes the main panel, inventory grid, or camera geometry. On wider displays it opens to the left, and on narrow touch displays it overlays the body beneath the shared tab header. Its own scroll region retains every accessible slot.

## Authoritative paper doll

- Both hands and feet are independent slots. The right hand drives existing normal-attack weapon behavior; left-hand equipment and clothing do not invent combat bonuses.
- Outer top/bottom, inner top/bottom, necklace, belt and four separately identified rings (two each hand). Three belt attachment cells are locked until the engine confirms an equipped belt.
- The pet bond is its own equipment slot, separate from transport and storage. The rabbit is a noncombat companion drawn from its engine-published position and facing on the actual map; no UI-only follower.
- A real owned item instance fills a cell. Empty cells have no phantom starter item, and a cell with no compatible owned item cannot open a fake picker. Slot choices, reasons, prices, authorization and inventory capacity reflect engine state.
- The portrait uses the real selected cosmetic appearance. Physical gear ownership does not silently change the underlying cosmetic outfit; layered equipment rendering is a separate future art task.

## Item actions

Choose actual compatible owned instances in a slot picker or choose a compatible destination from a bag item detail. Equip/unequip uses unique instance identifiers; the bag excludes all equipped instance IDs. Main inventory slot/weight rules stay authoritative (base 10 slots and 5 kg), including transfers, failed swaps, full bags and belt attachment restrictions. Trader stock uses actual offer DTOs and the existing transaction API. Shared item detail, mount and storage remain available from every avatar tab. Gear and pet art are generated raster assets with source and manifests under `art/source/`; no procedural illustrations substitute for them.

## Regression requirements

Verify real engine-backed browser transactions, all 18 slot identities, four rings, belt locking/unlocking, inventory projection, exact-instance swaps and unequip, vendor purchases, mounted pet rest and pet position/render, no main frame movement, touch/desktop modes, scroll bounds and valid saves. Do not inject UI-only fake items or fabricate engine state. The original five-tab drawer test remains applicable and now asserts 18 authoritative slots.
