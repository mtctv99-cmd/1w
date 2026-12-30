import { TerrainLayerPainter, terrainMask, baseGrassMask, extendRoadShape, HABITAT_MASK, EARTH_MASK, ROAD_SHOULDER_MASK, ROAD_CORE_MASK, terrainNoise } from "./natural-terrain.js";
/** Shared static exterior compositor. Browser live fallback and build-time
 * rasterization use the exact same art, masks, geometry and layer ordering. */
const townTerrainFiles = {
    grass: "grass",
    earth: "dirt",
    stone: "cobble",
    water: "water",
    rock: "rock",
    bank: "riverbank",
    falls: "waterfall",
    naturalGrass: "natural-grass",
    naturalMeadow: "natural-meadow",
    naturalForest: "natural-forest",
    naturalEarth: "natural-earth",
};
const villageSurfaceFiles = {
    rice: "village-rice", vegetables: "village-vegetables", herbs: "village-herbs",
    orchard: "village-orchard-soil", bridge: "village-bridge"
};
export { townTerrainFiles, villageSurfaceFiles };
export const outdoorAssetFiles = {
    ...Object.fromEntries(Object.entries(townTerrainFiles).map(([k, n]) => [k, "terrain/" + n + ".png"])),
    ...Object.fromEntries(Object.entries(villageSurfaceFiles).map(([k, n]) => ["village:" + k, "village/" + n + ".png"])),
    "field:rocky_ground": "biome/scree.png",
    "field:riparian_grass": "biome/forest-edge.png",
};
const naturalTerrainPainter = new TerrainLayerPainter();
export function drawStaticOutdoorGround(bc, chunk, zone, origin, assets) {
    const townTerrain = assets;
    const villageSurface = (key) => assets["village:" + key];
    const fieldSurfaceImage = (key) => assets["field:" + key];
    const world = { width: zone.width_px, height: zone.height_px, design: zone.design };
    const paths = chunk.records.filter(r => r.category === "paths").sort((a, b) => a.source_ordinal - b.source_ordinal).map(r => ({ ...r.data, sourceOrdinal: r.source_ordinal }));
    function isVillageSurface(key) {
        return Object.prototype.hasOwnProperty.call(villageSurfaceFiles, key);
    }
    function villagePatch(c, lot) {
        if (!lot.surface || !isVillageSurface(lot.surface))
            return;
        const im = villageSurface(lot.surface);
        if (!im?.complete || !im.naturalWidth)
            return;
        const [x, y, w, h] = lot.bounds;
        c.save();
        c.beginPath();
        groundMask(c, { x, y, w, h, kind: lot.kind }, 3);
        c.clip();
        // Crop plots are real generated tiles, placed inside the authoritative lot.
        // Preserve the pixel asset aspect ratio and clip overflow to the lot.
        const scale = Math.max(w / im.naturalWidth, h / im.naturalHeight);
        const dw = Math.ceil(im.naturalWidth * scale), dh = Math.ceil(im.naturalHeight * scale);
        c.drawImage(im, Math.round(x + (w - dw) / 2), Math.round(y + (h - dh) / 2), dw, dh);
        c.restore();
    }
    function terrainPattern(c, key, size = 64, origin = [0, 0]) {
        const im = townTerrain[key];
        const pattern = c.createPattern(im, "repeat");
        if (pattern)
            pattern.setTransform(new DOMMatrix().translate(-origin[0], -origin[1]).scale(size / im.naturalWidth, size / im.naturalHeight));
        return pattern;
    }
    function terrainFoot(c, key, x, y, w, mirror = false) {
        const im = townTerrain[key];
        const h = Math.round(w * im.naturalHeight / im.naturalWidth);
        c.save();
        c.translate(Math.round(x), Math.round(y));
        if (mirror)
            c.scale(-1, 1);
        c.drawImage(im, -Math.round(w / 2), -h, w, h);
        c.restore();
    }
    function groundMask(c, r, salt, pad = 0) {
        // Combine many soft stepped outline segments into one Canvas clip mask; the
        // actual stone/soil color and detail are generated repeating PNG textures.
        const left = Math.round(r.x - pad), top = Math.round(r.y - pad);
        const w = Math.round(r.w + pad * 2), h = Math.round(r.h + pad * 2);
        const clipRadius = Math.min(9, Math.floor(Math.min(w, h) / 4));
        for (let row = 0; row < h; row += 4) {
            const taper = Math.max(0, clipRadius - Math.min(row, h - row - 1));
            const step = Math.floor((top + row) / 4) + salt;
            const sl = ((step * 7) & 3) - 1;
            const sr = ((step * 11 + 3) & 3) - 1;
            const l = left + taper + sl, r = left + w - taper - sr;
            if (r > l)
                c.rect(l, top + row, r - l, Math.min(4, h - row));
        }
    }
    function texturedGround(c, texture, areas, pad = 0) {
        if (!texture || !areas.length)
            return;
        c.save();
        c.beginPath();
        areas.forEach((area, i) => groundMask(c, area, (area.sourceOrdinal ?? i) * 11, pad));
        c.clip();
        c.fillStyle = texture;
        for (const a of areas)
            c.fillRect(a.x - pad, a.y - pad, a.w + 2 * pad, a.h + 2 * pad);
        c.restore();
    }
    const surfaceOrder = ["meadow", "riparian_grass", "forest_floor", "rocky_ground", "shrine_ground", "packed_earth", "stone_wear"];
    function naturalSurfaceArt(surface) {
        switch (surface) {
            case "meadow": return { image: townTerrain.naturalMeadow, repeat: 128, opacity: .72 };
            case "forest_floor": return { image: townTerrain.naturalForest, repeat: 128, opacity: .92 };
            case "rocky_ground": return { image: fieldSurfaceImage("rocky_ground"), repeat: 64, opacity: .74 };
            case "riparian_grass": return { image: townTerrain.naturalMeadow, repeat: 128, opacity: .78 };
            case "shrine_ground": return { image: townTerrain.naturalEarth, repeat: 128, opacity: .68 };
            case "packed_earth": return { image: townTerrain.naturalEarth, repeat: 128, opacity: .84 };
            case "stone_wear": return { image: townTerrain.stone, repeat: 64, opacity: .76 };
            default: return null;
        }
    }
    function drawOutdoorTerrain() {
        const grass = terrainPattern(bc, "naturalGrass", 128, origin);
        const earth = terrainPattern(bc, "naturalEarth", 128, origin);
        const stone = terrainPattern(bc, "stone", 64, origin);
        const water = terrainPattern(bc, "water", 64, origin);
        if (!grass || !earth || !stone || !water)
            return;
        const rect = chunk.bounds_px;
        bc.fillStyle = grass;
        bc.fillRect(rect[0], rect[1], rect[2] - rect[0], rect[3] - rect[1]);
        // Broad natural variation using two actual generated grass PNGs. Global
        // coordinates mean neighboring owners/chunks never restart texture phase.
        naturalTerrainPainter.draw(bc, townTerrain.naturalMeadow, 128, rect, origin, baseGrassMask(rect, origin));
        // Same material polygons are unioned before feathering; authored bounds and
        // outlines remain intact, no visual coverage affects simulation/collision.
        const groups = new Map();
        for (const record of chunk.records)
            if (record.category === "field_habitats" || record.category === "ground_patches") {
                const h = record.data;
                if (!surfaceOrder.includes(h.surface))
                    continue;
                const shapes = groups.get(h.surface) ?? [];
                shapes.push({ bounds: h.bounds, outline: h.surface_outline });
                groups.set(h.surface, shapes);
            }
        for (const surface of surfaceOrder) {
            const shapes = groups.get(surface), art = naturalSurfaceArt(surface);
            if (!shapes?.length || !art || !art.image.complete || !art.image.naturalWidth)
                continue;
            naturalTerrainPainter.draw(bc, art.image, art.repeat, rect, origin, terrainMask(rect, origin, shapes, { ...HABITAT_MASK, opacity: art.opacity, salt: 17 + surfaceOrder.indexOf(surface) * 11 }));
        }
        // Functional lots remain authored and crop tiles retain the cultivated
        // geometry. Non-crop surfaces use a smaller rough natural transition.
        for (const lot of chunk.records.filter(r => r.category === "lots").sort((a, b) => a.source_ordinal - b.source_ordinal).map(r => r.data)) {
            if (!lot.surface)
                continue;
            const [x, y, w, h] = lot.bounds, shape = { bounds: lot.bounds };
            if (isVillageSurface(lot.surface)) {
                naturalTerrainPainter.draw(bc, townTerrain.naturalEarth, 128, rect, origin, terrainMask(rect, origin, [shape], EARTH_MASK));
                villagePatch(bc, lot);
            }
            else {
                const natural = naturalSurfaceArt(lot.surface);
                if (natural) {
                    naturalTerrainPainter.draw(bc, natural.image, natural.repeat, rect, origin, terrainMask(rect, origin, [shape], { ...HABITAT_MASK, opacity: natural.opacity }));
                }
                else if (lot.surface !== "grass" && townTerrain[lot.surface]) {
                    const key = lot.surface === "earth" ? "naturalEarth" : lot.surface;
                    naturalTerrainPainter.draw(bc, townTerrain[key], key === "naturalEarth" ? 128 : 64, rect, origin, terrainMask(rect, origin, [shape], EARTH_MASK));
                }
            }
        }
        // Damp grass close to the true water boundary. The river itself and bridges
        // are still drawn from exact Rust-authored geometry, never the alpha mask.
        const river = chunk.river;
        if (river.width > 0) {
            const shore = [
                { bounds: [river.x - 17, 0, 17, world.height] },
                { bounds: [river.x + river.width, 0, 17, world.height] },
            ];
            naturalTerrainPainter.draw(bc, townTerrain.naturalMeadow, 128, rect, origin, terrainMask(rect, origin, shore, { ...EARTH_MASK, inner: 5, outer: 9, roughness: 4, opacity: .76, salt: 61 }));
        }
        // Union connected authored trail rectangles, rather than displaying the
        // rectangle boundary of every segment. Neighboring owner seam ends are
        // padded only in the mask (not walkability/navigation).
        const road = (p) => extendRoadShape({ bounds: [p.x, p.y, p.w, p.h] }, world.width, world.height);
        const paved = paths.filter(p => p.kind !== "dirt").map(road), dirt = paths.filter(p => p.kind === "dirt").map(road);
        const all = [...paved, ...dirt];
        naturalTerrainPainter.draw(bc, townTerrain.naturalEarth, 128, rect, origin, terrainMask(rect, origin, all, ROAD_SHOULDER_MASK));
        naturalTerrainPainter.draw(bc, townTerrain.naturalEarth, 128, rect, origin, terrainMask(rect, origin, dirt, ROAD_CORE_MASK));
        naturalTerrainPainter.draw(bc, townTerrain.stone, 64, rect, origin, terrainMask(rect, origin, paved, ROAD_CORE_MASK));
        // The exact authoritative water polygon, same generated water texture.
        // Water level in elevation projection is a flat authored surface.
        for (const w of zone.elevation?.water ?? []) {
            const outline = () => { w.outline.forEach(([px, py], i) => i ? bc.lineTo(px, py) : bc.moveTo(px, py)); bc.closePath(); };
            // Actual generated earth and bank sprites only on the dry side of
            // the authoritative lake outline. No altered water or walk collision.
            bc.save();
            bc.beginPath();
            bc.rect(0, 0, world.width, world.height);
            outline();
            bc.clip("evenodd");
            bc.beginPath();
            outline();
            bc.strokeStyle = earth;
            bc.lineWidth = 16;
            bc.lineJoin = "round";
            bc.stroke();
            const bank = townTerrain.bank, area = w.outline.reduce((sum, a, i) => { const b = w.outline[(i + 1) % w.outline.length]; return sum + a[0] * b[1] - a[1] * b[0]; }, 0);
            if (bank?.complete && bank.naturalWidth)
                for (let i = 0; i < w.outline.length; i++) {
                    const a = w.outline[i], b = w.outline[(i + 1) % w.outline.length], dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
                    const n = Math.max(1, Math.round(len / 24)), outX = Math.sign(area) * dy / len, outY = -Math.sign(area) * dx / len;
                    for (let j = 0; j < n; j++) {
                        const t = (j + .5) / n, x = a[0] + dx * t, y = a[1] + dy * t;
                        if (x < chunk.bounds_px[0] - 26 || x > chunk.bounds_px[2] + 26 || y < chunk.bounds_px[1] - 26 || y > chunk.bounds_px[3] + 26)
                            continue;
                        const width = 14 + Math.round(terrainNoise(x + origin[0], y + origin[1], 47, 137) * 4), height = Math.round(width * bank.naturalHeight / bank.naturalWidth);
                        bc.save();
                        bc.translate(x + outX * 2, y + outY * 2);
                        bc.rotate(Math.atan2(outY, outX));
                        bc.drawImage(bank, -width * .28, -height / 2, width, height);
                        bc.restore();
                    }
                }
            bc.restore();
            bc.save();
            bc.beginPath();
            outline();
            bc.fillStyle = water;
            bc.fill();
            bc.restore();
        }
        const { x, width, bridges } = chunk.river;
        // Shore overlays stay close to the true river footprint. Draw over
        // land/paths first, then restore the exact open surface at both bridges.
        if (width > 0 && x + width + 52 >= chunk.bounds_px[0] && x - 52 <= chunk.bounds_px[2]) {
            bc.fillStyle = water;
            bc.fillRect(x, 0, width, world.height);
            bc.save();
            bc.beginPath();
            bc.rect(x - 5, 0, width + 10, world.height);
            bc.clip();
            const step = 34;
            const first = Math.floor((chunk.bounds_px[1] + origin[1] - 68) / step) * step;
            for (let gy = first; gy <= chunk.bounds_px[3] + origin[1] + 68; gy += step) {
                const y = gy - origin[1] + Math.round((terrainNoise(gy, origin[0], 39, 81) - .5) * 8);
                if (y < -12 || y > world.height + 58 || bridges.some(([lo, hi]) => y > lo - 8 && y - 52 < hi + 9))
                    continue;
                const offset = Math.round(terrainNoise(gy, origin[0], 23, 82) * 3);
                const leftW = 20 + Math.round(terrainNoise(gy, origin[0], 41, 83) * 8);
                const rightW = 20 + Math.round(terrainNoise(gy, origin[0], 41, 84) * 8);
                terrainFoot(bc, "bank", x + offset, y, leftW, true);
                terrainFoot(bc, "bank", x + width - offset, y + 7, rightW);
            }
            // Waterfall artwork is clipped to the collision river. Its position and
            // footprint come from the authored terrain feature rather than magic y.
            const source = world.design?.terrain?.river_source;
            if (source) {
                const [sx, sy, sw, sh] = source.bounds;
                bc.save();
                bc.beginPath();
                bc.rect(sx, sy, sw, sh);
                bc.clip();
                for (const [dx, dy, w, mirror] of [[.1, .35, 42, true], [.9, .5, 44, false], [.1, .83, 41, true], [.9, .95, 40, false]])
                    terrainFoot(bc, "rock", sx + sw * dx, sy + sh * dy, w, mirror);
                terrainFoot(bc, "falls", sx + sw / 2, sy + sh, Math.min(sw, 79));
                bc.restore();
            }
            bc.restore();
        }
        for (const [start, end] of bridges) {
            if (end + 32 < chunk.bounds_px[1] || start - 32 > chunk.bounds_px[3] || x + width + 40 < chunk.bounds_px[0] || x - 40 > chunk.bounds_px[2])
                continue;
            // The tile surface marks precisely the authoritative bridge lane.
            const bridge = { x: x - 9, y: start, w: width + 18, h: end - start, kind: "stone" };
            texturedGround(bc, earth, [bridge], 3);
            texturedGround(bc, stone, [bridge]);
            const deck = villageSurface("bridge");
            if (deck?.complete && deck.naturalWidth) {
                bc.save();
                bc.beginPath();
                bc.rect(bridge.x, start, bridge.w, end - start);
                bc.clip();
                // Preserve the generated rail height at both edges and expand only
                // the horizontal open deck to fill the actual collision corridor.
                const sh = deck.naturalHeight, rail = Math.min(11, Math.floor(sh / 3)), rim = 8;
                bc.drawImage(deck, 0, 0, deck.naturalWidth, rail, bridge.x, start, bridge.w, rim);
                bc.drawImage(deck, 0, rail, deck.naturalWidth, sh - rail * 2, bridge.x, start + rim, bridge.w, end - start - rim * 2);
                bc.drawImage(deck, 0, sh - rail, deck.naturalWidth, rail, bridge.x, end - rim, bridge.w, rim);
                bc.restore();
            }
            // Generated stone abutments on each outer corner, not inside the route.
            for (const cx of [x - 4, x + width + 4]) {
                terrainFoot(bc, "rock", cx, start + 3, 19, cx > x);
                terrainFoot(bc, "rock", cx, end + 7, 19, cx < x);
            }
        }
    }
    drawOutdoorTerrain();
}
