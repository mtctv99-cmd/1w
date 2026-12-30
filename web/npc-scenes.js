/** Render-space positions are translated once; interaction stays local. */
export function visibleSceneNpcs(s) {
    const seen = new Set(), result = [];
    if (s.exterior) {
        for (const z of s.exterior.visible_zones)
            for (const n of z.npcs) {
                if (seen.has(n.id) || n.indoors || (n.world_id && n.world_id !== z.zone_id))
                    continue;
                seen.add(n.id);
                result.push({ ...n, x: n.x + z.origin_px[0], y: n.y + z.origin_px[1] });
            }
    }
    else {
        for (const n of s.npcs ?? []) {
            if (seen.has(n.id) || (n.world_id && n.world_id !== s.world_id))
                continue;
            // indoors means INSIDE this actual room, not invisible.
            seen.add(n.id);
            result.push(n);
        }
    }
    return result;
}
export function currentSceneNpc(n, worldId) {
    return !n.world_id || n.world_id === worldId;
}
