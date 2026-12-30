const MASK_PAD = 64; // <= existing 192px source record halo
const INF = 1e6;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
export const HABITAT_MASK = { step: 4, inner: 23, outer: 23, roughness: 12, opacity: .86, salt: 17 };
export const EARTH_MASK = { step: 2, inner: 8, outer: 8, roughness: 4, opacity: .92, salt: 29 };
export const ROAD_SHOULDER_MASK = { step: 2, inner: 4, outer: 12, roughness: 4, opacity: .86, salt: 37 };
export const ROAD_CORE_MASK = { step: 2, inner: 5, outer: 4, roughness: 3, opacity: 1, salt: 41 };
function hash(x, y, s) {
    let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
/** Global signed-coordinate lattice: no chunk/random/camera dependence. */
export function terrainNoise(x, y, scale, salt) {
    const ix = Math.floor(x / scale), iy = Math.floor(y / scale);
    const fx = smooth(x / scale - ix), fy = smooth(y / scale - iy);
    return lerp(lerp(hash(ix, iy, salt), hash(ix + 1, iy, salt), fx), lerp(hash(ix, iy + 1, salt), hash(ix + 1, iy + 1, salt), fx), fy);
}
function grid(rect, origin, step, pad = 0) {
    // Rect input is chunk bounds [left,top,right,bottom], not dimensions.
    const x = Math.floor((rect[0] + origin[0] - pad) / step) * step;
    const y = Math.floor((rect[1] + origin[1] - pad) / step) * step;
    const r = Math.ceil((rect[2] + origin[0] + pad) / step) * step;
    const b = Math.ceil((rect[3] + origin[1] + pad) / step) * step;
    return { x, y, width: Math.max(0, (r - x) / step), height: Math.max(0, (b - y) / step), step };
}
function contains(poly, x, y) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const [xi, yi] = poly[i], [xj, yj] = poly[j];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi)
            inside = !inside;
    }
    return inside;
}
/** Exact union occupancy on the padded global sample grid. Adjacent road
 * rectangles and same-material polygons don't get independent inner borders. */
function occupancy(shapes, origin, g) {
    const data = new Uint8Array(g.width * g.height);
    let count = 0;
    for (const shape of shapes) {
        const [x, y, w, h] = shape.bounds;
        if (!(w > 0 && h > 0))
            continue;
        const left = x + origin[0], top = y + origin[1], right = left + w, bottom = top + h;
        const l = Math.max(0, Math.ceil((left - g.x) / g.step - .5)), r = Math.min(g.width, Math.ceil((right - g.x) / g.step - .5));
        const t = Math.max(0, Math.ceil((top - g.y) / g.step - .5)), b = Math.min(g.height, Math.ceil((bottom - g.y) / g.step - .5));
        if (l >= r || t >= b)
            continue;
        const poly = shape.outline?.length && shape.outline.length >= 3 ? shape.outline : undefined;
        for (let iy = t; iy < b; iy++) {
            const wy = g.y + (iy + .5) * g.step - origin[1], off = iy * g.width;
            for (let ix = l; ix < r; ix++) {
                const k = off + ix;
                if (data[k])
                    continue;
                if (!poly || contains(poly, g.x + (ix + .5) * g.step - origin[0], wy)) {
                    data[k] = 1;
                    count++;
                }
            }
        }
    }
    return count ? data : null;
}
/** Two-pass chamfer distance gives stable near-boundary distances. The
 * padding exceeds every alpha reach, so unseen remote geometry cannot alter
 * a chunk's visible blend. Both diagonal and axial distances are considered. */
function distanceTo(data, w, h, target) {
    const d = new Float32Array(data.length);
    for (let i = 0; i < data.length; i++)
        d[i] = data[i] === target ? 0 : INF;
    const diagonal = Math.SQRT2;
    for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
            const i = y * w + x;
            if (x > 0)
                d[i] = Math.min(d[i], d[i - 1] + 1);
            if (y > 0) {
                d[i] = Math.min(d[i], d[i - w] + 1);
                if (x > 0)
                    d[i] = Math.min(d[i], d[i - w - 1] + diagonal);
                if (x + 1 < w)
                    d[i] = Math.min(d[i], d[i - w + 1] + diagonal);
            }
        }
    for (let y = h - 1; y >= 0; y--)
        for (let x = w - 1; x >= 0; x--) {
            const i = y * w + x;
            if (x + 1 < w)
                d[i] = Math.min(d[i], d[i + 1] + 1);
            if (y + 1 < h) {
                d[i] = Math.min(d[i], d[i + w] + 1);
                if (x > 0)
                    d[i] = Math.min(d[i], d[i + w - 1] + diagonal);
                if (x + 1 < w)
                    d[i] = Math.min(d[i], d[i + w + 1] + diagonal);
            }
        }
    return d;
}
/** Coverage independent of visible chunk subdivision. Alpha only, no color
 * pixels drawn procedurally. Material art comes exclusively from PNGs. */
