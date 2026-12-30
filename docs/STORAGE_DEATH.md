# Trữ vật / tử vong — Alpha 0.8 prototype

## Artifact identity and one authoritative inventory
A character has one active storage artifact, represented by an instance with
stable unique id and kind (pouch, ring, space). The existing inventory
map and actual equipment instances are the only held-content authority.
The active artifact's contents and equipment envelopes are empty while
worn. No nested bags or duplicated parallel inventory. On drop, the actual
stacks and nonprotected spare equipment move into that one artifact payload;
the old carried projection is reduced/cleared. The same shared LootPayload
container record moves between ground, monster and player. No second ground
drop system or invented player.

| Artifact | Stable kind | Capacity (units) | Bound | Trader cost |
| --- | --- | ---: | --- | ---: |
| Túi trữ vật | pouch | 24 | no | 2 stones |
| Nhẫn trữ vật | ring | 96 | no | 8 stones |
| Không gian trữ vật | space | 256 | yes | 20 stones |

Starter pouch is granted by actual character initialization or old schema
migration, ID storage:starter. Paid upgrade at an actual trader consumes
the listed cost, retires/replaces the old active artifact and preserves
held contents if they fit. Upgrade only to higher kind; no downgrade.
After losing the bag, replacement purchase is allowed. Wallet is separate.
One quantity of material/consumable consumes one unit; every spare nonprotected
equipment instance consumes one unit. Permanent starter sword and effective
equipped weapon are protected and excluded. Genuine quest-exclusive catalog
items (none currently) are protected; ordinary tradable herb/ore remain
normal bag contents even when a task asks for them. Quest progress, wallet,
cultivation, skills and mastery remain with the character.

## PvE death and recovery
- Only actual alive→dead transition from hostile damage triggers this policy.
  Normal unbound pouch/ring drops its whole artifact with actual moved stack
  quantities and same equipment IDs. No random part-loss, no resurrection
  duplicate. Bound space cannot drop and retains contents. Starter/equipped
  gear, quest-specific protection and separate wallet remain with player.
- Shared valid ground placement first, then atomic ownership transfer. If
  placement fails, retain all contents rather than erase them. Ground
  artifact expires after the shared 300 active-second TTL, with initial
  8-second owner grace. Actual monster may pick it after grace; exact unopened
  payload persists on that monster. If killed, same artifact drops, not
  a newly randomized bag. Public mob view exposes only carried summaries,
  never otherwise inaccessible bag contents.
- Existing real respawn at Thanh Khê Thôn. A character without an active
  artifact cannot gather/buy/store ordinary items or spare equipment. Wallet
  is separate and retained so buy replacement pouch or return to actual drop.
  If you already wear an unbound bag, deliberately drop it before reclaiming
  another; bound Space cannot be discarded or swapped in this prototype.
  No nested container mechanic yet. last_drop is original known drop position,
  not live location or guaranteed recovery; clear it when that instance
  recovered. Actual ground expiry shown only via eligible scene ground view.
- Player::receive_storage_container and shared pickup run on cloned player
  first. Validate complete payload, rank, IDs and capacity; reject atomically
  if active bag exists or destination would overflow. Remove actual ground
  record only after receive succeeds. Duplicate pickup denied.
- Manually drop_storage deliberately transfers entire unbound artifact and
  contents using same policy, without death. Explicit UI confirmation.
- Future multiplayer/PvP will call this same death-policy ownership-transfer
  hook with authenticated killer/owner identity and appropriate protection.
  No fake PvP agent or second-player simulation in this release.

## Capacity/saves
Player.storage serde defaults to starter artifact only when field absent
(legacy old flat save). Explicit null means no artifact, even after reload.
Storage fields included in actual player save; when no artifact, protected
items may persist but no additional normal items accepted. If previous flat
save exceeds 24 units, grandfather starter capacity to existing used units,
do not truncate or silently drop old possessions; later additions blocked at
that limit. New purchased capacities are fixed. Held malformed duplicate
container envelopes never merge into flat authority. Shared item catalog
validates stack/equipment identity; quest-exclusive/unknown legacy stack
protected from invalid drop.

Gather validates capacity before material gain and cooldown; purchase before
wallet debit; crafting validates post-consumption capacity; equipping can
make previous gear a spare, so checks actual capacity delta. Normal loot and
corpse harvest also check complete addition before removal/marking harvested.
Currency wallet doesn't consume bag units.

UI uses State.storage actual artifact, used/capacity, can_buy (near real
trader and alive), per-offer can_buy, can_drop and optional last_drop info;
no fabricated availability. Existing inventory and equipment views remain.

## Verification
- Native domain::storage::tests actual Game command movement, manual drop /
  ring upgrade; real boar death, before/after death save, owner grace expiration,
  real monster steals exact bag/equipment, save/reload carried payload, respawn,
  player defeats carrier, recovers same bag/unique spare blade once. Bound
  space purchased from real traded herbs and survives death.
- Actual WASM tests/storage_death_wasm_e2e.mjs <new.wasm> <old.wasm> checks
  those paths, fills starter pouch from 23 actual herb harvests, rejects next
  harvest without consuming cooldown, creates actual prior deployed flat save
  with 26 units and validates migration without truncation or duplicate starter.
- Shared actual loot/corpse/equipment tests, old-save and quest regressions
  remain. Native physics test only, no real multiplayer.

**Final integrated combat boundary:** changing from equipped nonstarter gear to unarmed or another weapon must first validate the resulting storage-unit increase. Native regression uses actual ore harvest/forge craft, equip blade, manually drop pouch, reject both unequip and switch to sword, reclaim original pouch and then successfully unequip. Same equipment identities retained. Final actual storage WASM with prior 0.7 engine verifies death bag, forced carrier and exact recovery once, bound-space retention, no-bag/capacity denial, grandfathered 26-unit old-save migration. No fabricated drops/PvP.
