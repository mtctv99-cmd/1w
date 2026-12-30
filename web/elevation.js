export const TERRAIN_Z_SCALE = .5;
const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
export function heightAt(s, x, y) {
    const u = clamp(x / s.spacing_px, 0, s.columns - 1), v = clamp(y / s.spacing_px, 0, s.rows - 1);
    const i = Math.min(Math.floor(u), s.columns - 2), j = Math.min(Math.floor(v), s.rows - 2), a = u - i, b = v - j;
    const at = (xx, yy) => s.heights_px[yy * s.columns + xx];
    return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b;
}
function inside(p, outline) {
    let result = false;
    for (let i = 0; i < outline.length; i++) {
        const [ax, ay] = outline[i], [bx, by] = outline[(i + 1) % outline.length];
        if ((ay > p[1]) !== (by > p[1]) && p[0] < (bx - ax) * (p[1] - ay) / (by - ay) + ax)
            result = !result;
    }
    return result;
}
export function surfaceAt(s, x, y) {
    const water = s.water?.find(w => inside([x, y], w.outline));
    return water?.level_px ?? heightAt(s, x, y);
}
export function projectY(s, x, y) { return y - TERRAIN_Z_SCALE * surfaceAt(s, x, y); }
/** Invert only a supported projected zone column. No pointer may select
 * an invisible logical tile in the gap beyond a projected map boundary. */
export function unprojectY(s, x, y) {
    let a = 0, b = (s.rows - 1) * s.spacing_px;
    if (y < projectY(s, x, a) || y > projectY(s, x, b))
        return null;
    for (let i = 0; i < 24; i++) {
        const m = (a + b) / 2;
        if (projectY(s, x, m) < y)
            a = m;
        else
            b = m;
    }
    return (a + b) / 2;
}
function columnWater(s, x) {
    const result = [];
    for (const w of s.water ?? []) {
        const ys = [];
        for (let i = 0; i < w.outline.length; i++) {
            const [ax, ay] = w.outline[i], [bx, by] = w.outline[(i + 1) % w.outline.length];
            if ((ax > x) !== (bx > x))
                ys.push(ay + (by - ay) * (x - ax) / (bx - ax));
        }
        ys.sort((a, b) => a - b);
        for (let i = 0; i + 1 < ys.length; i += 2)
            result.push({ low: ys[i], high: ys[i + 1], level: w.level_px });
    }
    return result;
}
export function projectedBounds(s, rect) {
    const [l, t, r, b] = rect;
    let top = Infinity, bottom = -Infinity;
    for (let x = l + .5; x < r; x++) {
        top = Math.min(top, Math.ceil(projectY(s, x, t) - .5));
        bottom = Math.max(bottom, Math.ceil(projectY(s, x, b) - .5));
    }
    return { top, height: bottom - top };
}
/** Reproject existing lossless ground artwork using deterministic nearest
 * neighbour texels; not new procedural terrain art.  Adjacent chunks own
 * disjoint half-open projected pixel centres even on the same row boundary. */
export function warpPixels(s, rect, src) {
    const [l, t, r, b] = rect, w = r - l, h = b - t;
    if (w <= 0 || h <= 0 || src.length !== w * h * 4)
        throw Error("invalid ground pixels");
    let top = Infinity, bottom = -Infinity;
    const edges = [];
    for (let sx = 0; sx < w; sx++) {
        const x = l + sx + .5, rows = new Float32Array(h + 1), shade = new Float32Array(h), water = columnWater(s, x);
        for (let sy = 0; sy <= h; sy++) {
            const y = t + sy, wet = water.find(w => y >= w.low && y < w.high);
            rows[sy] = y - TERRAIN_Z_SCALE * (wet?.level ?? heightAt(s, x, y));
            if (sy < h) {
                // Gentle directional illumination from the actual local relief normal.
                // Flat land is identical; water retains the original generated texture.
                const rise = wet ? 0 : (heightAt(s, x - 4, y - 4) - heightAt(s, x + 4, y + 4)) / Math.hypot(8, 8);
                shade[sy] = 1 + clamp(rise * .14, -.10, .10);
            }
            if (sy && rows[sy] < rows[sy - 1] - .0001)
                throw Error("nonmonotone terrain projection");
        }
        const first = Math.ceil(rows[0] - .5), last = Math.ceil(rows[h] - .5);
        top = Math.min(top, first);
        bottom = Math.max(bottom, last);
        edges.push({ first, last, rows, shade });
    }
    const outH = bottom - top, out = new Uint8ClampedArray(w * outH * 4);
    for (let sx = 0; sx < w; sx++) {
        const { first, last, rows, shade } = edges[sx];
        let sy = 0;
        for (let y = first; y < last; y++) {
            while (sy + 1 < h && y + .5 >= rows[sy + 1])
                sy++;
            const from = (sy * w + sx) * 4, to = ((y - top) * w + sx) * 4;
            out[to] = src[from] * shade[sy];
            out[to + 1] = src[from + 1] * shade[sy];
            out[to + 2] = src[from + 2] * shade[sy];
            out[to + 3] = src[from + 3];
        }
    }
    return { top, width: w, height: outH, rgba: out };
}
