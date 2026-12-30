import { facingVector } from "./player-direction.js";
import { exteriorCameraY } from "./chunk-stream.js";
// Tactical map is the real local plane, not macro geography. A uniform
// px/world scale and fixed nearby span retain directional meaning at the seam.
export const MINI_SPAN_PX = 680;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
export function minimapProjection(zones, bounds, player, width, height) {
    const [l, t, r, b] = bounds, w = r - l, h = b - t;
    // Cover small interior floor shapes without stretching or enormous voids.
    const s = Math.max(width / MINI_SPAN_PX, width / w, height / h), vw = width / s, vh = height / s;
    const x = clamp(player[0] - vw / 2, l, Math.max(l, r - vw));
    const desiredY = player[1] - vh / 2;
    const y = zones.length > 1 ? exteriorCameraY(zones, x, vw, vh, player[1], desiredY) : clamp(desiredY, t, Math.max(t, b - vh));
    return { l: x, t: y, r: x + vw, b: y + vh, sx: s, sy: s };
}
export const miniPoint = (p, v) => [(p[0] - v.l) * v.sx, (p[1] - v.t) * v.sy];
export function inMiniView(b, v, pad = 0) {
    return b[0] < v.r + pad && b[2] > v.l - pad && b[1] < v.b + pad && b[3] > v.t - pad;
}
// Arrow shape is a functional position/direction map symbol; rotate around
// actual actor coordinate, including at the true map edge.
export function minimapArrow(facing) {
    const { dx, dy } = facingVector(facing);
    return Math.atan2(dx, -dy);
}
/** Walk apertures only; never use portal/legacy guide anchors as routes. */
export function visibleMiniSeams(links, zones, v) {
    const ids = new Set(zones.map(z => z.zone_id));
    return links.filter(l => l.travel_mode === "walk_seam" && l.status === "active" &&
        l.global_seam_x !== undefined && l.corridor_y && l.ends.every(e => ids.has(e.zone_id)) &&
        l.global_seam_x >= v.l && l.global_seam_x <= v.r && l.corridor_y[0] < v.b && l.corridor_y[1] > v.t)
        .map(l => ({ id: l.id, x: l.global_seam_x, y0: l.corridor_y[0], y1: l.corridor_y[1] }));
}
