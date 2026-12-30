export const potentialLabels = {
    constitution: "Thể chất", strength: "Sức mạnh", agility: "Thân pháp", spirit: "Linh lực", insight: "Ngộ tính",
};
export const storageNames = { pouch: "Túi trữ vật", ring: "Nhẫn trữ vật", space: "Không gian trữ vật" };
export function localGroundTarget(s) {
    if (groundActionBlock(s))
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
export function groundActionBlock(s) {
    return !s.player.alive ? "Cần hồi sinh." : s.traversal?.mode && s.traversal.mode !== "ground" ? "Hạ ngự trước khi hành động." : "";
}
/** Exact engine readiness for current capacity model. Missing current key
 * fails closed; legacy DTO is only supported by old-engine regression paths. */
function authoritativeActionBlock(s, key) {
    const st = s.storage;
    if (st?.capacity_revision === undefined && !st?.action_checks)
        return undefined;
    if (!st?.action_checks || !Object.prototype.hasOwnProperty.call(st.action_checks, key))
        return "Chưa đồng bộ điều kiện hành trang.";
    const reason = st.action_checks[key];
    return typeof reason === "string" ? reason : "Chưa đồng bộ điều kiện hành trang.";
}
export function storageBlock(s, remove, add) {
    if (add <= 0)
        return "";
    const st = s.storage;
    if (!st)
        return ""; // historical DTO without capacity; actual engine validates
    if (st.capacity_revision !== undefined || st.action_checks)
        return "Cần kiểm tra điều kiện hành động của engine.";
    if (!st.artifact)
        return "Chưa có vật trữ.";
    if (Math.max(0, (st.used_units ?? 0) - remove) + add > (st.capacity ?? 0))
        return "Vật trữ đã đầy.";
    return "";
}
export function gatherBlock(s, id) {
    const blocked = groundActionBlock(s);
    if (blocked)
        return blocked;
    return authoritativeActionBlock(s, `gather:${id}`) ?? storageBlock(s, 0, 1);
}
export function equipBlock(s, weapon) {
    const blocked = groundActionBlock(s);
    if (blocked)
        return blocked;
    const authoritative = authoritativeActionBlock(s, `equip:${weapon}`);
    if (authoritative !== undefined)
        return authoritative;
    if (weapon !== "unarmed" && !(s.player.weapons[weapon] > 0))
        return "Chưa sở hữu vũ khí.";
    const gear = s.player.equipment_instances;
    if (!gear)
        return "";
    const units = (active) => gear.filter(g => g.id !== "equipment:starter-sword" && g.item_id !== active).length;
    return storageBlock(s, 0, units(weapon) - units(s.player.equipped_weapon));
}
export function craftBlock(s, pois, type, id) {
    const blocked = groundActionBlock(s);
    if (blocked)
        return blocked;
    const authoritative = authoritativeActionBlock(s, `${type}:${id}`);
    if (authoritative !== undefined)
        return authoritative;
    const p = s.player;
    const kind = type === "trade" ? "trader" : id === "pill" ? "apothecary" : "blacksmith";
    if (!pois.some(a => a.kind === kind && Math.hypot(a.x - p.x, a.y - p.y) <= 42))
        return kind === "trader" ? "Đến gần thương nhân (Trà Quán)." : kind === "apothecary" ? "Đến gần Bách Thảo Đường." : "Đến gần Luyện Khí Phường.";
    if (type === "craft" && !s.professions?.some(profession => profession.id === (id === "pill" ? "alchemy" : "smithing")))
        return id === "pill" ? "Cần học nghề Luyện đan." : "Cần học nghề Luyện khí.";
    if (type === "trade") {
        if (id === "sell_herb")
            return (p.inventory.herb || 0) < 1 ? "Cần 1 Thanh Linh Thảo." : "";
        if (p.spirit_stones < 5)
            return "Cần 5 linh thạch.";
        return storageBlock(s, 0, 1);
    }
    if (id === "pill") {
        if ((p.inventory.herb || 0) < 2)
            return "Cần 2 Thanh Linh Thảo.";
        return storageBlock(s, 2, 1);
    }
    const rank = p.weapons[id] || 0;
    if (rank >= 3)
        return "Vũ khí đã đạt phẩm 3.";
    if ((p.inventory.ore || 0) < 2)
        return "Cần 2 Linh Thiết.";
    const extra = rank === 0 && id !== "sword" && id !== p.equipped_weapon ? 1 : 0;
    return storageBlock(s, 2, extra);
}
