const ROWS = { down: 0, left: 1, right: 2, up: 3 };
const FRAME_W = 48, FRAME_H = 40, ANCHOR_X = 24, ANCHOR_Y = 34;
const ATTACK = .35, HURT = .22;
const clamp = (n, max) => Number.isFinite(n) ? Math.max(0, Math.min(max, n)) : 0;
const sequence = (n) => n !== undefined && Number.isSafeInteger(n) && n >= 0 ? n : 0;
const row = (f) => Object.prototype.hasOwnProperty.call(ROWS, f) ? f : "down";
function clock(old, seq, remaining, now, max) {
    seq = sequence(seq);
    remaining = clamp(remaining, max);
    // Same sample may be rendered 60 times before the next Rust tick. Never
    // move an existing deadline later; duplicated/stale state cannot replay it.
    if (seq === old.seq)
        return { seq, end: Math.min(old.end, now + remaining * 1000) };
    if (seq > old.seq)
        return { seq, end: now + (seq > 0 ? remaining * 1000 : 0) };
    // A lower sequence (including stale zero) cannot rearm an old event.
    return old;
}
function idle(facing) { return { facing, row: ROWS[facing], action: "idle", column: 0, sheet: "move", attackSeq: 0, attackHit: false, hurtSeq: 0 }; }
function fresh(generation, facing, alive, active, now) {
    return { generation, alive, active, facing, attack: { seq: 0, end: now }, hurt: { seq: 0, end: now }, attackHit: false, attackFacing: facing, hurtFacing: facing, walking: false, walkStart: now };
}
function choose(t, now) {
    if (!t.alive)
        return null;
    const base = idle(t.facing);
    if (!t.active)
        return base;
    if (t.hurt.seq > 0 && now < t.hurt.end)
        return { ...base, facing: t.hurtFacing, row: ROWS[t.hurtFacing], action: "hurt", column: 3, sheet: "combat", hurtSeq: t.hurt.seq };
    if (t.attack.seq > 0 && now < t.attack.end) {
        const elapsed = ATTACK - (t.attack.end - now) / 1000;
        return { ...base, facing: t.attackFacing, row: ROWS[t.attackFacing], action: "attack", column: elapsed < .12 ? 0 : elapsed < .24 ? 1 : 2, sheet: "combat", attackSeq: t.attack.seq, attackHit: t.attackHit };
    }
    if (t.walking)
        return { ...base, action: "walk", column: 1 + Math.floor(Math.max(0, now - t.walkStart) / 125) % 3 };
    return base;
}
export class BoarAnimationClock {
    tracks = new Map();
    clear() { this.tracks.clear(); }
    retain(keys) { for (const k of this.tracks.keys())
        if (!keys.has(k))
            this.tracks.delete(k); }
    sample(key, visual, alive, active, now) {
        const facing = row(visual?.facing ?? "down");
        if (!visual) {
            this.tracks.delete(key);
            return alive ? idle(facing) : null;
        }
        const generation = sequence(visual.generation);
        let t = this.tracks.get(key);
        // New actual life/owner generation supersedes old transient sequence even
        // if the browser missed intermediate inactive/dead snapshots. Reject older
        // generations so a late packet cannot re-arm a previous life's attack.
        if (t && generation < t.generation)
            return choose(t, now);
        if (!t || generation > t.generation) {
            t = fresh(generation, facing, alive, active, now);
            this.tracks.set(key, t);
        }
        if (!alive) {
            t.alive = false;
            t.active = false;
            return null;
        }
        if (!t.alive) { // Same-generation alive after authoritative death is stale.
            if (visual.generation !== undefined)
                return null;
            t = fresh(generation, facing, true, active, now);
            this.tracks.set(key, t); // legacy only
        }
        if (!active) {
            t.active = false;
            t.walking = false;
            t.facing = facing;
            return idle(facing);
        }
        if (!t.active && visual.generation === undefined) {
            t = fresh(generation, facing, true, true, now);
            this.tracks.set(key, t);
        }
        t.active = true;
        t.facing = facing;
        const previousAttack = t.attack.seq, previousHurt = t.hurt.seq;
        t.attack = clock(t.attack, visual.attack_seq, visual.attack_remaining, now, ATTACK);
        t.hurt = clock(t.hurt, visual.hurt_seq, visual.hurt_remaining, now, HURT);
        if (t.attack.seq > previousAttack) {
            t.attackHit = !!visual.attack_hit;
            t.attackFacing = row(visual.attack_facing ?? facing);
        }
        if (t.hurt.seq > previousHurt)
            t.hurtFacing = row(visual.hurt_facing ?? facing);
        if (t.attack.seq === 0)
            t.attackHit = false;
        if (visual.moving && !t.walking)
            t.walkStart = now;
        t.walking = visual.moving;
        return choose(t, now);
    }
}
export function drawBoarFrame(c, image, pose, x, y) {
    c.imageSmoothingEnabled = false;
    c.drawImage(image, pose.column * FRAME_W, pose.row * FRAME_H, FRAME_W, FRAME_H, Math.round(x) - ANCHOR_X, Math.round(y) - ANCHOR_Y, FRAME_W, FRAME_H);
}
export class BoarAnimationArt {
    clock = new BoarAnimationClock();
    move;
    combat;
    constructor() { this.move = new Image(); this.combat = new Image(); this.move.src = "assets/monster-animations/boar-move.png"; this.combat.src = "assets/monster-animations/boar-combat.png"; }
    draw(c, x, y, pose) {
        const im = pose.sheet === "move" ? this.move : this.combat;
        if (!im.complete || im.naturalWidth !== FRAME_W * 4 || im.naturalHeight !== FRAME_H * 4)
            return false;
        drawBoarFrame(c, im, pose, x, y);
        return true;
    }
}
