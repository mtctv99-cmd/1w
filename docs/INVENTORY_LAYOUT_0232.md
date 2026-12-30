# Alpha 0.23.2 – bố cục hành trang dọc trái
Base release e884ab94d2f0ce64a880d025d4035dadd1cb06ef. Follows four site annotations on 1358×860. No Rust, save, inventory admission, catalog, game world, minimap, or other tab changes.

- Gear disclosure is a slim 32px desktop / 44px touch vertical rail on the left. Expanded gear stacks current avatar, appearance, actual equipped weapon/mount and storage management vertically, in an independent scroll column. No synthetic gear.
- Removed duplicated mini capacity button. Storage management remains accessible under gear disclosure, including actual buy/drop/cancel. The active mount detail remains in gear pending future full mount relocation.
- Fixed bottom footer is one source of actual used / max true slots and kg, plus separate over-capacity warning. Filtering and pagination never alter the capacity figures. Footer remains fixed while either column scrolls or gear toggles. The inventory viewport uses a definite absolute inset inside the shared panel body, with a bounded work row and max-content footer; long 40/80-slot treasures or multi-line overload warnings must not expand the outer flex body.
- Search/select 24px desktop; mobile hit area >=44px with a compact 32px visible field. Very narrow expanded inventory wraps filters to the next line rather than sacrificing interaction. Responsive slot columns retain 44px minimum on touch and 44–64px in landscape; actual empty slots, auxiliary wallet and left floating detail behavior unchanged. Shared outer panel and canvas dimensions unchanged.
- Tests: actual WASM/browser regression using existing inventory browser tests on published preview or disposable game context, 1358×860 plus phone portrait/landscape and desktop. No fake engine or data.

The release preview uses identical 0.23.1 engine.wasm and local-engine.js bytes. Only native HTML title, client game UI source/compiled JS, CSS, tests and docs change.
