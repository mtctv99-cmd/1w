export const SWORD_STRIKE_TTL = 0.22;
const actionTTL = { strike: SWORD_STRIKE_TTL, punch: 0.22, kick: 0.30, dodge: 0.35 };
function supportedAction(kind) { return Object.prototype.hasOwnProperty.call(actionTTL, kind); }
export const STRIKE_CELL = 64;
export const STRIKE_FEET = [32, 46];
const rows = { down: 0, left: 1, right: 2, up: 3 };
/** Rust dir() uses strict abs(dx)>abs(dy); preserve the vertical tie break. */
export function strikeFacing(x, y) {
    return Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : (y < 0 ? 'up' : 'down');
}
export function strikeFrame(ttl, total = SWORD_STRIKE_TTL) {
    const phase = 1 - Math.max(0, Math.min(1, ttl / total));
    return phase < 0.2 ? 0 : phase < 0.42 ? 1 : phase < 0.73 ? 2 : 3;
}
/** Repeated server snapshots never rewind a cel. Actual expiry can shorten
 * the local deadline; no event remains active after it disappears from Rust. */
export class SwordStrikeClock {
    deadlines = new Map();
    clear() { this.deadlines.clear(); }
    sample(effects, now, fallbackFacing = 'down') {
        const current = new Set();
        let newest = null;
        for (const e of effects) {
            if (!supportedAction(e.kind) || !Number.isFinite(e.ttl) || e.ttl <= 0)
                continue;
            current.add(e.id);
            const total = actionTTL[e.kind];
            const end = now + 1000 * Math.min(e.ttl, total);
            const deadline = Math.min(this.deadlines.get(e.id) ?? end, end);
            this.deadlines.set(e.id, deadline);
            const ttl = (deadline - now) / 1000;
            if (ttl <= 0)
                continue;
            const dx = e.tx - e.x, dy = e.ty - e.y;
            const facing = (dx === 0 && dy === 0 && e.kind === 'dodge') ? fallbackFacing : strikeFacing(dx, dy);
            const pose = { id: e.id, kind: e.kind, facing, row: rows[facing], frame: strikeFrame(ttl, total), ttl };
            if (!newest || pose.id > newest.id)
                newest = pose;
        }
        for (const id of this.deadlines.keys())
            if (!current.has(id))
                this.deadlines.delete(id);
        return newest;
    }
}
/** QA-only history: record a pose only after the generated cel was actually
 * drawn. It does not drive the strike clock, renderer, or gameplay. */
export class DrawnStrikeDiagnostics {
    id = null;
    facing = null;
    frames = new Set();
    record(pose) {
        if (this.id !== pose.id) {
            this.id = pose.id;
            this.facing = pose.facing;
            this.frames.clear();
        }
        this.frames.add(pose.frame);
        return this.latest();
    }
    latest() {
        return { id: this.id, facing: this.facing, frameCount: this.frames.size };
    }
}
