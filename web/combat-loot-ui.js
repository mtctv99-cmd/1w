export const potentialLabels = {
    constitution: "Thể chất", strength: "Sức mạnh", agility: "Thân pháp", spirit: "Linh lực", insight: "Ngộ tính",
};
export const storageNames = { pouch: "Túi trữ vật", ring: "Nhẫn trữ vật", space: "Không gian trữ vật" };
export function localGroundTarget(s) {
    if (!s.player.alive)
        return;
    const valid = (o) => o.zone_id === s.world_id &&
        Math.hypot(o.x - s.player.x, o.y - s.player.y) <= 34;
    const nearest = (list) => list.sort((a, b) => Math.hypot(a.x - s.player.x, a.y - s.player.y) - Math.hypot(b.x - s.player.x, b.y - s.player.y) || a.id - b.id)[0];
    const loot = nearest((s.ground_loot ?? []).filter(l => l.can_pickup && valid(l)));
    if (loot)
        return { kind: "loot", object: loot };
    const corpse = nearest((s.corpses ?? []).filter(c => !c.harvested && c.can_harvest && valid(c)));
    if (corpse)
        return { kind: "corpse", object: corpse };
}
export function renderedGround(s) {
    const loot = [], corpses = [], seenLoot = new Set(), seenCorpse = new Set();
    const zones = s.exterior?.visible_zones ?? [{ zone_id: s.world_id, origin_px: [0, 0],
            ground_loot: s.ground_loot, corpses: s.corpses }];
    for (const z of zones) {
        for (const l of z.ground_loot ?? (z.zone_id === s.world_id ? s.ground_loot : []) ?? []) {
            if (l.zone_id !== z.zone_id || seenLoot.has(l.id))
                continue;
            seenLoot.add(l.id);
            loot.push({ ...l, x: l.x + z.origin_px[0], y: l.y + z.origin_px[1] });
        }
        for (const c of z.corpses ?? (z.zone_id === s.world_id ? s.corpses : []) ?? []) {
            if (c.zone_id !== z.zone_id || seenCorpse.has(c.id))
                continue;
            seenCorpse.add(c.id);
            corpses.push({ ...c, x: c.x + z.origin_px[0], y: c.y + z.origin_px[1] });
        }
    }
    return { loot, corpses };
}
const itemName = (catalog, id) => catalog.find(v => v.id === id)?.name ?? id;
export function describeLoot(payload, catalog) {
    const items = [];
    for (const [id, n] of Object.entries(payload.stacks ?? {}))
        if (n > 0)
            items.push(`${itemName(catalog, id)} ×${n}`);
    for (const gear of payload.equipment ?? [])
        items.push(`${itemName(catalog, gear.item_id)} · phẩm ${gear.rank}`);
    for (const c of payload.containers ?? [])
        items.push(storageNames[c.kind] ?? c.kind);
    return items.length > 2 ? `${items.slice(0, 2).join(" · ")} +${items.length - 2} loại` : items.join(" · ");
}
export function describeCorpse(c, catalog) {
    return describeLoot({ stacks: c.materials, equipment: [], containers: [] }, catalog);
}
export function lootAsset(l) {
    const payload = l.payload;
    if (payload.containers?.length)
        return "ground-loot";
    const keys = Object.keys(payload.stacks ?? {}).filter(k => payload.stacks[k] > 0);
    if (!payload.equipment?.length && keys.length === 1 && keys[0] === "spirit_stone")
        return "ground-spirit-stone";
    if (payload.equipment?.length && !keys.length)
        return "ground-equipment";
    return "ground-loot";
}
export function canAllocate(p, key, alive) {
    return !!p && alive && p.unspent_points >= 1 && p.attributes[key] < p.stat_cap;
}
