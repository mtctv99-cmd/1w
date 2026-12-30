export const castSlots = ["strike", "kick", "q", "e", "r", "x"];
export const isCastSlot = (slot) => castSlots.includes(slot);
export function eligibleIds(list, slot) {
    return new Set(slot ? (list?.[slot] ?? []) : Object.values(list ?? {}).flatMap(v => v ?? []));
}
export function nearestSelectable(localPoint, targets, eligible, hitRadius = 20) {
    const legal = eligibleIds(eligible);
    return targets.filter(t => t.hp > 0 && legal.has(t.id))
        .map(t => ({ t, d: Math.hypot(t.x - localPoint.x, t.y - localPoint.y) }))
        .filter(x => x.d <= hitRadius).sort((a, b) => a.d - b.d || a.t.id.localeCompare(b.t.id))[0]?.t;
}
export function autoAim(slot, lock, eligible) {
    return lock && eligibleIds(eligible, slot).has(lock) ? { mode: "auto", target_id: lock } : { mode: "auto" };
}
/** Locks are preferences only for explicit auto modes. Manual pointer/drag
 * and hold-to-release keyboard aiming never redirect to a lock. */
export function castAimMode(slot, source, keyboardAuto, pointer, lock, eligible) {
    return source === "auto" || (source === "keyboard" && keyboardAuto)
        ? autoAim(slot, lock, eligible) : { mode: "pointer", x: pointer.x, y: pointer.y };
}
export function direction(dx, dy, fallback = { x: 0, y: 1 }) {
    const n = Math.hypot(dx, dy);
    if (!Number.isFinite(n) || n < .0001)
        return direction(fallback.x, fallback.y, { x: 0, y: 1 });
    return { mode: "direction", dx: dx / n, dy: dy / n };
}
export function inBox(x, y, box) {
    return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
}
/** Pointer IDs isolate the skill hand from the movement hand. */
export class AimGesture {
    current;
    get active() { return this.current; }
    start(pointer, slot, owner, x, y, touch) {
        if (this.current)
            return false;
        this.current = { pointer, slot, owner, startX: x, startY: y, x, y, dragged: false, touch };
        return true;
    }
    move(pointer, x, y) {
        const g = this.current;
        if (!g || g.pointer !== pointer)
            return false;
        g.x = x;
        g.y = y;
        if (Math.hypot(x - g.startX, y - g.startY) >= (g.touch ? 12 : 8))
            g.dragged = true;
        return true;
    }
    vector(sx = 1, sy = 1, fallback = { x: 0, y: 1 }) {
        const g = this.current;
        return g && g.dragged ? direction((g.x - g.startX) * sx, (g.y - g.startY) * sy, fallback) : direction(fallback.x, fallback.y);
    }
    release(pointer, x, y, owner, cancelBox, sx = 1, sy = 1) {
        const g = this.current;
        if (!g || g.pointer !== pointer)
            return;
        this.move(pointer, x, y);
        const tap = !g.dragged, returned = g.dragged && Math.hypot(x - g.startX, y - g.startY) < (g.touch ? 6 : 4);
        const aim = g.owner !== owner || inBox(x, y, cancelBox) || returned ? null :
            tap ? { mode: "auto" } : this.vector(sx, sy);
        this.current = undefined;
        return { slot: g.slot, owner: g.owner, aim, tap, touch: g.touch };
    }
    cancel(pointer) {
        const g = this.current;
        if (!g || (pointer !== undefined && pointer !== g.pointer))
            return;
        this.current = undefined;
        return g;
    }
}
export function previewGeometry(meta) {
    if (!meta?.cast_shape || !Number.isFinite(meta.range) || meta.range < 0 ||
        typeof meta.hit_padding !== "number" || meta.hit_padding < 0)
        return null;
    const radius = meta.range + meta.hit_padding;
    if (meta.cast_shape === "self")
        return { shape: "self", radius: 0, halfAngle: 0, nearRadius: 0 };
    if (meta.cast_shape === "circle")
        return { shape: "circle", radius, halfAngle: Math.PI, nearRadius: 0 };
    if (typeof meta.arc_cos !== "number" || !Number.isFinite(meta.arc_cos) || meta.arc_cos < -1 || meta.arc_cos > 1 ||
        typeof meta.omni_radius !== "number" || meta.omni_radius < 0)
        return null;
    return { shape: "cone", radius, halfAngle: Math.acos(meta.arc_cos), nearRadius: meta.omni_radius };
}
