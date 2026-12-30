/** Read-only proximity affordance eligibility; Rust still validates commands.
 * The caller passes the nearest raw POI (same selection order as Rust),
 * never chooses a farther POI for the generic `interact` command. */
import { groundActionBlock, storageBlock } from "./combat-loot-ui.js";
export function poiActionAvailable(s, p, indoors, knownZones, exteriorZones) {
    if (groundActionBlock(s) || Math.hypot(s.player.x - p.x, s.player.y - p.y) > 34)
        return false;
    if (p.kind === "herb" || p.kind === "ore")
        return !Object.prototype.hasOwnProperty.call(s.resource_timers, p.id) && !storageBlock(s, 0, 1);
    if (p.kind === "rest")
        return indoors;
    if (["gate", "door", "stairs_up", "stairs_down"].includes(p.kind)) {
        if (!p.target_world || p.target_world === s.world_id || !p.target_spawn)
            return false;
        if (s.exterior && p.kind === "gate" && exteriorZones.includes(p.target_world))
            return false;
        return knownZones.includes(p.target_world);
    }
    return ["altar", "apothecary", "blacksmith", "trader"].includes(p.kind);
}
