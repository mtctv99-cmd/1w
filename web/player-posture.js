const rows = { down: 0, left: 1, right: 2, up: 3 };
export function playerPosture(p, moving, hasAction, mountMode) {
    if (!p.alive || moving || hasAction || (mountMode && mountMode !== "ground"))
        return null;
    const action = p.meditating ? "meditate" : p.resting ? "rest" : null;
    if (!action)
        return null;
    const row = Object.prototype.hasOwnProperty.call(rows, p.facing) ? rows[p.facing] : 0;
    return { action, row, column: action === "meditate" ? 0 : 1 };
}
export class PlayerPostureArt {
    image = new Image();
    constructor(src = "assets/swordsman-seated.png") { this.image.src = src; }
    draw(c, x, y, p, moving, hasAction, mountMode) {
        const pose = playerPosture(p, moving, hasAction, mountMode);
        if (!pose || !this.image.complete || this.image.naturalWidth !== 64 || this.image.naturalHeight !== 160)
            return null;
        c.drawImage(this.image, pose.column * 32, pose.row * 40, 32, 40, Math.round(x) - 16, Math.round(y) - 38, 32, 40);
        return pose;
    }
}
