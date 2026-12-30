# Mob visual authority (renderer-only additive view)
MobView.visual is a transient, additive object: generation (u32), facing (down/left/right/up), moving, attack_seq u32, attack_facing, attack_remaining (sim seconds), attack_hit bool, hurt_seq u32, hurt_facing, hurt_remaining (sim seconds). No gameplay changes.

- facing/moving come from actual accepted mob movement or real attempt direction; moving resets each tick and never uses chase intent against collision.
- attack_facing/hurt_facing capture the actual orientation at the event, and stay fixed over its short presentation window even if new movement changes facing.
- Existing actual attack opportunity (attack_cd becomes 1.2) increments attack_seq, sets attack_remaining .35. This is the **attempt/contact** event, not advance warning or a new combat window. attack_hit only true for non-evaded damage. Guard and evasion remain unchanged. Timer expiry clears attack_hit, seq remains latest within active lifetime.
- Actual nonlethal HP decrease increments hurt_seq and sets hurt_remaining .22. Lethal damage clears visible ongoing clips; dead HP and authoritative corpse record govern death, no additional live hurt event. Dummy can receive actual hurt view but no boar animation is implied.
- On inactive scene transition/deactivation and respawn, visual resets neutral and generation increments once; inactive ticks preserve generation. Save reload defaults generation0. A new generation prevents clients that missed a neutral/dead frame from suppressing a later low sequence. Mob.visual is serde-skipped (default on deserialize); save schema byte-equivalent aside from existing normal state. Clients baseline first snapshot/sequence reset; do not replay historical events. Scene identity + mob ID is rendering key.
- No attack, damage, timing, cadence, hitbox, aggro, loot, respawn, player XP/cultivation or AI behavior changes. Client may choose artwork from state but cannot issue visual-only actions.

Acceptance uses real native tests, WASM old/new parity removing only visual field, live boar actual attack/evade/damage/corpse, actual save/reload and active/inactive crossing. Browser visual testing and independent QA separate.
