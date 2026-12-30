const cardinalRows = { down: 0, left: 1, right: 2, up: 3 };
const diagonalRows = { down_right: 0, down_left: 1, up_right: 2, up_left: 3 };
export function isPlayerFacing(facing) {
    return typeof facing === "string" && (Object.prototype.hasOwnProperty.call(cardinalRows, facing) || Object.prototype.hasOwnProperty.call(diagonalRows, facing));
}
export function isDiagonalFacing(facing) { return Object.prototype.hasOwnProperty.call(diagonalRows, facing); }
const T = 0.41421356, D = Math.SQRT1_2;
export function playerFacing(dx, dy) {
    const x = Number.isFinite(dx) ? dx : 0, y = Number.isFinite(dy) ? dy : 0, a = Math.abs(x), b = Math.abs(y);
    if (a === 0 && b === 0)
        return "down";
    if (a < b * T)
        return y < 0 ? "up" : "down";
    if (b < a * T)
        return x < 0 ? "left" : "right";
    return y < 0 ? (x < 0 ? "up_left" : "up_right") : (x < 0 ? "down_left" : "down_right");
}
export function facingVector(facing) {
    switch (facing) {
        case "left": return { dx: -1, dy: 0 };
        case "right": return { dx: 1, dy: 0 };
        case "up": return { dx: 0, dy: -1 };
        case "down_right": return { dx: D, dy: D };
        case "down_left": return { dx: -D, dy: D };
        case "up_right": return { dx: D, dy: -D };
        case "up_left": return { dx: -D, dy: -D };
        default: return { dx: 0, dy: 1 };
    }
}
/** A true same-identity cardinal fallback where no diagonal composite exists.
 * Diagonals are equidistant from two cardinal poses; choose vertical
 * consistently rather than showing a different identity or invented art. */
export function cardinalFacing(facing) {
    if (isDiagonalFacing(facing))
        return facing.startsWith("up_") ? "up" : "down";
    return Object.prototype.hasOwnProperty.call(cardinalRows, facing) ? facing : "down";
}
export function playerRow(facing) {
    return isDiagonalFacing(facing) ? diagonalRows[facing] : cardinalRows[cardinalFacing(facing)];
}
export function effectFacing(e, fallback = "down") {
    if (isPlayerFacing(e.facing))
        return e.facing;
    return e.tx === e.x && e.ty === e.y ? fallback : playerFacing(e.tx - e.x, e.ty - e.y);
}
