# Alpha 0.24.3 — Shared character/equipment drawer

User clarification: expand outwards or hide independently; do not reserve a
column or squeeze the inventory; same character/equipment drawer on all avatar
tabs, not only Hành trang.

- One persistent character gear drawer is a sibling of the main avatar panel
  inside the actual game view. Its vertical handle is global; on PC with space
  the drawer is 260–310px wide, right edge flush against the main panel's left
  edge and aligned in height. The main panel/camera/grid/footer do not resize.
- Narrow/mobile fallback overlays only the unchanged panel body beneath the
  actual tab rail; other tabs remain selectable. The same drawer state and
  DOM survive tab changes. Its X/back closes only the drawer; closing the
  main avatar panel hides everything. Escape closes detail, then drawer, then
  avatar panel. Controls retain 44px touch hit targets and scroll independently.
  On narrow screens the handle sits beside the fixed header rail with a narrow
  visual face and a 44px touch target; only header intersection is reserved,
  never a body/control column. It stays visible when open and closed. The
  active overlay makes only the obscured body inert.
- Actual committed appearance sprite and cosmetic Y phục use existing original
  Thủy Mặc pixel artwork. Vũ khí, Ngự hành and Vật trữ are the three actual
  categories. The owned weapon picker lists real weapon instances and routes
  to the existing authoritative equip/unequip commands on any tab. No fake
  armor slots or duplicate bag grid. Mount/traversal and storage options keep
  their existing engine availability, pricing, progress, purchase/craft,
  confirmation, capacity, drop and cancel behavior.
- A single reusable item detail popover tracks bag versus gear origin. It docks
  to the left of visible gear/handle when space permits, otherwise overlays
  its own origin; only covered body is inert. Gear detail can persist across
  tabs; bag detail closes when leaving bag. Bag search/filter and selected
  tile are independent of gear selection; no automatic filter resets when
  using gear. The physical 10-slot/5kg (or actual upgraded) counters and
  footer remain in the full-width inventory grid.
- Exact Alpha 0.24.2 Rust/WASM, domain/world/content, original generated asset
  set, bridge and save migration bytes are unchanged. New local and hosted
  client version 0.24.3; hosted runtime replaces only game.js/style.css/index.html
  in the signed clean 508-file base.
- Verification: TypeScript build and JS syntax checks; browser regressions use
  actual game engine and disposable contexts including global drawer geometry,
  true equip/unequip, storage, mount, focus and small-screen layout. Physical
  phone hardware is not implied by browser emulation.