export function terrainMask(rect, origin, shapes, style) {
    if (!shapes.length)
        return null;
    const pad = Math.max(style.outer, style.inner) + style.roughness + style.step * 2;
    if (pad >= MASK_PAD)
        throw Error("Terrain blend exceeds mask padding");
    // A material patch may occupy only a small fraction of a chunk. Restrict
    // output to its bounded possible alpha envelope, retaining sufficient halo
    // around that output to preserve the exact same union-distance samples.
    const reach = style.outer + style.roughness + style.step * 2;
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const shape of shapes) {
        const [x, y, w, h] = shape.bounds;
        if (x + w + reach < rect[0] || x - reach > rect[2] || y + h + reach < rect[1] || y - reach > rect[3])
            continue;
        x0 = Math.min(x0, x - reach);
        y0 = Math.min(y0, y - reach);
        x1 = Math.max(x1, x + w + reach);
        y1 = Math.max(y1, y + h + reach);
    }
    const output = [Math.max(rect[0], x0), Math.max(rect[1], y0), Math.min(rect[2], x1), Math.min(rect[3], y1)];
    if (output[0] >= output[2] || output[1] >= output[3])
        return null;
    const work = grid(output, origin, style.step, pad);
    const occupied = occupancy(shapes, origin, work);
    if (!occupied)
        return null;
    const inside = distanceTo(occupied, work.width, work.height, 0);
    const outside = distanceTo(occupied, work.width, work.height, 1);
    const g = grid(output, origin, style.step);
    const alpha = new Uint8ClampedArray(g.width * g.height);
    const ox = (g.x - work.x) / style.step, oy = (g.y - work.y) / style.step;
    let visible = false;
    for (let y = 0; y < g.height; y++)
        for (let x = 0; x < g.width; x++) {
            const i = (y + oy) * work.width + x + ox;
            const signed = (occupied[i] ? inside[i] - .5 : -(outside[i] - .5)) * style.step;
            // Only true transitional samples need noise. Saturated interiors and
            // far exterior cannot be changed by the bounded perturbation. This avoids
            // expensive hash work across most of a resident chunk.
            let a = 0;
            if (signed >= style.inner + style.roughness)
                a = Math.round(style.opacity * 255);
            else if (signed > -style.outer - style.roughness) {
                const wx = g.x + (x + .5) * g.step, wy = g.y + (y + .5) * g.step;
                const edge = (terrainNoise(wx, wy, 31, style.salt) * .72 + terrainNoise(wx, wy, 9, style.salt + 1) * .28 - .5) * 2 * style.roughness;
                const v = smooth((signed + edge + style.outer) / (style.outer + style.inner));
                a = Math.round(Math.round(v * 15) / 15 * style.opacity * 255);
            }
            alpha[y * g.width + x] = a;
            if (a)
                visible = true;
        }
    return visible ? { ...g, alpha } : null;
}
export function baseGrassMask(rect, origin) {
    const g = grid(rect, origin, 4), alpha = new Uint8ClampedArray(g.width * g.height);
    for (let y = 0; y < g.height; y++)
        for (let x = 0; x < g.width; x++) {
            const wx = g.x + (x + .5) * g.step, wy = g.y + (y + .5) * g.step;
            const n = terrainNoise(wx, wy, 118, 71) * .71 + terrainNoise(wx, wy, 42, 72) * .29;
            alpha[y * g.width + x] = Math.round(Math.round(smooth((n - .21) / .61) * 10) / 10 * 154);
        }
    return { ...g, alpha };
}
/** Road ends touching the real owner boundary must not fade at a continuous
 * world seam. Extend only mask coverage, never the actual saved path rect. */
export function extendRoadShape(shape, width, height) {
    const [x, y, w, h] = shape.bounds;
    // Authored town seam approach ends at width-5 (player footprint
    // clearance), while the opposite owner's lane begins at x=0.
    const clearance = 6;
    const l = x <= clearance ? x - MASK_PAD : x, t = y <= clearance ? y - MASK_PAD : y;
    const r = x + w >= width - clearance ? x + w + MASK_PAD : x + w, b = y + h >= height - clearance ? y + h + MASK_PAD : y + h;
    return { bounds: [l, t, r - l, b - t] };
}
export class TerrainLayerPainter {
    layer;
    mask;
    /** Reuse at most two small temporary canvases; the sole retained ground
     * memory is the existing resident chunk cache. */
    draw(c, img, repeatPx, rect, origin, mask) {
        if (!mask || !img.complete || !img.naturalWidth)
            return;
        const [l, t, r, b] = rect;
        const canvas = this.layer ?? (this.layer = document.createElement("canvas"));
        const mc = this.mask ?? (this.mask = document.createElement("canvas"));
        if (canvas.width !== r - l)
            canvas.width = r - l;
        if (canvas.height !== b - t)
            canvas.height = b - t;
        if (mc.width !== mask.width)
            mc.width = mask.width;
        if (mc.height !== mask.height)
            mc.height = mask.height;
        const lc = canvas.getContext("2d"), ac = mc.getContext("2d");
        lc.setTransform(1, 0, 0, 1, 0, 0);
        lc.clearRect(0, 0, canvas.width, canvas.height);
        lc.imageSmoothingEnabled = false;
        lc.setTransform(1, 0, 0, 1, -l, -t);
        const pat = lc.createPattern(img, "repeat");
        if (!pat)
            return;
        pat.setTransform(new DOMMatrix().translate(-origin[0], -origin[1]).scale(repeatPx / img.naturalWidth, repeatPx / img.naturalHeight));
        // Outside the restricted alpha envelope the scratch layer remains
        // transparent. This saves painting irrelevant texture pixels.
        const ml = mask.x - origin[0], mt = mask.y - origin[1];
        lc.fillStyle = pat;
        lc.fillRect(ml, mt, mask.width * mask.step, mask.height * mask.step);
        const rgba = new Uint8ClampedArray(mask.alpha.length * 4);
        for (let i = 0; i < mask.alpha.length; i++)
            rgba[i * 4 + 3] = mask.alpha[i];
        ac.putImageData(new ImageData(rgba, mask.width, mask.height), 0, 0);
        lc.setTransform(1, 0, 0, 1, 0, 0);
        lc.globalCompositeOperation = "destination-in";
        lc.drawImage(mc, mask.x - origin[0] - l, mask.y - origin[1] - t, mask.width * mask.step, mask.height * mask.step);
        lc.globalCompositeOperation = "source-over";
        c.drawImage(canvas, l, t);
    }
}
