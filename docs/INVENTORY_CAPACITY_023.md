# Hành trang thật: Alpha 0.23 · revision 1

User decision: mặc định 10 ô / 5 kg; tu vi và pháp khí trữ vật tăng sức chứa. Rust is sole authority.

## Exact capacity
Current bonus = 2,000g × realm index (0–2 open realms) + floor(2,000g × clamp(tuvi / breakthrough threshold,0,1)). Thresholds 40/120/120; continuous across breakthrough. Pouch +0 cells/0g, Ring +30/+15,000g, Space +70/+35,000g. Realm0 total 10/5kg,40/20kg,80/40kg; base exists without artifact. Existing prices 2/8/20 stones, Space bound. Old nominal 24/96/256 is compatibility metadata only.

Stack cells = ceil(quantity/stack limit); weight=quantity×grams. All gear and mount deeds weigh; one effective equipped weapon bypasses one cell only. Highest actual rank, smallest stable ID tiebreak. Starter sword protected but counts cell when inactive. Mount deed physical cell even active. Currency checked wallet outside cells/mass, retained unknown/quest legacy separate, not introduced via ordinary gameplay. Fresh equipped sword+pill is 1 cell / 1,250g.

| Item ID | grams | max stack |
|---|---:|---:|
| herb |100|20|
| ore |500|20|
| pill |50|20|
| boar_meat |750|10|
| boar_bone |350|20|
| boar_tusk |300|20|
| demon_core |250|10|
| sword |1200|1|
| blade |1700|1|
| fan |600|1|
| seal |900|1|
| mount_horse |20|1|
| flying_sword |1500|1|
| spirit_stone |0|wallet|

Data driven content/items.json, content/inventory_capacity.json, src/carry.rs.

## Real gameplay
Every ordinary physical acquisition checks both limits; gathering, loot/corpse, gear, mount. Wallet-only gains do not increase physical load. Craft/trade/equip/upgrade candidate transforms must fit or not worsen either existing overage; failure changes no quantity, XP, wallet, timer or ID. No partial pickup. Drop/consume permits relief. Server action_checks uses same candidate for craft:{pill,sword,blade,fan,seal}, trade:{buy_pill,sell_herb}, equip:{unarmed,sword,blade,fan,seal}, gather:{herb,ore} (last capacity only), empty string ready.

## Drop, death, save
Held artifact envelope empty; flat inventory/real equipment authoritative. Nonbound drop transfers all ordinary material/deeds/spare gear exactly to sealed artifact (rev1 exact slot/mass metadata), retains wallet, protected items, starter/active weapon. Real monster can carry same package; ownership/grace/TTL existing. No artifact death drops ordinary loose payload once; bound space retains contents. Exceptional grandfathered no-artifact overload retains on death to avoid irretrievable loose payload. Base gathering allowed after artifact loss. No PVP/network or new tier implied.

Old save revision0->1 retains exact valid quantities/instances; old wallet stack consolidated checked. Overfull legacy save never truncated; physical gains blocked until relief. Own overfull recovery ceiling exact historical total before drop; prior rev0 sealed package ceiling captured once from matching ground or mob carrier in saved regions before gameplay. Extra physical acquisition exceeding ceiling blocks recovery until released; no exception for others or loose loot. Unsupported future revision or ambiguous held nonempty envelope fails closed. Native save.pre-inventory-v1[-N].bak; hosted original key plus .pre-inventory-v1[-N]; exact bytes verified, no overwrites of differing existing backups, failure stops migration before saving. Existing village backup independent.

## DTO
storage: capacity_revision, base_slots/base_weight_grams,cultivation_bonus_grams,bonus_slots/bonus_weight_grams,slot_capacity/weight_capacity_grams,used_slots/used_weight_grams,overflow_slots/overflow_weight_grams,active_equipment_id,slot_runs[]{item_id,quantity,stack_limit,occupied_slots,unit_weight_grams},action_checks,artifact,offers,can_drop,can_buy,last_drop. Artifact/offer legacy capacity compatibility metadata only. Player equipment_instances exact IDs. item_catalog authoritative weight/stack. Capacity derived not persisted.

## Tests
Native full regression + independent slot/weight boundaries, deterministic active gear, craft rollback and cultivation continuity, actual no-artifact loose death. Actual compiled previous engine migration test: node tests/storage_death_wasm_e2e.mjs new-wasm previous-wasm [fixture.json]; earn 12 ore+pill in old 24-unit pouch -> 7,250g /5,000g; exact held/sealed legacy recovery, extras denied until dropped. Native backup test: python tests/inventory_migration_http_e2e.py native-bin fixture.json.

## Release verification

Integrated exact 0.23.0: native 58 tests passed, one preexisting historical-fixture test ignored; 96/96 actual native HTTP / WASM / terrain / original asset / prior-save regression commands passed. Four independent combat parity predecessor runs preserve actual movement, hit/evade, denial, save/reload and corpse behavior (747 comparisons each). Native exact-byte backup and exhaustion/future-revision fail-closed tests passed with a genuine predecessor 0.22.4 overweight save. Managed browser tests use actual engine, hosted adapter and original-key isolated-origin save, not generated/mock state. Physical phone hardware and multiplayer remain outside this release gate.
Independent signed exact release evidence: [capacity023-release-evidence.json](../qa/capacity023-release-evidence.json). Five responsive actual browser sizes, all physical inventory interactions and disabled real resource capacity reason; 31 actual prior-save fixtures including a sealed overloaded ring recovered from a boar. All 293 existing art assets byte-identical.
