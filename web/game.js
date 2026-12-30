import { projectY, unprojectY, warpPixels, TERRAIN_Z_SCALE } from "./elevation.js";
import { SkillCooldown } from "./skill-cooldown.js";
import { FloatingJoystick, inMovementQuarter } from "./floating-joystick.js";
import { playerPosture } from "./player-posture.js";
import { AppearanceLibrary, appearanceWalk, appearanceAge, appearanceSex } from "./appearance.js";
import { BoarAnimationArt } from "./boar-animation.js";
import { poiActionAvailable, resourceCapacityBlock } from "./interaction-hud.js";
import { DashGesture } from "./dash-gesture.js";
import { minimapProjection, miniPoint, inMiniView, minimapArrow, visibleMiniSeams } from "./minimap.js";
import { mountPose, drawMountFrame } from "./mount-animation.js";
import { QuickTap } from "./quick-tap.js";
import { AimGesture, castAimMode, isCastSlot, eligibleIds, nearestSelectable, autoAim, direction, previewGeometry, inBox } from "./combat-aim.js";
import { GroundRasterStream, groundRenderPolicy } from "./ground-raster-stream.js";
import { drawStaticOutdoorGround, outdoorAssetFiles } from "./outdoor-ground.js";
import { localGroundTarget, renderedGround, describeLoot, describeCorpse, lootAsset, potentialLabels, storageNames, canAllocate, groundActionBlock, equipBlock, craftBlock, } from "./combat-loot-ui.js";
import { visibleSceneNpcs, currentSceneNpc } from "./npc-scenes.js";
import { WorldLighting, lightAt, formatWorldClock } from "./day-night.js";
import { cardinalFacing, effectFacing, facingVector, isDiagonalFacing, isPlayerFacing, playerRow } from "./player-direction.js";
import { SwordStrikeClock, DrawnStrikeDiagnostics, STRIKE_CELL, STRIKE_FEET } from "./player-strike-animation.js";
import { NpcAnimationLibrary, measuredNpcSpeed } from "./npc-animation.js";
import { PlaneStream, exteriorCameraY, planeRecords, globalChunkKey, originOf, isWalkSeamAnchor } from "./chunk-stream.js";
const uiSettingsKey = "1w-ui-settings-v1";
const uiDefaults = {
    showMinimapCoordinates: false,
    worldLabels: true,
    playerName: true,
    quickCast: true,
    keyboardAutoAim: false,
};
function loadUiSettings() {
    const settings = { ...uiDefaults };
    try {
        const raw = JSON.parse(localStorage.getItem(uiSettingsKey) || "null");
        if (raw && typeof raw === "object") {
            for (const key of Object.keys(settings)) {
                const value = raw[key];
                if (typeof value === "boolean")
                    settings[key] = value;
            }
        }
    }
    catch {
        // The game also runs with storage unavailable.
    }
    return settings;
}
const uiSettings = loadUiSettings();
const loadoutKey = "1w-mobile-loadout-v1";
const loadoutSlots = ["kick", "q", "e", "r", "x"];
const defaultLoadout = ["", "", "", ""];
function loadLoadout() {
    try {
        const saved = JSON.parse(localStorage.getItem(loadoutKey) || "null");
        if (Array.isArray(saved) && saved.length === 4 && saved.every(x => x === "" || loadoutSlots.includes(x)) && new Set(saved.filter(Boolean)).size === saved.filter(Boolean).length)
            return saved;
    }
    catch { }
    return [...defaultLoadout];
}
let mobileLoadout = loadLoadout();
function usableLoadout(id) {
    if (!id)
        return false;
    const row = currentTechnique(id);
    return !!row?.learned && row.available && !(id === "q" && isUnarmed());
}
function effectiveLoadout() {
    // Keep valid existing assignments. A learned weapon art can be temporarily
    // unavailable while unarmed; retain its saved preference while using a free
    // visible cell for another learned technique.
    const known = (id) => !!id && (state.player.learned_skills ?? []).includes(id);
    const previous = JSON.stringify(mobileLoadout);
    mobileLoadout = mobileLoadout.map(id => known(id) ? id : "");
    for (const id of loadoutSlots.filter(usableLoadout)) {
        if (mobileLoadout.includes(id))
            continue;
        const free = mobileLoadout.indexOf("");
        if (free >= 0)
            mobileLoadout[free] = id;
    }
    if (previous !== JSON.stringify(mobileLoadout))
        try {
            localStorage.setItem(loadoutKey, JSON.stringify(mobileLoadout));
        }
        catch { }
    const actual = mobileLoadout.map(id => usableLoadout(id) ? id : "");
    for (const id of loadoutSlots.filter(usableLoadout)) {
        const free = actual.indexOf("");
        if (free >= 0 && !actual.includes(id))
            actual[free] = id;
    }
    return actual;
}
function setLoadout(index, id) {
    if (id && !usableLoadout(id))
        return;
    cancelCombatAim();
    // Inline replacement offered only when all four usable slots are full.
    const actual = effectiveLoadout();
    if (index < 0 || index >= actual.length)
        return;
    const duplicate = id ? actual.indexOf(id) : -1;
    if (duplicate >= 0 && duplicate !== index)
        actual[duplicate] = actual[index];
    actual[index] = id;
    mobileLoadout = actual;
    try {
        localStorage.setItem(loadoutKey, JSON.stringify(mobileLoadout));
    }
    catch { }
    hotbarLegend = "";
    updateHotbar();
    refreshSkills();
}
const $ = (id) => document.getElementById(id);
const cv = $("game"), ctx = cv.getContext("2d");
const worldLighting = new WorldLighting();
const mini = $("mini"), mc = mini.getContext("2d");
const portrait = $("portrait"), pc = portrait.getContext("2d");
// Terrain canvases are allocated only for fetched, resident chunks.
const groundCache = new Map();
const projectedGround = new Map();
let projectionBudget = 1;
function clearProjected() { for (const p of projectedGround.values()) {
    p.canvas.width = 0;
    p.canvas.height = 0;
} projectedGround.clear(); }
function projectedChunk(chunk, ground, zone) {
    if (!zone.elevation)
        return { source: ground, top: chunk.bounds_px[1] };
    const k = chunkKey(chunk), bakedTop = groundRasters.projectedTop(k);
    if (bakedTop !== undefined && groundRasters.get(k) === ground) {
        const old = projectedGround.get(k);
        if (old) {
            old.canvas.width = 0;
            old.canvas.height = 0;
            projectedGround.delete(k);
        }
        return { source: ground, top: bakedTop };
    }
    ;
    const old = projectedGround.get(k);
    if (old?.source === ground)
        return { source: old.canvas, top: old.top };
    if (projectionBudget <= 0)
        return null;
    projectionBudget--;
    const [l, t, r, b] = chunk.bounds_px, w = r - l, h = b - t;
    const temp = document.createElement("canvas");
    temp.width = w;
    temp.height = h;
    const c = temp.getContext("2d", { willReadFrequently: true });
    c.imageSmoothingEnabled = false;
    c.drawImage(ground, 0, 0);
    const result = warpPixels(zone.elevation, chunk.bounds_px, c.getImageData(0, 0, w, h).data);
    temp.width = 0;
    temp.height = 0;
    const canvas = document.createElement("canvas");
    canvas.width = result.width;
    canvas.height = result.height;
    const image = new ImageData(result.width, result.height);
    image.data.set(result.rgba);
    canvas.getContext("2d").putImageData(image, 0, 0);
    if (old) {
        old.canvas.width = 0;
        old.canvas.height = 0;
    }
    projectedGround.set(k, { canvas, source: ground, top: result.top });
    return { source: canvas, top: result.top };
}
function elevationBytes() { return [...projectedGround.values()].reduce((n, a) => n + a.canvas.width * a.canvas.height * 4, 0); }
let groundBuildCount = 0, groundBuildLastMs = 0, groundBuildMaxMs = 0; // QA only
let exteriorLiveBuildBudget = 1; // degraded fallback: at most one heavy ground build per frame
const recentFrameMs = [];
let miniDirty = true;
const stream = new PlaneStream(new URL("chunks/", location.href), 24, 4, () => { miniDirty = true; });
// Optional derived raster cache uses the same actual chunk wanted set. It
// cannot alter Rust state or the authoritative chunk JSON.
const groundRasters = new GroundRasterStream(new URL("ground/", location.href), 24, 12 * 1024 * 1024, 3, () => { miniDirty = true; });
const chunkKey = globalChunkKey;
function releaseGround() { clearProjected(); for (const canvas of groundCache.values()) {
    canvas.width = 0;
    canvas.height = 0;
} groundCache.clear(); miniDirty = true; }
window.addEventListener("pagehide", () => groundRasters.clear());
const miniBase = document.createElement("canvas"), mbc = miniBase.getContext("2d");
const appearances = new AppearanceLibrary();
const mountShadows = { horse: new Image(), flying_sword: new Image() };
mountShadows.horse.src = "assets/mount-horse-shadow.png";
mountShadows.flying_sword.src = "assets/mount-flying-sword-shadow.png";
let shownAppearance = "", appearanceBlocked = false;
function confirmedPreset(s = state) { return s.appearance_catalog?.find(p => p.id === s.player.appearance?.preset_id); }
async function prepareAppearance(s) {
    const preset = confirmedPreset(s);
    if (!preset) {
        appearanceBlocked = true;
        throw Error("Diện mạo đã lưu không có trong danh mục.");
    }
    try {
        await appearances.load(preset, state?.player.appearance?.preset_id);
        appearanceBlocked = false;
    }
    catch (e) {
        appearanceBlocked = true;
        showToast("Không tải đủ ảnh diện mạo. Giữ nguyên bản lưu.");
        throw e;
    }
}
function refreshPortrait() {
    const preset = confirmedPreset(), images = preset && appearances.get(preset.id);
    if (!images || appearanceBlocked) {
        pc.clearRect(0, 0, portrait.width, portrait.height);
        delete portrait.dataset.appearance;
        shownAppearance = "";
        return;
    }
    if (shownAppearance === preset.id)
        return;
    pc.clearRect(0, 0, portrait.width, portrait.height);
    pc.imageSmoothingEnabled = false;
    pc.drawImage(images.portrait, 0, 0, portrait.width, portrait.height);
    portrait.dataset.appearance = preset.id;
    shownAppearance = preset.id;
}
const swordStrikeClock = new SwordStrikeClock();
const swordArcClock = new SwordStrikeClock();
let renderedSwordArc = null;
const blinkDrawnFrames = new Set();
const drawnStrikeDiagnostics = new DrawnStrikeDiagnostics();
let renderedStrike = null;
const artAssets = {};
const sceneAssetNames = new Set([
    "building-village-home-modest-proportional",
    "building-village-home-family-proportional",
    "building-village-herb-proportional",
    "building-village-forge-proportional",
    "building-village-tea-proportional",
    "building-village-shrine-proportional",
    "building-guest-nw-proportional",
    "building-waystation", "building-waystation-proportional", "building-guest-house-west-proportional", "prop-checkpoint-gate", "prop-checkpoint-gate-low", "prop-retaining-wall-h", "prop-retaining-wall-v", "prop-retaining-wall-h-short", "prop-retaining-wall-v-short", "prop-foothill-rock-outcrop",
    "building-tea",
    "building-herb",
    "building-forge",
    "building-home_a",
    "building-home_b",
    "building-shrine",
    "prop-meadow-clump",
    "prop-meadow-flower-patch",
    "prop-forest-mushrooms",
    "prop-forest-root-edge",
    "prop-forest-rock-cluster",
    "prop-forest-pine",
    "prop-forest-broadleaf",
    "prop-forest-pine-cluster",
    "prop-forest-tree-cluster",
    "prop-forest-boulder",
    "prop-forest-leaf-cover",
    "prop-forest-scree-patch",
    "prop-forest-riverbank",
    "prop-tree",
    "prop-pine",
    "prop-cherry",
    "prop-bamboo",
    "prop-rock",
    "prop-well",
    "prop-lantern",
    "prop-dummy",
    "prop-gate",
    "prop-seam-gate",
    "prop-herb",
    "prop-ore",
    "prop-altar",
    "mob-boar",
    "ground-loot",
    "ground-spirit-stone",
    "ground-equipment",
    "corpse-boar",
    "fx-linh-chan",
    "fx-phong-nhan",
    "fx-sword-swing",
    "fx-blink-ripple",
    "npc-sprites",
    "pet-rabbit-walk",
]);
const sceneUse = new Map();
function sceneArt(id) {
    const shared = id.startsWith("fx-") || id === "npc-sprites" || id === "mob-boar";
    if (!sceneAssetNames.has(id) && !id.startsWith("prop-village-") && !id.startsWith("prop-interior-"))
        return;
    let im = artAssets[id];
    if (!im) {
        im = new Image();
        artAssets[id] = im;
        im.src = id.startsWith("prop-village-") ? `assets/village/${id.slice(5)}.png` :
            id.startsWith("prop-interior-") ? `assets/interiors/${id.slice(5)}.png` : `assets/${id}.png`;
        if (["prop-interior-floor", "prop-interior-wall", "prop-interior-corner", "prop-interior-rug"].includes(id))
            im.addEventListener("load", () => { if (world?.interior)
                releaseGround(); }, { once: true });
        if (id.startsWith("fx-"))
            im.addEventListener("load", () => icons(document), { once: true });
    }
    if (!shared)
        sceneUse.set(id, performance.now());
    return im;
}
function trimSceneArt() {
    const budget = 16 * 1024 * 1024, clock = performance.now();
    const bytes = () => [...sceneUse.keys()].reduce((sum, id) => sum + (artAssets[id]?.naturalWidth || 0) * (artAssets[id]?.naturalHeight || 0) * 4, 0);
    let total = bytes();
    for (const [id, last] of [...sceneUse].sort((a, b) => a[1] - b[1])) {
        if (sceneUse.size <= 48 && total <= budget)
            break;
        if (clock - last < 2000)
            continue; // Never discard active visible art.
        const im = artAssets[id];
        if (im) {
            total -= im.naturalWidth * im.naturalHeight * 4;
            im.removeAttribute("src");
            delete artAssets[id];
        }
        sceneUse.delete(id);
    }
    cv.dataset.sceneAssetCount = String(sceneUse.size);
    cv.dataset.sceneAssetBytes = String(Math.max(0, total));
}
for (const n of ["mob-boar", "fx-linh-chan", "fx-phong-nhan", "fx-sword-swing", "fx-blink-ripple", "npc-sprites"])
    sceneArt(n);
function asset(c, id, x, y, artWidth) {
    const im = sceneArt(id);
    if (!im?.complete || !im.naturalWidth)
        return false;
    const w = artWidth || im.naturalWidth, h = Math.round(im.naturalHeight * w / im.naturalWidth);
    c.drawImage(im, Math.round(x - w / 2), Math.round(y - h + 1), w, h);
    return true;
}
let world, state, ready = false, zoneLoading = false, zoneEpoch = 0, connected = false, shownX = 0, shownY = 0, camX = 0, camY = 0, viewW = 560, viewH = 320, pxScale = 2, now = 0, lastFrame = 0, lastUI = 0, mouse = { x: 0, y: 0 }, panel = "", toastTimer = 0, latestTime = -1;
const keys = new Set();
let inputBusy = false, inputQueued = false;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const dist = (a, b, c, d) => Math.hypot(a - c, b - d);
const palette = {
    dark: "#273939",
    grass: "#739d56",
    wood: "#5a4731",
    stone: "#b3aa8b",
    roof: "#334b58",
};
const fill = (c, x, y, w, h, col) => {
    c.fillStyle = col;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
function poly(c, p, col) {
    c.fillStyle = col;
    c.beginPath();
    for (let i = 0; i < p.length; i++) {
        if (i)
            c.lineTo(Math.round(p[i][0]), Math.round(p[i][1]));
        else
            c.moveTo(Math.round(p[i][0]), Math.round(p[i][1]));
    }
    c.closePath();
    c.fill();
}
function line(c, p, col, w = 1) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    p.forEach((v, i) => i
        ? c.lineTo(Math.round(v[0]), Math.round(v[1]))
        : c.moveTo(Math.round(v[0]), Math.round(v[1])));
    c.stroke();
}
function rng(seed) {
    return () => {
        seed |= 0;
        seed = (seed + 0x6d2b79f5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
let rr = rng(1003);
const rnd = (a, b) => Math.floor(rr() * (b - a + 1)) + a;
function stonePath(c, b) {
    fill(c, b.x - 2, b.y - 2, b.w + 4, b.h + 4, b.kind === "dirt" ? "#8e8051" : "#576650");
    fill(c, b.x, b.y, b.w, b.h, b.kind === "dirt" ? "#b9a375" : "#b3b39a");
    for (let yy = b.y; yy < b.y + b.h; yy += 8) {
        let off = ((yy - b.y) / 8) % 2 ? 7 : 0;
        for (let xx = b.x - off; xx < b.x + b.w; xx += 14) {
            let x = Math.max(b.x, xx), w = Math.min(b.x + b.w, xx + 13) - x;
            if (w > 0)
                fill(c, x, yy + 1, w, Math.min(7, b.y + b.h - yy - 1), b.kind === "dirt"
                    ? ["#b5a173", "#bfac80", "#c2ac78"][rnd(0, 2)]
                    : ["#c5c0a5", "#bdb69b", "#b2b5a4", "#c9c3ae"][rnd(0, 3)]);
        }
    }
}
// The village uses live terrain layers, not an assembled screenshot.
// Alpha scenery is clipped to authored ground/river geometry; Rust still
// owns all collision and the actual bridge openings.
const outdoorAssets = {};
let outdoorAssetsStarted = false;
function ensureOutdoorAsset(key) {
    let im = outdoorAssets[key];
    if (!im && outdoorAssetFiles[key]) {
        im = new Image();
        outdoorAssets[key] = im;
        im.addEventListener("load", () => { if (outdoorAssetsStarted && outdoorTexturesReady())
            releaseGround(); }, { once: true });
        im.src = `assets/${outdoorAssetFiles[key]}`;
    }
    return im;
}
function ensureTownTerrain() {
    if (outdoorAssetsStarted)
        return;
    outdoorAssetsStarted = true;
    for (const key of Object.keys(outdoorAssetFiles))
        ensureOutdoorAsset(key);
}
const outdoorTexturesReady = () => outdoorAssetsStarted && Object.keys(outdoorAssetFiles).every(key => {
    const im = outdoorAssets[key];
    return !!im?.complete && im.naturalWidth > 0;
});
const townTexturesReady = () => { const im = ensureOutdoorAsset("water"); return !!im?.complete && im.naturalWidth > 0; };
function drawTownWaterMotion(c, t, world, origin) {
    const { x, width, bridges } = world.river;
    if (width < 26 || !visibleBounds(x + origin[0], origin[1], width, world.height, 0))
        return;
    const im = outdoorAssets.water;
    const left = x + 12, flowWidth = Math.max(6, width - 24);
    c.save();
    c.translate(...origin);
    c.globalAlpha = 0.32;
    for (let row = Math.max(0, Math.floor((camY - origin[1]) / 22)); row * 22 < camY - origin[1] + viewH; row++) {
        const y = row * 22 + (Math.floor(t / 140 + row * 5) % 18);
        const source = world.design?.terrain.river_source;
        const sourceEnd = source ? source.bounds[1] + source.bounds[3] : 0;
        if (y < sourceEnd || y > world.height - 6 || bridges.some(([lo, hi]) => y >= lo - 6 && y <= hi + 6))
            continue;
        const xx = left + ((row * 7 + Math.floor(t / 490)) % (flowWidth - 8));
        // Replay small true ripples sampled from the generated stream tile.
        const tx = (row * 9) % Math.max(1, im.naturalWidth - 14);
        const ty = (row * 13 + Math.floor(t / 210)) % Math.max(1, im.naturalHeight - 5);
        c.drawImage(im, tx, ty, 14, 5, xx, y, 12, 4);
    }
    c.restore();
}
/** Real room footprint from the same chunk manifest as Rust collision.
 * Ground cache remains per chunk, including separate house/floor scene IDs. */
function drawInteriorChunkGround(bc, chunk, world) {
    const [x, y, w, h] = world.interior.floor_bounds;
    const [l, t, r, b] = chunk.bounds_px;
    bc.fillStyle = "#242523";
    bc.fillRect(l, t, r - l, b - t);
    const floor = sceneArt("prop-interior-floor");
    if (floor?.complete && floor.naturalWidth) {
        const pattern = bc.createPattern(floor, "repeat");
        if (pattern) {
            pattern.setTransform(new DOMMatrix().scale(32 / floor.naturalWidth, 32 / floor.naturalHeight));
            bc.fillStyle = pattern;
            bc.fillRect(x, y, w, h);
        }
    }
    else {
        bc.fillStyle = "#443a31";
        bc.fillRect(x, y, w, h);
    }
    bc.save();
    bc.beginPath();
    bc.rect(x, 0, w, y + 4);
    bc.clip();
    for (let xx = x + 12; xx < x + w; xx += 24)
        asset(bc, "prop-interior-wall", xx, y + 4, 24);
    asset(bc, "prop-interior-corner", x + 8, y + 4, 24);
    asset(bc, "prop-interior-corner", x + w - 8, y + 4, 24);
    bc.restore();
    for (const record of chunk.records)
        if (record.category === "props") {
            const prop = record.data;
            if (prop.kind === "interior-rug")
                asset(bc, "prop-interior-rug", prop.x, prop.y, prop.art_width);
        }
}
function drawChunkGround(chunk) {
    const zone = stream.zones.find(z => z.zone_id === chunk.zone_id);
    const world = worldMeta(zone);
    const canvas = document.createElement("canvas");
    const [left, top, right, bottom] = chunk.bounds_px;
    canvas.width = right - left;
    canvas.height = bottom - top;
    const bc = canvas.getContext("2d");
    bc.imageSmoothingEnabled = false;
    bc.translate(-left, -top);
    if (world.interior) {
        drawInteriorChunkGround(bc, chunk, world);
        return canvas;
    }
    const paths = chunk.records.filter(r => r.category === "paths").sort((a, b) => a.source_ordinal - b.source_ordinal).map(r => ({ ...r.data, sourceOrdinal: r.source_ordinal }));
    const buildings = chunk.records.filter(r => r.category === "buildings").map(r => r.data);
    const town = world.id === "thanh_khe_thon";
    // Exterior uses one world-space generated terrain phase on both sides of seam.
    if (zone.space_id)
        ensureTownTerrain();
    if (zone.space_id && outdoorTexturesReady()) {
        drawStaticOutdoorGround(bc, chunk, zone, originOf(zone), outdoorAssets);
        return canvas;
    }
    // On a cold direct field reload, wait for the same generated outdoor
    // textures; no temporary procedural checkerboard or fake decorative terrain.
    if (zone.space_id) {
        fill(bc, left, top, right - left, bottom - top, "#303b34");
        return canvas;
    }
    // Legacy fallback applies only other existing scenes.
    rr = rng(town
        ? 1003
        : Array.from(world.id).reduce((hash, ch) => Math.imul(hash, 31) + ch.charCodeAt(0), 1003));
    fill(bc, left, top, right - left, bottom - top, "#72984f");
    const seed = Array.from(world.id).reduce((h, ch) => Math.imul(h, 31) + ch.charCodeAt(0), 1003);
    const at = (x, y, salt = 0) => rng(seed ^ Math.imul(x + salt, 73856093) ^ Math.imul(y, 19349663));
    for (let y = Math.floor(top / 16) * 16; y < bottom; y += 16)
        for (let x = Math.floor(left / 16) * 16; x < right; x += 16) {
            rr = at(x, y);
            let region = town
                ? x > 790 || y > 590 || x < 90
                : x < 48 ||
                    x > world.width - 80 ||
                    y < 80 ||
                    y > world.height - 80 ||
                    (Math.floor(x / 96) + Math.floor(y / 112)) % 4 === 0;
            fill(bc, x, y, 16, 16, region
                ? ["#527b45", "#557e46", "#598149", "#5d844b"][rnd(0, 3)]
                : ["#789e56", "#7b9f58", "#7ca059", "#80a35b"][rnd(0, 3)]);
            if (rr() < 0.75) {
                let xx = x + rnd(2, 12), yy = y + rnd(3, 12);
                fill(bc, xx, yy, 2, 3, "#4d7844");
                fill(bc, xx + 2, yy + 2, 1, 1, "#9fb56b");
            }
            if (rr() < 0.06) {
                fill(bc, x + 5, y + 6, 2, 2, "#dfd694");
                fill(bc, x + 8, y + 7, 1, 1, "#e6e9b3");
            }
        }
    // banks and water, stepped shore in original palette.
    const { x, width, bridges } = world.river;
    if (width > 0) {
        fill(bc, x - 7, 0, width + 14, world.height, "#6c8456");
        fill(bc, x - 3, 0, width + 6, world.height, "#a9a57c");
        fill(bc, x, 0, width, world.height, "#3b8390");
        fill(bc, x + 5, 0, width - 10, world.height, "#4c96a1");
        fill(bc, x + 14, 0, width - 28, world.height, "#407e96");
        for (let y = Math.max(3, Math.floor((top - 6) / 9) * 9 + 3); y < bottom; y += 9) {
            rr = at(x, y, 17);
            for (let j = 0; j < 2; j++) {
                const a = x + rnd(10, width - 18);
                fill(bc, a, y + rnd(0, 5), rnd(3, 12), 1, ["#65b1b6", "#61a3ae", "#619ca8"][rnd(0, 2)]);
            }
        }
    }
    // Town landmarks belong to their original map only.
    if (town) {
        fill(bc, 382, 111, 43, 86, "#5b593e");
        fill(bc, 384, 114, 39, 80, "#98794f");
        for (let y = 117; y < 190; y += 9) {
            fill(bc, 386, y, 35, 3, "#5c6240");
            for (let x = 388; x < 418; x += 8) {
                fill(bc, x, y - 1, 3, 4, "#739c50");
                fill(bc, x + 1, y - 2, 2, 2, "#b7bb68");
            }
        }
    }
    for (const p of paths) {
        rr = at(p.x, p.y, 19);
        stonePath(bc, p);
    }
    for (const b of bridges) {
        fill(bc, x - 7, b[0] - 2, width + 14, b[1] - b[0] + 4, "#4b4c42");
        fill(bc, x - 5, b[0], width + 10, b[1] - b[0], "#b38a56");
        for (let xx = x - 5; xx < x + width + 5; xx += 7) {
            fill(bc, xx, b[0] + 2, 6, b[1] - b[0] - 4, xx % 2 ? "#b89561" : "#c3a273");
            fill(bc, xx, b[0] + 2, 1, b[1] - b[0] - 4, "#6b563b");
        }
        fill(bc, x - 9, b[0] - 4, width + 18, 3, "#5b4835");
        fill(bc, x - 9, b[1] - 1, width + 18, 3, "#5b4835");
        for (let xx = x - 6; xx < x + width + 6; xx += 20) {
            fill(bc, xx, b[0] - 7, 3, 7, "#7a6246");
            fill(bc, xx, b[1] - 3, 3, 7, "#7a6246");
        }
    }
    // Tiny non-solid ground details stay off water, roads, buildings.
    for (let yy0 = top; yy0 < bottom; yy0 += 32)
        for (let xx0 = left; xx0 < right; xx0 += 32) {
            rr = at(xx0, yy0, 57);
            let xx = xx0 + rnd(4, 24), yy = yy0 + rnd(4, 24);
            if (xx >= right || yy >= bottom)
                continue;
            if ((width > 0 && xx >= x - 10 && xx <= x + width + 10) ||
                paths.some((p) => xx > p.x - 4 &&
                    xx < p.x + p.w + 4 &&
                    yy > p.y - 4 &&
                    yy < p.y + p.h + 4) ||
                buildings.some((b) => xx > b.x - 3 &&
                    xx < b.x + b.w + 3 &&
                    yy > b.y - 3 &&
                    yy < b.y + b.h + 3))
                continue;
            fill(bc, xx, yy, 2, 2, ["#d6c17b", "#d8b28c", "#9dbb72", "#b8c18a"][rnd(0, 3)]);
            fill(bc, xx + 1, yy + 2, 1, 2, "#406c3f");
        }
    // Martial courtyard and original altar plinth are town landmarks.
    if (town) {
        rr = at(699, 305, 101);
        fill(bc, 699, 305, 84, 58, "#8e8f6c");
        for (let y = 307; y < 361; y += 9)
            for (let x = 701; x < 781; x += 12)
                fill(bc, x, y, 11, 8, ["#c1bda1", "#b8b79b", "#c9c2a5"][rnd(0, 2)]);
        line(bc, [
            [705, 311],
            [778, 311],
            [778, 355],
            [705, 355],
            [705, 311],
        ], "#777c5d", 1);
        fill(bc, 493, 467, 54, 35, "#8a927b");
        fill(bc, 497, 471, 46, 27, "#b2b59a");
        line(bc, [
            [500, 475],
            [540, 475],
            [540, 493],
            [500, 493],
            [500, 475],
        ], "#83bca3", 2);
        for (let j = 0; j < 4; j++)
            fill(bc, 500 + j * 11, 485, 3, 3, "#dde4b1");
    }
    return canvas;
}
function groundFor(chunk) {
    const k = chunkKey(chunk), zone = stream.zones.find(z => z.zone_id === chunk.zone_id);
    if (zone?.space_id && !zone.interior) {
        const baked = groundRasters.get(k);
        if (baked) {
            const old = groundCache.get(k);
            if (old) {
                old.width = 0;
                old.height = 0;
                groundCache.delete(k);
            }
            return baked; // Never keep a duplicate canvas copy of the bitmap.
        }
        const rasterState = groundRasters.state(k);
        const policy = groundRenderPolicy(rasterState, outdoorTexturesReady());
        if (policy === "wait") {
            // Healthy pending derivative never loads the entire fallback art set
            // or starts heavy static composition; only real failure does.
            if (rasterState === "fallback")
                ensureTownTerrain();
            return null;
        }
        if (policy !== "live")
            return null;
        if (!groundCache.has(k)) {
            if (exteriorLiveBuildBudget <= 0)
                return null;
            exteriorLiveBuildBudget--;
        }
    }
    let canvas = groundCache.get(k);
    if (!canvas) {
        const started = performance.now();
        canvas = drawChunkGround(chunk);
        groundBuildLastMs = performance.now() - started;
        groundBuildMaxMs = Math.max(groundBuildMaxMs, groundBuildLastMs);
        groundBuildCount++;
        groundCache.set(k, canvas);
        miniDirty = true;
    }
    return canvas;
}
function evictGround() {
    const resident = stream.resident;
    for (const [k, p] of projectedGround)
        if (!resident.has(k)) {
            p.canvas.width = 0;
            p.canvas.height = 0;
            projectedGround.delete(k);
        }
    for (const [k, canvas] of groundCache)
        if (!resident.has(k)) {
            canvas.width = 0;
            canvas.height = 0;
            groundCache.delete(k);
            miniDirty = true;
        }
}
function worldMeta(z) { return { id: z.zone_id, name: z.name, width: z.width_px, height: z.height_px, river: z.river, design: z.design, interior: z.interior }; }
function elevationZone(x, y) {
    return stream.zones.find(z => {
        const [ox, oy] = originOf(z);
        return !!z.elevation && x >= ox && x <= ox + z.width_px && y >= oy && y <= oy + z.height_px;
    });
}
function py(x, y) {
    const z = elevationZone(x, y);
    if (!z?.elevation)
        return y;
    const [ox, oy] = originOf(z);
    return oy + projectY(z.elevation, x - ox, y - oy);
}
function logicalY(x, y) {
    for (const z of stream.zones) {
        if (!z.elevation)
            continue;
        const [ox, oy] = originOf(z);
        if (x < ox || x >= ox + z.width_px)
            continue;
        const n = unprojectY(z.elevation, x - ox, y - oy);
        if (n !== null)
            return n + oy;
    }
    return y;
}
function cameraRect() {
    let lo = 0, hi = 0;
    for (const z of stream.zones) {
        if (!z.elevation)
            continue;
        const [ox] = originOf(z);
        if (camX >= ox + z.width_px || camX + viewW <= ox)
            continue;
        for (const h of z.elevation.heights_px) {
            lo = Math.min(lo, h * TERRAIN_Z_SCALE);
            hi = Math.max(hi, h * TERRAIN_Z_SCALE);
        }
    }
    return [camX, camY + lo, camX + viewW, camY + viewH + hi];
}
function chunkReady(x, y) { return stream.hasPoint(x, y); }
function playerGlobal(s = state) { return s.exterior?.player_global ?? [s.player.x, s.player.y]; }
function activeOrigin() { return state?.exterior?.origin_px ?? [0, 0]; }
function actorZones() { return state.exterior?.visible_zones ?? [{ zone_id: state.world_id, origin_px: [0, 0], npcs: state.npcs ?? [], mobs: state.mobs, resource_timers: state.resource_timers }]; }
function globalActors(list) { return actorZones().flatMap(z => list(z).map(a => ({ ...a, x: a.x + z.origin_px[0], y: a.y + z.origin_px[1] }))); }
function tree(c, x, y, seed) {
    if (asset(c, `prop-${seed % 13 === 0 ? "cherry" : seed % 9 === 0 ? "bamboo" : seed % 5 === 0 ? "pine" : "tree"}`, x, y + 9))
        return;
    const a = seed % 4, pink = seed % 13 === 0;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    poly(c, [
        [-16, 8],
        [-9, 14],
        [15, 14],
        [23, 8],
        [13, 3],
        [-13, 3],
    ], "#3d5d3b");
    fill(c, -2, -3, 5, 18, "#614b35");
    fill(c, 2, 1, 2, 13, "#9b7950");
    const dark = pink
        ? "#9f6e77"
        : ["#385a3e", "#38623d", "#426d3f", "#3c6a46"][a], mid = pink ? "#cc8792" : ["#517c46", "#538a48", "#5b914e", "#487f48"][a], light = pink ? "#efb9ae" : ["#88ac5f", "#8aaf5d", "#91ae61", "#71a25d"][a];
    poly(c, [
        [-17, 0],
        [-20, -8],
        [-13, -15],
        [-10, -22],
        [-3, -26],
        [8, -23],
        [15, -18],
        [20, -10],
        [17, -1],
        [9, 7],
        [-7, 6],
    ], dark);
    poly(c, [
        [-16, -5],
        [-17, -11],
        [-10, -16],
        [-7, -22],
        [2, -23],
        [11, -18],
        [16, -11],
        [12, -5],
        [2, -1],
        [-7, 0],
    ], mid);
    poly(c, [
        [-11, -15],
        [-5, -22],
        [3, -21],
        [7, -17],
        [2, -14],
        [-3, -10],
        [-9, -10],
    ], light);
    fill(c, 6, -8, 5, 4, light);
    fill(c, -13, -7, 5, 3, light);
    fill(c, -1, -4, 5, 2, mid);
    c.restore();
}
function house(c, b) {
    const { x, y, w, h } = b;
    const reuseHome = {
        home_c: "home_a",
        home_f: "home_a",
        home_d: "home_b",
        home_e: "home_b",
    };
    let name = b.art_key ?? (b.kind === "home" ? reuseHome[b.id] || b.id : b.kind);
    const im = sceneArt(`building-${name}`);
    if (im?.complete && im.naturalWidth) {
        const dw = w + 4, dh = Math.round((im.naturalHeight * dw) / im.naturalWidth);
        c.drawImage(im, Math.round(x - 2), Math.round(y + h - dh + 2), dw, dh);
        return;
    }
    // Authored facades must not be replaced by a differently sized procedural building.
    if (b.art_key)
        return;
    let rh = b.kind === "shrine" ? 30 : 34, wallY = y + rh - 3, wallH = h - rh + 3;
    fill(c, x + 8, y + 12, w + 3, h + 7, "#456047");
    fill(c, x + 3, wallY, w - 6, wallH, "#604c38");
    fill(c, x + 7, wallY + 4, w - 14, wallH - 5, "#bb9b65");
    for (let xx = x + 10; xx < x + w - 10; xx += 19)
        fill(c, xx, wallY + 1, 3, wallH - 2, "#745137");
    fill(c, x + 4, y + h - 6, w - 8, 5, "#7b6e59");
    fill(c, x + w / 2 - 10, y + h - 26, 20, 24, "#493b32");
    fill(c, x + w / 2 - 7, y + h - 23, 14, 20, "#785c3c");
    fill(c, x + w / 2 - 1, y + h - 15, 2, 3, "#d3b276");
    for (let xx of [x + 15, x + w - 29]) {
        fill(c, xx, wallY + 7, 13, 14, "#593e30");
        fill(c, xx + 2, wallY + 9, 9, 10, b.kind === "forge" ? "#f7b664" : "#e8bd73");
        fill(c, xx + 5, wallY + 8, 2, 12, "#795c3d");
        fill(c, xx + 1, wallY + 13, 11, 2, "#795c3d");
    }
    let roof = b.kind === "shrine"
        ? "#785747"
        : b.kind === "forge"
            ? "#4b555a"
            : "#394f60";
    let hi = b.kind === "shrine" ? "#a17454" : "#64818c";
    poly(c, [
        [x - 7, y + rh + 1],
        [x - 5, y + rh - 9],
        [x + 7, y + rh - 9],
        [x + 14, y + 6],
        [x + 23, y],
        [x + w - 23, y],
        [x + w - 14, y + 6],
        [x + w - 7, y + rh - 9],
        [x + w + 5, y + rh - 9],
        [x + w + 7, y + rh + 1],
    ], "#293e44");
    poly(c, [
        [x - 4, y + rh - 2],
        [x + 10, y + rh - 12],
        [x + 18, y + 5],
        [x + w - 18, y + 5],
        [x + w - 10, y + rh - 12],
        [x + w + 4, y + rh - 2],
    ], roof);
    for (let yy = y + 7; yy < y + rh - 3; yy += 6) {
        let left = x + Math.max(1, 18 - (yy - y) * 0.55), right = x + w - Math.max(1, 18 - (yy - y) * 0.55);
        fill(c, left, yy, right - left, 1, hi);
        for (let xx = left + 5; xx < right - 2; xx += 8) {
            fill(c, xx, yy + 1, 2, 4, "#263d48");
            fill(c, xx + 2, yy + 1, 1, 3, hi);
        }
    }
    fill(c, x + 16, y + 1, w - 32, 4, "#78909a");
    fill(c, x + 12, y + 4, w - 24, 2, "#2c454c");
    fill(c, x - 5, y + rh - 1, w + 10, 4, "#233c42");
    fill(c, x - 4, y + rh - 2, w + 8, 1, hi);
    // lanterns, sign and doorstep
    for (let xx of [x + 10, x + w - 14]) {
        fill(c, xx, y + rh + 2, 1, 7, "#4e5547");
        fill(c, xx - 3, y + rh + 8, 7, 9, "#7d4c35");
        fill(c, xx - 2, y + rh + 9, 5, 7, "#e8a052");
        fill(c, xx - 1, y + rh + 10, 3, 4, "#f4cb76");
    }
    fill(c, x + w / 2 - 14, y + h, w > 80 ? 28 : 22, 4, "#c6b58b");
    if (b.kind !== "home") {
        fill(c, x + w / 2 - 13, wallY + 1, 26, 9, "#66523a");
        fill(c, x + w / 2 - 11, wallY + 3, 22, 5, "#d0ad69");
        const signs = {
            tea: "茶",
            herb: "藥",
            forge: "鐵",
            shrine: "靈",
        };
        c.fillStyle = "#584733";
        c.font = "7px serif";
        c.textAlign = "center";
        c.fillText(signs[b.kind] || "·", x + w / 2, wallY + 8);
    }
    if (b.kind === "forge") {
        fill(c, x + w - 19, y + 6, 12, 13, "#536262");
        fill(c, x + w - 17, y + 4, 8, 4, "#a3a795");
        fill(c, x + w - 7, y + h - 10, 8, 8, "#b85b36");
        fill(c, x + w - 5, y + h - 8, 4, 5, "#ffc270");
    }
}
function npc(c, p) {
    const role = p.kind === "apothecary"
        ? "herbalist"
        : p.kind === "blacksmith"
            ? "guard"
            : "villager";
    if (!npcAnimations.draw(c, `service:${p.id}`, p.x, p.y, "down", {
        role, speed: 0, moving: false, activity: "", talking: false,
    }, now))
        drawNpcFrame(c, p.x, p.y, role, "down");
}
const boarAnimations = new BoarAnimationArt();
const drawnBoarVisuals = [];
let lastBoarAttack = null;
function drawMob(c, m, pose) {
    if (m.hp <= 0)
        return;
    const x = Math.round(m.x), y = Math.round(m.y);
    if (m.kind === "dummy") {
        if (!asset(c, "prop-dummy", x, y + 2)) {
            fill(c, x - 11, y, 22, 5, "#557049");
            fill(c, x - 2, y - 26, 5, 27, "#715838");
            fill(c, x - 12, y - 20, 25, 4, "#947445");
            fill(c, x - 8, y - 29, 17, 11, "#a4814b");
            fill(c, x - 6, y - 27, 13, 8, "#d4b575");
            fill(c, x - 7, y - 14, 15, 12, "#846b45");
            fill(c, x - 5, y - 12, 11, 8, "#b38d55");
        }
    }
    else if (m.kind === "boar") {
        if (pose && boarAnimations.draw(c, x, y, pose)) {
            // Diagnostics report actual generated cel draw and real authority event; never drive game state.
            drawnBoarVisuals.push(`${m.id}:${pose.action}:${pose.facing}:${pose.column}:${pose.attackSeq}:${pose.action === "attack" ? (pose.attackHit ? "hit" : "whiff") : "none"}:${pose.hurtSeq}`);
            if (pose.action === "attack") {
                const key = `${m.id}:${pose.attackSeq}:${pose.facing}:${pose.attackHit ? "hit" : "whiff"}`;
                if (lastBoarAttack?.key !== key)
                    lastBoarAttack = { key, frames: new Set() };
                lastBoarAttack.frames.add(pose.column);
                cv.dataset.mobLastAttack = `${key}:${lastBoarAttack.frames.size}`;
            }
            else if (pose.action === "hurt")
                cv.dataset.mobLastHurt = `${m.id}:${pose.hurtSeq}:${pose.facing}`;
        }
        else {
            c.save();
            if (pose?.facing === "right") {
                c.translate(x, 0);
                c.scale(-1, 1);
                asset(c, "mob-boar", 0, y + 2);
            }
            else
                asset(c, "mob-boar", x, y + 2);
            c.restore();
        }
    }
    if (m.hp < m.max_hp) {
        fill(c, x - 13, y - 33, 26, 3, "#283b30");
        fill(c, x - 12, y - 32, (24 * m.hp) / m.max_hp, 1, "#d07a66");
    }
}
let playerWalkClock = 0;
function drawChar(c, x, y, p, moving, strike, traversal) {
    delete cv.dataset.playerPostureAction;
    delete cv.dataset.playerPostureRow;
    delete cv.dataset.playerBodyDirection;
    delete cv.dataset.playerBodyRow;
    delete cv.dataset.playerBodyFrame;
    const preset = confirmedPreset(), images = preset && appearances.get(preset.id);
    if (!preset || !images || appearanceBlocked) {
        delete cv.dataset.playerAppearance;
        delete cv.dataset.playerBodyAsset;
        cv.dataset.appearanceError = "true";
        return;
    }
    delete cv.dataset.appearanceError;
    cv.dataset.playerAppearance = preset.id;
    const mountFrame = mountPose(traversal, p.facing, moving, now);
    const mount = mountFrame ? drawMountFrame(c, images[mountFrame.mode], mountShadows[mountFrame.mode], mountFrame, x, y) : null;
    if (mount) {
        cv.dataset.playerBodyAsset = preset.art[mount.mode];
        cv.dataset.playerBodyDirection = mount.facing;
        cv.dataset.playerBodyRow = String(mount.row);
        cv.dataset.playerBodyFrame = String(mount.frame);
        cv.dataset.playerMountMode = mount.mode;
        cv.dataset.playerMountFrame = String(mount.frame);
        cv.dataset.playerMountFacing = mount.facing;
        cv.dataset.playerMountAltitude = String(mount.altitudePx);
        cv.dataset.playerMountGroundY = String(Math.round(py(x, y)));
        cv.dataset.playerMountPlatformY = String(mount.platformY + Math.round(py(x, y) - y));
        cv.dataset.playerMountShadow = String(mount.shadowDrawn);
        return;
    }
    if (traversal?.mode && traversal.mode !== "ground")
        strike = null;
    const xx = Math.round(x), yy = Math.round(y);
    poly(c, [
        [xx - 10, yy - 1],
        [xx - 13, yy + 2],
        [xx - 8, yy + 5],
        [xx + 9, yy + 5],
        [xx + 13, yy + 2],
        [xx + 10, yy - 1],
    ], "#49644a");
    // A real successful Rust action selects the corresponding authored body
    // atlas. Intended facing stays explicit even when collision skews travel.
    const actionDiagonal = !!strike && isDiagonalFacing(strike.facing) && !!images.diagonal && !!preset.art.diagonal;
    const actionArt = strike ? (actionDiagonal ? images.diagonal[strike.kind] : images[strike.kind]) : undefined;
    const actionFacing = strike ? (actionDiagonal ? strike.facing : cardinalFacing(strike.facing)) : "down";
    if (strike && actionArt?.complete && actionArt.naturalWidth === STRIKE_CELL * 4 && actionArt.naturalHeight === STRIKE_CELL * 4) {
        const row = playerRow(actionFacing);
        c.drawImage(actionArt, strike.frame * STRIKE_CELL, row * STRIKE_CELL, STRIKE_CELL, STRIKE_CELL, xx - STRIKE_FEET[0], yy - STRIKE_FEET[1], STRIKE_CELL, STRIKE_CELL);
        cv.dataset.playerBodyAsset = actionDiagonal ? preset.art.diagonal[strike.kind] : preset.art[strike.kind];
        cv.dataset.playerBodyDirection = actionFacing;
        cv.dataset.playerBodyRow = String(row);
        cv.dataset.playerBodyFrame = String(strike.frame);
        cv.dataset.playerAttackFrame = String(strike.frame);
        cv.dataset.playerAttackFacing = strike.facing;
        cv.dataset.playerAttackId = String(strike.id);
        cv.dataset.playerAttackKind = strike.kind;
        // Last actually drawn generated pose remains inspectable after the
        // active 220ms event expires. These attributes do not control timing.
        const last = drawnStrikeDiagnostics.record(strike);
        cv.dataset.playerAttackLastId = String(last.id);
        cv.dataset.playerAttackLastKind = strike.kind;
        cv.dataset.playerAttackLastFacing = last.facing;
        cv.dataset.playerAttackLastFrameCount = String(last.frameCount);
    }
    else {
        const posture = playerPosture(p, moving, !!strike, traversal?.mode);
        if (posture) {
            c.drawImage(images.posture, posture.column * 32, posture.row * 40, 32, 40, xx - 16, yy - 38, 32, 40);
            cv.dataset.playerBodyAsset = preset.art.posture;
            cv.dataset.playerBodyDirection = cardinalFacing(p.facing);
            cv.dataset.playerBodyRow = String(posture.row);
            cv.dataset.playerBodyFrame = String(posture.column);
            cv.dataset.playerPostureAction = posture.action;
            cv.dataset.playerPostureRow = String(posture.row);
        }
        else {
            const diagonal = isDiagonalFacing(p.facing) && !!images.diagonal && !!preset.art.diagonal;
            const face = diagonal ? p.facing : cardinalFacing(p.facing);
            const row = playerRow(face), frame = appearanceWalk(preset, moving && !strike, playerWalkClock, diagonal);
            const walkArt = diagonal ? images.diagonal.walk : images.walk;
            c.drawImage(walkArt, frame * 32, row * 40, 32, 40, xx - 16, yy - 38, 32, 40);
            cv.dataset.playerBodyAsset = diagonal ? preset.art.diagonal.walk : preset.art.walk;
            cv.dataset.playerBodyDirection = face;
            cv.dataset.playerBodyRow = String(row);
            cv.dataset.playerBodyFrame = String(frame);
        }
    }
    if (p.meditating && p.alive && !moving && !strike) {
        c.save();
        c.globalAlpha = 0.55 + 0.15 * Math.sin(now / 200);
        drawFxFrame(c, "fx-linh-chan", 1, xx, yy - 5, 0, 42);
        c.restore();
    }
}
const npcAnimations = new NpcAnimationLibrary();
void npcAnimations.load();
const npcShown = new Map();
const npcTalkUntil = new Map();
function drawNpcFrame(c, x, y, role, facing) {
    const art = artAssets["npc-sprites"];
    if (!art?.complete || !art.naturalWidth)
        return;
    const cols = { down: 0, left: 1, right: 2, up: 3 };
    const row = role === "herbalist" ? 1 : role === "guard" ? 2 : 0;
    // Legacy fallback is one real pose, not an invented bobbing gait.
    c.drawImage(art, (cols[facing] ?? 0) * 32, row * 40, 32, 40, Math.round(x) - 16, Math.round(y) - 39, 32, 40);
}
const npcAgeGroup = (npc) => npc.age_group ?? npc.age_stage ?? "adult";
const mayUseAdultFallback = (npc) => npcAgeGroup(npc) === "adult" || npcAgeGroup(npc) === "youth";
const missingNpcArt = new Set();
function npcMotion(n, pos, carried = false, carrying = false) {
    return {
        role: n.role, speed: pos.speed, moving: pos.moving,
        activity: n.activity, talking: !carried && (npcTalkUntil.get(n.id) ?? 0) > now,
        appearanceId: n.appearance_id, ageGroup: npcAgeGroup(n),
        task: n.task, job: n.job, carried, carrying,
    };
}
function drawLivingNpc(c, n, pos, carrying = false) {
    if (!npcAnimations.draw(c, n.id, pos.x, pos.y, n.facing, npcMotion(n, pos, false, carrying), now)) {
        if (mayUseAdultFallback(n))
            drawNpcFrame(c, pos.x, pos.y, n.role, n.facing);
        // Never represent an infant/child/elder with invented resized adult art.
        missingNpcArt.add(n.appearance_id ?? n.role);
    }
}
function drawCarriedNpc(c, infant, carrier, pos) {
    // Position and relationship come from Rust, not visual guesses. The
    // offset is only the artwork's attachment point relative to carrier feet.
    if (npcAgeGroup(infant) !== "infant" || infant.carried_by !== carrier.id ||
        (infant.world_id && carrier.world_id && infant.world_id !== carrier.world_id))
        return;
    const motion = npcMotion(infant, pos, true);
    const offset = npcAnimations.carriedOffset(motion, carrier.facing);
    if (!npcAnimations.draw(c, infant.id, pos.x + offset[0], pos.y + offset[1], carrier.facing, motion, now))
        missingNpcArt.add(infant.appearance_id ?? infant.role);
}
function npcPosition(n, dt) {
    let pos = npcShown.get(n.id);
    const sample = { x: n.x, y: n.y, time: state.time };
    if (!pos || dist(pos.x, pos.y, n.x, n.y) > 100 || sample.time < pos.sample.time) {
        pos = { x: n.x, y: n.y, speed: 0, moving: false, sample };
        npcShown.set(n.id, pos);
        npcAnimations.forget(n.id);
    }
    else {
        if (sample.time > pos.sample.time) {
            pos.speed = measuredNpcSpeed(pos.sample, sample);
            pos.sample = sample;
        }
        const blend = 1 - Math.pow(0.00008, dt);
        const dx = (n.x - pos.x) * blend;
        const dy = (n.y - pos.y) * blend;
        pos.x += dx;
        pos.y += dy;
        // Real movement plus remaining interpolation: no walking in place when
        // AI route is blocked, nor a sudden run when a slow network unfreezes.
        pos.moving = dt > 0 && Math.hypot(dx, dy) / dt > 2;
    }
    return pos;
}
function label(c, x, y, t, color = "#f1e8c8", size = 10, outline = 2) {
    c.font = `bold ${size}px "1W Viet Sans",sans-serif`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = outline;
    c.strokeStyle = "#243a2f";
    c.strokeText(t, Math.round(x), Math.round(y));
    c.fillStyle = color;
    c.fillText(t, Math.round(x), Math.round(y));
}
function drawFxFrame(c, id, frame, x, y, angle, size) {
    const art = artAssets[id];
    if (!art?.complete || !art.naturalWidth)
        return;
    const tile = art.naturalHeight;
    c.save();
    c.translate(Math.round(x), Math.round(y));
    c.rotate(angle);
    c.drawImage(art, clamp(Math.floor(frame), 0, 3) * tile, 0, tile, tile, -size / 2, -size / 2, size, size);
    c.restore();
}
// Sword arc samples the same authoritative strike timing even if a newer
// player action replaces the body cel.
const globalFxSamples = new WeakMap();
function effect(c, e) {
    const dx = e.tx - e.x, dy = e.ty - e.y, range = Math.hypot(dx, dy), 
    // Directional trail follows the real projected endpoint. A fully
    // blocked dash has no travel but still faces its intended direction.
    fallbackVector = facingVector(e.facing ?? state.player.facing), angle = range > 0.001 ? Math.atan2(dy, dx) : Math.atan2(fallbackVector.dy, fallbackVector.dx);
    c.save();
    if (e.kind === "damage" || e.kind === "hurt") {
        c.globalAlpha = clamp(e.ttl / 0.25, 0, 1);
        label(c, e.tx, e.ty - 32 - (0.65 - e.ttl) * 25, Math.round(e.damage).toString(), e.kind === "hurt" ? "#f5a291" : "#fff0a6", 12);
    }
    else if (e.kind === "burst") {
        const progress = 1 - clamp(e.ttl / 0.5, 0, 1), frame = Math.min(3, Math.floor(progress * 4));
        drawFxFrame(c, "fx-linh-chan", frame, e.x, e.y - 10, 0, Math.max(24, 2 * range));
    }
    else if (e.kind === "guard") {
        // This real guard belongs to the player and follows their rendered position.
        c.globalAlpha = 0.72;
        drawFxFrame(c, "fx-linh-chan", 1 + (Math.floor(now / 220) % 2), shownX, shownY - 12, 0, 61);
    }
    else if (e.kind === "breakthrough") {
        const progress = 1 - clamp(e.ttl / 2, 0, 1), frame = Math.min(3, Math.floor(progress * 4));
        drawFxFrame(c, "fx-linh-chan", frame, e.x, e.y - 10, 0, 96);
    }
    else if (e.kind === "blink") {
        const progress = 1 - clamp(e.ttl / .36, 0, 1), frame = Math.min(3, Math.floor(progress * 4));
        // A brief visual afterimage uses the real generated player cel,
        // not a second actor or damage event. Position is the actual origin.
        const preset = confirmedPreset(), images = preset && appearances.get(preset.id);
        const intent = effectFacing(e, isPlayerFacing(state.player.facing) ? state.player.facing : "down");
        const diagonal = isDiagonalFacing(intent) && !!images?.diagonal && !!preset?.art.diagonal;
        const ghost = diagonal ? images.diagonal.walk : images?.walk;
        if (preset && ghost?.complete && ghost.naturalWidth && !appearanceBlocked) {
            const face = diagonal ? intent : cardinalFacing(intent), row = playerRow(face);
            c.globalAlpha = .36 * (1 - progress);
            c.drawImage(ghost, appearanceWalk(preset, false, now, diagonal) * 32, row * 40, 32, 40, Math.round(e.x) - 16, Math.round(e.y) - 38, 32, 40);
            cv.dataset.playerBlinkAppearance = preset.id;
            cv.dataset.playerBlinkGhostAsset = diagonal ? preset.art.diagonal.walk : preset.art.walk;
            cv.dataset.playerBlinkGhostFacing = face;
            cv.dataset.playerBlinkGhostRow = String(row);
        }
        c.globalAlpha = clamp(e.ttl / .07, 0, 1);
        drawFxFrame(c, "fx-blink-ripple", frame, e.x, e.y - 3, 0, 64);
        drawFxFrame(c, "fx-blink-ripple", frame, e.tx, e.ty - 3, 0, 64);
        const ripple = artAssets["fx-blink-ripple"];
        if (ripple?.complete && ripple.naturalWidth === 256 && ripple.naturalHeight === 64) {
            if (cv.dataset.playerBlinkLastId !== String(e.id)) {
                blinkDrawnFrames.clear();
                cv.dataset.playerBlinkLastId = String(e.id);
            }
            blinkDrawnFrames.add(frame);
            cv.dataset.playerBlinkLastFrame = String(frame);
            cv.dataset.playerBlinkLastFrameCount = String(blinkDrawnFrames.size);
        }
    }
    else if (e.kind === "strike") {
        const strike = renderedSwordArc;
        if (strike?.id === e.id) {
            const { ttl, frame } = strike;
            const size = range * 1.26;
            // Each cel shares a wrist pivot at (8,32) in a 64px cell. This offset
            // keeps that pivot at the attack origin while the atlas rotates.
            const offset = size * 0.375;
            c.globalAlpha = clamp(ttl / 0.048, 0, 1);
            drawFxFrame(c, "fx-sword-swing", frame, e.x + Math.cos(angle) * offset, e.y - 10 + Math.sin(angle) * offset, angle, size);
        }
    }
    else if ([
        "wind",
        "slash",
        "blade_slash",
        "fan_wave",
        "seal_strike",
        "dodge",
        "gather",
    ].includes(e.kind)) {
        // Reuse the generated directional strip rather than drawing fake energy
        // art. Coordinates, travel direction and lifetime are from Rust only.
        const total = e.kind === "wind"
            ? 0.4
            : e.kind === "dodge"
                ? 0.35
                : e.kind === "gather"
                    ? 0.55
                    : (e.kind === "blade_slash" && range < 60) ||
                        (e.kind === "fan_wave" && range < 100) ||
                        (e.kind === "seal_strike" && range < 120)
                        ? 0.22
                        : 0.32;
        const progress = 1 - clamp(e.ttl / total, 0, 1), frame = Math.min(3, Math.floor(progress * 4));
        const travel = e.kind === "blade_slash" && range < 60
            ? Math.min(0.85, 0.25 + progress * 0.65)
            : progress;
        const size = e.kind === "blade_slash"
            ? Math.max(46, Math.min(96, range * 1.2))
            : e.kind === "fan_wave"
                ? 75
                : e.kind === "seal_strike"
                    ? 46
                    : e.kind === "gather" || e.kind === "dodge"
                        ? 32
                        : 80;
        if (e.kind === "dodge" || e.kind === "gather")
            c.globalAlpha = 0.68;
        drawFxFrame(c, "fx-phong-nhan", frame, e.x + dx * travel, e.y + dy * travel - 9, angle, size);
    }
    c.restore();
}
let lastCanvasViewport = "";
let shownBlinkId = null;
function resize() {
    const r = cv.getBoundingClientRect();
    const nextViewport = r.width + "x" + r.height;
    if (lastCanvasViewport && lastCanvasViewport !== nextViewport && ready)
        cancelViewportInput();
    lastCanvasViewport = nextViewport;
    const exterior = !!state?.exterior;
    pxScale = r.width >= 1100 ? (exterior ? 1.8 : 2.3) : r.width >= 700 ? (exterior ? 1.7 : 2) : 1.5;
    if (world?.interior) {
        const fit = Math.min(r.width / world.width, r.height / world.height);
        // Cap interior magnification, but allow smaller mobile screens to fit the true floor.
        pxScale = Math.max(.35, Math.min(2.2, fit * .95));
    }
    else if (stream.zones.length) {
        const [l, t, r0, b] = stream.bounds;
        pxScale = Math.max(pxScale, r.width / (r0 - l), r.height / (b - t));
    }
    viewW = Math.max(world?.interior ? 32 : 240, Math.floor(r.width / pxScale));
    viewH = Math.max(world?.interior ? 32 : 170, Math.floor(r.height / pxScale));
    cv.width = viewW;
    cv.height = viewH;
    ctx.imageSmoothingEnabled = false;
}
function centerWorldCamera() {
    const [l, t, r, b] = stream.bounds;
    if (world.interior) {
        camX = viewW > r - l ? (l + r - viewW) / 2 : clamp(shownX - viewW / 2, l, r - viewW);
        camY = viewH > b - t ? (t + b - viewH) / 2 : clamp(shownY - viewH / 2, t, b - viewH);
        return;
    }
    // Exterior owner changes must never change camera focus, zoom or global position.
    const panorama = !!state.exterior && viewW >= 510;
    const xFocus = panorama ? clamp(450, viewW * .565, viewW * .77) : viewW * .5;
    camX = clamp(shownX - xFocus, l, Math.max(l, r - viewW));
    const desiredY = shownY - viewH * (panorama ? .60 : .5);
    camY = state.exterior ? exteriorCameraY(stream.zones, camX, viewW, viewH, shownY, desiredY) - (shownY - py(shownX, shownY)) : clamp(desiredY, t, Math.max(t, b - viewH));
}
function visiblePoint(x, y, pad = 100) {
    return (x >= camX - pad &&
        x <= camX + viewW + pad &&
        py(x, y) >= camY - pad &&
        py(x, y) <= camY + viewH + pad);
}
function visibleBounds(x, y, w, h, pad = 100) {
    return (x + w >= camX - pad &&
        x <= camX + viewW + pad &&
        Math.max(py(x, y + h), py(x + w, y + h)) >= camY - pad &&
        Math.min(py(x, y), py(x + w, y)) <= camY + viewH + pad);
}
let fpsStart = 0, fpsFrames = 0, lastFps = 0;
function reportFps(t) {
    if (!fpsStart)
        fpsStart = t;
    fpsFrames++;
    if (t - fpsStart < 1000)
        return;
    lastFps = Math.round((fpsFrames * 1000) / (t - fpsStart));
    fpsFrames = 0;
    fpsStart = t;
    cv.dataset.fps = String(lastFps);
    cv.dataset.npcAnimationVariants = String(npcAnimations.loadedVariants);
    cv.dataset.npcMissingAppearance = [...missingNpcArt].join(",");
    const fpsEl = $("fps");
    if (fpsEl)
        setText(fpsEl, `${lastFps} FPS`);
    const pos = $("pos");
    if (pos)
        setAttr(pos, "title", `${cv.dataset.worldClock || ""} · ${lastFps} FPS`);
}
// A registered walk seam guide is not a door/portal. Manifest links retain
// the exact authoritative IDs; landmarks are authored separately.
function hideWalkSeamAnchor(p) {
    return !!state?.exterior && isWalkSeamAnchor(stream.manifest, p.zone_id, p.id);
}
let drawnPet = null;
function drawActualPet(c, pet, x, y, frame) {
    const art = sceneArt("pet-rabbit-walk");
    if (!art?.complete || art.naturalWidth !== 72 || art.naturalHeight !== 96)
        return;
    const facing = cardinalFacing(pet.facing), row = { down: 0, left: 1, right: 2, up: 3 }[facing] ?? 0;
    c.drawImage(art, frame * 24, row * 24, 24, 24, Math.round(x - 12), Math.round(y - 22), 24, 24);
    cv.dataset.petDrawn = pet.instance_id;
    cv.dataset.petFacing = facing;
    cv.dataset.petFrame = String(frame);
    cv.dataset.petWorldX = String(x);
    cv.dataset.petWorldY = String(y);
}
function render(t) {
    now = t;
    reportFps(t);
    const frameMs = t - lastFrame;
    if (frameMs > 0 && frameMs < 1000) {
        recentFrameMs.push(frameMs);
        if (recentFrameMs.length > 120)
            recentFrameMs.shift();
    }
    let dt = Math.min(0.06, frameMs / 1000 || 0.016);
    lastFrame = t;
    if (ready && !zoneLoading && state) {
        const [gx, gy] = playerGlobal();
        let dx = gx - shownX, dy = gy - shownY;
        let prevX = shownX, prevY = shownY;
        const actualDash = state.effects.some(e => e.kind === "dodge" && e.ttl > 0);
        const blink = state.effects.find(e => e.kind === "blink" && e.ttl > 0);
        if (blink && blink.id !== shownBlinkId) {
            shownBlinkId = blink.id;
            shownX = gx;
            shownY = gy;
        }
        else if (Math.hypot(dx, dy) > 100 && !actualDash) {
            shownX = gx;
            shownY = gy;
        }
        else {
            let blend = 1 - Math.pow(0.00008, dt);
            shownX += dx * blend;
            shownY += dy * blend;
        }
        const moving = Math.hypot(shownX - prevX, shownY - prevY) > 0.12;
        // Only the authoritative sprint state changes visual footfall cadence.
        // Positions remain engine-published and interpolated at the original rate.
        const sprinting = !!state.sprint?.active;
        cv.dataset.sprintActive = String(sprinting);
        if (moving)
            playerWalkClock += Math.min(60, Math.max(0, frameMs)) * (sprinting ? state.sprint.speed_multiplier : 1);
        const facing = isPlayerFacing(state.player.facing) ? state.player.facing : "down";
        renderedStrike = swordStrikeClock.sample(state.effects, t, facing);
        renderedSwordArc = swordArcClock.sample(state.effects.filter(e => e.kind === "strike"), t, facing);
        delete cv.dataset.playerAttackFrame;
        delete cv.dataset.playerAttackFacing;
        delete cv.dataset.playerAttackId;
        delete cv.dataset.playerAttackKind;
        delete cv.dataset.playerMountMode;
        delete cv.dataset.playerMountFrame;
        delete cv.dataset.playerMountFacing;
        delete cv.dataset.playerMountAltitude;
        delete cv.dataset.playerMountGroundY;
        delete cv.dataset.playerMountPlatformY;
        delete cv.dataset.playerMountShadow;
        centerWorldCamera();
        ctx.fillStyle = world.interior ? "#242523" : "#263433";
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.save();
        const sx = Math.round(camX), sy = Math.round(camY);
        ctx.translate(-sx, -sy);
        const view = cameraRect();
        stream.update(view, state.chunk_interest);
        evictGround();
        const visibleEntries = stream.visible(view);
        const interest = state.chunk_interest;
        const current = (e) => e.zone_id === interest?.zone_id && e.cx === interest.current.cx && e.cy === interest.current.cy ? 1 : 0;
        const prioritized = [...visibleEntries].sort((a, b) => current(b) - current(a));
        groundRasters.update(stream.spaceId, prioritized, stream.wantedEntries, stream.zones);
        const visibleChunks = visibleEntries.map(e => stream.get(e)).filter((c) => !!c);
        const visibleRecords = planeRecords(visibleChunks, stream.zones);
        const buildings = visibleRecords.filter(r => r.category === "buildings").map(r => r.data);
        const trees = visibleRecords.filter(r => r.category === "trees");
        const props = visibleRecords.filter(r => r.category === "props").map(r => r.data);
        const pois = visibleRecords.filter(r => r.category === "pois").map(r => ({ ...r.data, zone_id: r.zone_id, origin_px: r.origin_px })).filter(p => !hideWalkSeamAnchor(p));
        const waitingGround = new Set();
        exteriorLiveBuildBudget = 1;
        projectionBudget = 1;
        for (const chunk of visibleChunks) {
            const [x] = chunk.bounds_px, zone = stream.zones.find(z => z.zone_id === chunk.zone_id);
            const [ox, oy] = originOf(zone), ground = groundFor(chunk), projected = ground ? projectedChunk(chunk, ground, zone) : null;
            if (projected)
                ctx.drawImage(projected.source, x + ox, projected.top + oy);
            else
                waitingGround.add(chunkKey(chunk));
        }
        cv.dataset.exteriorZones = String(new Set(visibleChunks.map(c => c.zone_id)).size);
        cv.dataset.globalPlayer = gx + "," + gy;
        cv.dataset.globalCamera = camX + "," + camY;
        cv.dataset.chunkRequests = String(stream.requests);
        cv.dataset.chunkResident = String(stream.resident.size);
        cv.dataset.chunkPending = String(stream.pending);
        cv.dataset.chunkBytes = String(stream.bytes);
        cv.dataset.chunkCanvases = String(groundCache.size);
        cv.dataset.chunkCanvasBytes = String(Array.from(groundCache.values()).reduce((sum, c) => sum + c.width * c.height * 4, 0));
        cv.dataset.groundRasterState = groundRasters.manifestState;
        cv.dataset.groundRasterResident = String(groundRasters.residentCount);
        cv.dataset.groundRasterPending = String(groundRasters.pendingCount);
        cv.dataset.groundRasterDecodedBytes = String(groundRasters.decodedBytes);
        cv.dataset.groundRasterNetworkBytes = String(groundRasters.networkBytes);
        cv.dataset.groundRasterRequests = String(groundRasters.requests);
        cv.dataset.groundRasterFailures = String(groundRasters.failures);
        cv.dataset.groundRasterEvictions = String(groundRasters.evictions);
        cv.dataset.groundMissing = String(waitingGround.size + visibleEntries.length - visibleChunks.length);
        cv.dataset.elevationRasterBytes = String(elevationBytes());
        cv.dataset.playerGroundZ = String(state.elevation?.ground_z_px ?? 0);
        cv.dataset.playerWorldZ = String(state.elevation?.player_z_px ?? state.traversal?.altitude_px ?? 0);
        cv.dataset.playerProjectedY = String(py(shownX, shownY));
        cv.dataset.groundResidentBytes = String(elevationBytes() + groundRasters.decodedBytes + Array.from(groundCache.values()).reduce((sum, c) => sum + c.width * c.height * 4, 0));
        cv.dataset.groundBuildCount = String(groundBuildCount);
        cv.dataset.groundBuildLastMs = groundBuildLastMs.toFixed(2);
        cv.dataset.groundBuildMaxMs = groundBuildMaxMs.toFixed(2);
        // Rolling actual RAF p95, bounded and recomputed with the normal UI tick.
        if (t - lastUI > 100 && recentFrameMs.length) {
            const sorted = [...recentFrameMs].sort((a, b) => a - b);
            cv.dataset.frameP95Ms = sorted[Math.ceil(sorted.length * .95) - 1].toFixed(2);
        }
        cv.dataset.chunkEvictions = String(stream.evictions);
        cv.dataset.chunkMissing = String(visibleEntries.length - visibleChunks.length);
        cv.dataset.fieldHabitats = String(new Set(visibleRecords.filter(r => r.category === "field_habitats").map(r => r.id)).size);
        cv.dataset.fieldSurfaceAssets = String(Object.entries(outdoorAssets).filter(([key, im]) => key.startsWith("field:") && im?.complete && im.naturalWidth).length);
        for (const zone of stream.zones) {
            const meta = worldMeta(zone), [ox, oy] = originOf(zone), rx = meta.river.x + ox;
            if (zone.space_id && townTexturesReady()) {
                drawTownWaterMotion(ctx, t, meta, [ox, oy]);
                continue;
            }
            for (let yy = Math.max(oy, Math.floor((camY - oy) / 19) * 19 + oy); meta.river.width > 24 && rx + meta.river.width >= camX && rx <= camX + viewW && yy < Math.min(camY + viewH, oy + meta.height); yy += 19) {
                if (meta.river.bridges.some(b => yy >= oy + b[0] - 4 && yy <= oy + b[1] + 4))
                    continue;
                const xx = rx + 12 + ((Math.floor((yy - oy) * 7) + Math.floor(t / 220)) % Math.floor(meta.river.width - 22));
                fill(ctx, xx, yy + (Math.floor(t / 330) % 5), 9, 1, "#84c3c2");
            }
        }
        const light = lightAt(state.world_hour, !!world.interior);
        const activeLights = [];
        if (!world.interior && light.lantern > .01) {
            for (const p of props)
                if (p.kind === "lantern" &&
                    visiblePoint(p.x, p.y - 22, 54) && chunkReady(p.x, p.y)) {
                    // Flame pivot on the existing generated 16x34 lantern sprite.
                    const im = sceneArt("prop-lantern");
                    if (im?.complete && im.naturalWidth)
                        activeLights.push({ x: p.x + 1, y: py(p.x, p.y) - 22 });
                }
        }
        if (!world.interior && light.shadow > .012) {
            // Real generated silhouettes only; terrain and navigation stay intact.
            let count = 0;
            for (const b of buildings) {
                if (count >= 48)
                    break;
                if (!visibleBounds(b.x, b.y, b.w, b.h, 40))
                    continue;
                const reuse = { home_c: "home_a", home_f: "home_a", home_d: "home_b", home_e: "home_b" };
                const name = b.art_key ?? (b.kind === "home" ? (reuse[b.id] || b.id) : b.kind);
                worldLighting.shadow(ctx, sceneArt("building-" + name), b.x + b.w / 2, py(b.x + b.w / 2, b.y + b.h), b.w + 4, light);
                count++;
            }
            for (const p of props) {
                if (count >= 72)
                    break;
                if (!["tree", "pine", "cherry", "bamboo"].includes(p.kind) || !visiblePoint(p.x, p.y, 45))
                    continue;
                const im = sceneArt("prop-" + p.kind);
                if (im?.complete && im.naturalWidth)
                    worldLighting.shadow(ctx, im, p.x, py(p.x, p.y), p.art_width || im.naturalWidth, light);
                count++;
            }
        }
        cv.dataset.lightPhase = light.phase;
        cv.dataset.lightOpacity = light.opacity.toFixed(3);
        cv.dataset.activeLanterns = String(activeLights.length);
        // Render actors and world sprites in feet-Y order.
        let layers = [];
        buildings.forEach((b) => {
            if (visibleBounds(b.x, b.y, b.w, b.h))
                layers.push({ x: b.x + b.w / 2, y: b.y + b.h, fn: () => house(ctx, b) });
        });
        trees.forEach(({ data, source_ordinal: i }) => {
            const p = data;
            if (visiblePoint(p[0], p[1] + 9))
                layers.push({ x: p[0], y: p[1] + 9, fn: () => tree(ctx, p[0], p[1], i) });
        });
        // The shared road is continuous, not a pair of doors. The single gate
        // belongs to the authored seam line, not either legacy POI approximation.
        const seam = state.exterior && stream.manifest?.links?.find(l => l.id === "thanh_khe_east" && l.travel_mode === "walk_seam" && l.status === "active" && l.ends.every(e => stream.zones.some(z => z.zone_id === e.zone_id)));
        if (seam && seam.global_seam_x !== undefined && seam.corridor_y) {
            const x = seam.global_seam_x, y = seam.corridor_y[1] + 4;
            if (visiblePoint(x, y, 130))
                layers.push({ x, y, fn: () => asset(ctx, "prop-seam-gate", x, y) });
        }
        props.forEach((p) => {
            if (p.kind === "interior-rug")
                return;
            if (visiblePoint(p.x, p.y))
                layers.push({
                    x: p.x, y: p.y + (p.art_offset_y ?? 0),
                    fn: () => {
                        const artY = p.y + (p.art_offset_y ?? 0);
                        if (p.kind === "village-fence-h" && (p.art_width ?? 96) <= 32) {
                            const im = sceneArt("prop-village-fence-short");
                            if (im?.complete && im.naturalWidth) {
                                const w = p.art_width ?? 32, h = 28;
                                ctx.drawImage(im, Math.round(p.x - w / 2), Math.round(artY - h + 1), w, h);
                            }
                        }
                        else
                            asset(ctx, `prop-${p.kind}`, p.x, artY, p.art_width);
                    },
                });
        });
        pois.forEach((p) => {
            if (!visiblePoint(p.x, p.y))
                return;
            layers.push({
                x: p.x, y: p.y,
                fn: () => {
                    switch (p.kind) {
                        case "herb":
                        case "ore": {
                            ctx.save();
                            // Keep the real harvest location visible but dim it while regenerating.
                            if (actorZones().find(z => z.zone_id === p.zone_id)?.resource_timers[p.id])
                                ctx.globalAlpha = 0.28;
                            asset(ctx, `prop-${p.kind}`, p.x, p.y + 3);
                            ctx.restore();
                            break;
                        }
                        case "altar":
                            asset(ctx, "prop-altar", p.x, p.y);
                            break;
                        case "door":
                        case "stairs_up":
                        case "stairs_down":
                        case "rest":
                            // Their authored furniture/threshold props are rendered once.
                            break;
                        case "gate": {
                            const gate = sceneArt("prop-gate");
                            const half = (gate?.naturalWidth || 48) / 2;
                            asset(ctx, "prop-gate", clamp(p.x, p.origin_px[0] + half, p.origin_px[0] + (stream.zones.find(z => z.zone_id === p.zone_id)?.width_px ?? world.width) - half), p.y);
                            break;
                        }
                        default:
                            if (!p.fixture)
                                npc(ctx, p);
                    }
                },
            });
        });
        const ground = renderedGround(state);
        for (const drop of ground.loot)
            if (visiblePoint(drop.x, drop.y, 45) && chunkReady(drop.x, drop.y)) {
                layers.push({ x: drop.x, y: drop.y, fn: () => asset(ctx, lootAsset(drop), drop.x, drop.y) });
            }
        for (const corpse of ground.corpses)
            if (visiblePoint(corpse.x, corpse.y, 45) && chunkReady(corpse.x, corpse.y)) {
                if (corpse.species_id === "boar" || corpse.species_id === "son_tru")
                    layers.push({ x: corpse.x, y: corpse.y, fn: () => asset(ctx, "corpse-boar", corpse.x, corpse.y) });
            }
        cv.dataset.groundLootCount = String(ground.loot.length);
        cv.dataset.corpseCount = String(ground.corpses.length);
        // Stable per-zone identity; inactive neighbors are neutral, and expired/dead
        // actors never replay an old transient attack when crossing a seam or reloading.
        const boarKeys = new Set();
        drawnBoarVisuals.length = 0;
        const activeMobDraws = actorZones().flatMap(z => z.mobs.map(m => {
            const key = `${z.zone_id}:${m.id}`;
            let pose = null;
            if (m.kind === "boar") {
                boarKeys.add(key);
                pose = boarAnimations.clock.sample(key, m.visual, m.hp > 0, z.zone_id === state.world_id, now);
            }
            return { m: { ...m, x: m.x + z.origin_px[0], y: m.y + z.origin_px[1] }, pose };
        }));
        boarAnimations.clock.retain(boarKeys);
        for (const { m, pose } of activeMobDraws)
            if (m.hp > 0 && (m.kind !== "boar" || pose) && visiblePoint(m.x, m.y))
                layers.push({ x: m.x, y: m.y, fn: () => drawMob(ctx, m, pose) });
        const activeMobs = activeMobDraws.map(r => r.m);
        const activeNpcs = visibleSceneNpcs(state);
        const npcIds = new Set(activeNpcs.map((n) => n.id));
        for (const id of npcShown.keys())
            if (!npcIds.has(id)) {
                npcShown.delete(id);
                npcAnimations.forget(id);
                npcTalkUntil.delete(id);
            }
        const visibleNpcs = [];
        missingNpcArt.clear();
        const dependents = new Map();
        for (const n of activeNpcs) {
            if (n.carried_by && npcAgeGroup(n) === "infant") {
                const children = dependents.get(n.carried_by) ?? [];
                children.push(n);
                dependents.set(n.carried_by, children);
            }
        }
        for (const n of activeNpcs) {
            const pos = npcPosition(n, dt);
            // A carried infant is never rendered as a second independent walking NPC.
            if (n.carried_by || npcAgeGroup(n) === "infant")
                continue;
            if (visiblePoint(pos.x, pos.y)) {
                visibleNpcs.push({ npc: n, pos });
                layers.push({ x: pos.x, y: pos.y, fn: () => {
                        const children = dependents.get(n.id) ?? [];
                        drawLivingNpc(ctx, n, pos, children.length > 0);
                        for (const child of children)
                            drawCarriedNpc(ctx, child, n, pos);
                    } });
            }
        }
        delete cv.dataset.petDrawn;
        delete cv.dataset.petFacing;
        delete cv.dataset.petFrame;
        delete cv.dataset.petWorldX;
        delete cv.dataset.petWorldY;
        const pet = state.equipment?.pet;
        if (pet?.active && pet.item_id === "pet_rabbit" && Number.isFinite(pet.x) && Number.isFinite(pet.y)) {
            const [ox, oy] = activeOrigin(), x = pet.x + ox, y = pet.y + oy;
            if (!drawnPet || drawnPet.id !== pet.instance_id || drawnPet.zone !== state.world_id)
                drawnPet = { id: pet.instance_id, zone: state.world_id, x, y, lastMove: -Infinity };
            else if (Math.hypot(x - drawnPet.x, y - drawnPet.y) > 0.1) {
                drawnPet.x = x;
                drawnPet.y = y;
                drawnPet.lastMove = t;
            }
            const frame = t - drawnPet.lastMove < 220 ? 1 + Math.floor(t / 140) % 2 : 0;
            if (visiblePoint(x, y, 30) && chunkReady(x, y))
                layers.push({ x, y, fn: () => drawActualPet(ctx, pet, x, y, frame) });
        }
        else
            drawnPet = null;
        layers.push({
            x: shownX, y: shownY,
            fn: () => drawChar(ctx, shownX, shownY, state.player, moving, renderedStrike, state.traversal),
        });
        layers.sort((a, b) => py(a.x, a.y) - py(b.x, b.y)).forEach(l => { const dy = py(l.x, l.y) - l.y; if (dy) {
            ctx.save();
            ctx.translate(0, dy);
            l.fn();
            ctx.restore();
        }
        else
            l.fn(); });
        cv.dataset.mobVisuals = drawnBoarVisuals.join(";");
        cv.dataset.visibleSprites = String(layers.length);
        // Lighting affects visible world pixels, never the HTML HUD, names,
        // map controls, skill effects or unloaded-terrain placeholder.
        worldLighting.apply(ctx, sx, sy, viewW, viewH, light, activeLights);
        drawCombatAim(ctx);
        // Keep the closest context name readable instead of drawing overlapping
        // labels above every actor. The player label has highest priority.
        const labelRects = [];
        function clearLabel(x, y, text, color, size, outline = 2) {
            ctx.font = `bold ${size}px "1W Viet Sans",sans-serif`;
            const half = ctx.measureText(text).width / 2 + 3;
            const box = {
                l: x - half,
                r: x + half,
                t: y - size * 0.65,
                b: y + size * 0.65,
            };
            if (labelRects.some((o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t))
                return false;
            labelRects.push(box);
            label(ctx, x, y, text, color, size, outline);
            return true;
        }
        const indoor = !!world.interior;
        // Own nametag only: compact, still high-contrast, not an actor/target rule.
        // Keep NPC/place preferences, mob/carry warnings and HUD name independent.
        const playerLabelSize = 8;
        const playerLabelDrawn = uiSettings.playerName && !indoor && clearLabel(shownX, py(shownX, shownY) - 43 - (state.elevation?.clearance_px ?? 0), state.player.name, "#f4e5a6", playerLabelSize, 1.5);
        cv.dataset.playerNameVisible = String(playerLabelDrawn);
        if (playerLabelDrawn)
            cv.dataset.playerNameSize = String(playerLabelSize);
        else
            delete cv.dataset.playerNameSize;
        if (uiSettings.worldLabels && !indoor) {
            for (const p of pois) {
                const d = dist(shownX, shownY, p.x, p.y);
                if (visiblePoint(p.x, p.y, 40) &&
                    d < 105 &&
                    ((p.kind !== "herb" && p.kind !== "ore") || d < 48))
                    clearLabel(p.kind === "gate" ? clamp(p.x, p.origin_px[0] + 74, p.origin_px[0] + (stream.zones.find(z => z.zone_id === p.zone_id)?.width_px ?? world.width) - 74) : p.x, py(p.x, p.y) -
                        (p.kind === "gate"
                            ? (sceneArt("prop-gate")?.naturalHeight || 48) + 6
                            : 35), p.name, p.kind === "altar" ? "#b3ecd5" : "#f3e6c5", 9);
            }
        }
        for (const m of activeMobs) {
            if (m.hp > 0 &&
                visiblePoint(m.x, m.y, 40) &&
                dist(shownX, shownY, m.x, m.y) < 145)
                clearLabel(m.x, py(m.x, m.y) - 37, (m.carried_container_count ?? 0) > 0 ? `${m.name} · Mang vật trữ` : (m.carried_units ?? 0) + (m.carried_equipment_count ?? 0) > 0 ? `${m.name} · Mang vật phẩm` : m.name, m.kind === "boar" ? "#e7b89a" : "#e6d4aa", 9);
        }
        // In a compact room, the true context prompt supplies the fixture/actor
        // name. Only the nearest other visible resident needs a floating name.
        const roomContext = indoor ? nearbyTarget() : undefined;
        const labelNpcs = indoor ? visibleNpcs.filter(({ npc: n, pos }) => (!(roomContext?.kind === "npc" && roomContext.object.id === n.id) && dist(shownX, shownY, pos.x, pos.y) < 75)).sort((a, b) => dist(shownX, shownY, a.pos.x, a.pos.y) - dist(shownX, shownY, b.pos.x, b.pos.y)).slice(0, 1) : visibleNpcs;
        for (const { npc: n, pos } of labelNpcs)
            if (uiSettings.worldLabels && dist(shownX, shownY, pos.x, pos.y) < 120) {
                clearLabel(pos.x, py(pos.x, pos.y) - 52, indoor ? n.name : `${n.name} · ${roleName(n)}`, "#d6e9bb", 9);
            }
        const [fx, fy] = activeOrigin();
        state.effects.forEach((local) => {
            let e = globalFxSamples.get(local);
            if (!e) {
                e = { ...local, x: local.x + fx, y: local.y + fy, tx: local.tx + fx, ty: local.ty + fy };
                globalFxSamples.set(local, e);
            }
            if (visibleBounds(Math.min(e.x, e.tx), Math.min(e.y, e.ty), Math.abs(e.tx - e.x), Math.abs(e.ty - e.y), 180))
                effect(ctx, { ...e, y: py(e.x, e.y), ty: py(e.tx, e.ty) });
        });
        for (const e of visibleEntries)
            if (!stream.get(e) || waitingGround.has(chunkKey(e))) {
                const [x, y, r, b] = e.global_bounds;
                // Waiting geometry follows the same projected, half-open terrain boundary.
                ctx.beginPath();
                ctx.moveTo(x, py(x, y));
                for (let xx = x + 16; xx < r; xx += 16)
                    ctx.lineTo(xx, py(xx, y));
                ctx.lineTo(r, py(r, y));
                ctx.lineTo(r, py(r, b));
                for (let xx = r - 16; xx > x; xx -= 16)
                    ctx.lineTo(xx, py(xx, b));
                ctx.lineTo(x, py(x, b));
                ctx.closePath();
                ctx.fillStyle = "#263433";
                ctx.fill();
                ctx.strokeStyle = "#64736b";
                ctx.lineWidth = 1;
                ctx.stroke();
                const lx = clamp(camX + viewW * .5, x + 65, r - 65);
                label(ctx, lx, clamp(camY + viewH * .5, py(lx, y) + 14, py(lx, b) - 14), "Đang tải địa hình…", "#d1d6ca", 10);
            }
        ctx.restore();
        if (t - lastUI > 100) {
            lastUI = t;
            trimSceneArt();
            hud();
            drawMini();
        }
    }
    requestAnimationFrame(render);
}
// Cache only the small map bitmap, plus already-resident static record references.
// It never requests chunks or terrain rasters itself, never allocates the plane.
let miniView = null, miniChunks = [], miniRecords = [];
function miniTransform() {
    return minimapProjection(stream.zones, stream.bounds, [shownX, shownY], mini.width, mini.height);
}
const miniGroundColors = { forest_floor: "#708865", grass: "#91a17a", meadow: "#9da981", riparian_grass: "#759887", rocky_ground: "#9a9c8d", stone_wear: "#b6af99", packed_earth: "#b3a17c", shrine_ground: "#b7af98", water: "#63979f" };
// Small cached semantic hillshade from the real survey. It never requests
// terrain or changes XY projection; transparent flat land retains the palette.
const miniReliefCache = new WeakMap();
function miniRelief(e) {
    let image = miniReliefCache.get(e);
    if (image)
        return image;
    const { columns, rows, spacing_px: step, heights_px: h } = e;
    if (columns < 2 || rows < 2 || columns * rows > 16384 || h.length !== columns * rows)
        return null;
    image = document.createElement("canvas");
    image.width = columns;
    image.height = rows;
    const g = image.getContext("2d"), pixels = g.createImageData(columns, rows), a = (x, y) => h[y * columns + x];
    for (let y = 0; y < rows; y++)
        for (let x = 0; x < columns; x++) {
            const l = Math.max(0, x - 1), r = Math.min(columns - 1, x + 1), t = Math.max(0, y - 1), b = Math.min(rows - 1, y + 1);
            const v = Math.max(-1, Math.min(1, ((a(r, y) - a(l, y)) / ((r - l) * step) + (a(x, b) - a(x, t)) / ((b - t) * step)) * .85)), i = (y * columns + x) * 4;
            pixels.data[i] = v > 0 ? 255 : 24;
            pixels.data[i + 1] = v > 0 ? 247 : 36;
            pixels.data[i + 2] = v > 0 ? 221 : 29;
            pixels.data[i + 3] = Math.round(Math.abs(v) * 68);
        }
    g.putImageData(pixels, 0, 0);
    miniReliefCache.set(e, image);
    return image;
}
const miniTreeKinds = new Set(["tree", "pine", "bamboo", "cherry", "forest-pine", "forest-broadleaf", "forest-pine-cluster", "forest-tree-cluster"]);
function rebuildMiniBase(view) {
    if (miniDirty || !miniView) {
        miniChunks = Array.from(stream.resident.values(), r => r.data);
        miniRecords = planeRecords(miniChunks, stream.zones);
    }
    if (miniBase.width !== mini.width || miniBase.height !== mini.height) {
        miniBase.width = mini.width;
        miniBase.height = mini.height;
    }
    mbc.imageSmoothingEnabled = false;
    fill(mbc, 0, 0, mini.width, mini.height, "#26332f");
    const { l, t, sx, sy } = view;
    let visibleChunks = 0;
    for (const c of miniChunks) {
        const z = stream.zones.find(z => z.zone_id === c.zone_id);
        if (!z)
            continue;
        const [ox, oy] = originOf(z), [x, y, r, b] = c.bounds_px;
        if (!inMiniView([x + ox, y + oy, r + ox, b + oy], view))
            continue;
        visibleChunks++;
        const raster = (!z.elevation ? groundRasters.get(chunkKey(c)) : undefined) ?? groundCache.get(chunkKey(c));
        const px = (x + ox - l) * sx, py = (y + oy - t) * sy, w = (r - x) * sx, h = (b - y) * sy;
        mbc.save();
        mbc.beginPath();
        mbc.rect(px, py, w, h);
        mbc.clip();
        fill(mbc, px, py, w, h, "#81946e");
        if (raster) {
            mbc.globalAlpha = .85;
            mbc.drawImage(raster, px, py, w, h);
            mbc.globalAlpha = 1;
        }
        else {
            // Semantic fallback uses source polygons, never guesses trees/roads.
            for (const rec of c.records) {
                if (rec.category !== "field_habitats" && rec.category !== "ground_patches")
                    continue;
                const p = rec.data;
                let outline = p.surface_outline;
                if (!outline?.length && p.bounds) {
                    const [a, b, w, h] = p.bounds;
                    outline = [[a, b], [a + w, b], [a + w, b + h], [a, b + h]];
                }
                if (!outline?.length)
                    continue;
                mbc.beginPath();
                outline.forEach(([a, b], i) => { const qx = (a + ox - l) * sx, qy = (b + oy - t) * sy; i ? mbc.lineTo(qx, qy) : mbc.moveTo(qx, qy); });
                mbc.closePath();
                mbc.fillStyle = miniGroundColors[p.surface ?? ""] ?? "#91a17a";
                mbc.fill();
            }
        }
        // Clip the logical height field to this resident chunk. All adjacent chunks
        // share the same grid and source coordinates; roads and water draw on top.
        if (z.elevation) {
            const relief = miniRelief(z.elevation);
            if (relief) {
                mbc.imageSmoothingEnabled = true;
                mbc.drawImage(relief, (ox - l) * sx, (oy - t) * sy, z.width_px * sx, z.height_px * sy);
                mbc.imageSmoothingEnabled = false;
            }
        }
        // A soft cartographic treatment sits over the actual ground bitmap: useful
        // routes and water read at tiny phone size without faking a visible path.
        mbc.globalAlpha = raster ? .62 : 1;
        for (const rec of c.records) {
            if (rec.category === "paths") {
                const p = rec.data;
                fill(mbc, (p.x + ox - l) * sx, (p.y + oy - t) * sy, p.w * sx, p.h * sy, p.kind === "dirt" ? "#c5b28b" : "#bebaa6");
            }
        }
        const river = c.river;
        if (river.width > 0) {
            mbc.globalAlpha = raster ? .48 : 1;
            fill(mbc, (river.x + ox - l) * sx, py, river.width * sx, h, "#6199a2");
            mbc.globalAlpha = raster ? .78 : 1;
            for (const [a, b] of river.bridges)
                fill(mbc, (river.x + ox - l) * sx, (a + oy - t) * sy, river.width * sx, (b - a) * sy, "#d3b88c");
        }
        for (const lake of z.elevation?.water ?? []) {
            mbc.beginPath();
            lake.outline.forEach(([a, b], i) => { const xx = (a + ox - l) * sx, yy = (b + oy - t) * sy; i ? mbc.lineTo(xx, yy) : mbc.moveTo(xx, yy); });
            mbc.closePath();
            mbc.fillStyle = miniGroundColors.water;
            mbc.fill();
        }
        mbc.restore();
    }
    for (const rec of miniRecords) {
        if (!inMiniView(rec.bounds_px, view, 8))
            continue;
        if (rec.category === "buildings") {
            const b = rec.data;
            if (!chunkReady(b.x + b.w / 2, b.y + b.h / 2))
                continue;
            const x = (b.x - l) * sx, y = (b.y - t) * sy, w = b.w * sx, h = b.h * sy;
            fill(mbc, x, y, w, h, b.kind === "home" ? "#706e60" : "#8a7961");
            mbc.strokeStyle = "#465348";
            mbc.lineWidth = 1.2;
            mbc.strokeRect(x + .5, y + .5, Math.max(0, w - 1), Math.max(0, h - 1));
            if (w > 8 && h > 6) {
                mbc.strokeStyle = "#b8ac91";
                mbc.lineWidth = 1;
                mbc.beginPath();
                mbc.moveTo(x + 1, y + h * .5);
                mbc.lineTo(x + w - 1, y + h * .5);
                mbc.stroke();
            }
        }
        if (rec.category === "props") {
            const p = rec.data;
            if (!chunkReady(p.x, p.y))
                continue;
            const rock = p.kind.includes("rock") || p.kind.includes("boulder");
            if (!miniTreeKinds.has(p.kind) && !rock)
                continue;
            const x = (p.x - l) * sx, y = (p.y - t) * sy, rad = Math.max(1.4, Math.min(3.7, p.radius * sx));
            mbc.fillStyle = rock ? "#828578" : "#46684e";
            mbc.strokeStyle = rock ? "#b4b19b" : "#6e8865";
            mbc.lineWidth = .75;
            mbc.beginPath();
            mbc.arc(x, y, rad, 0, Math.PI * 2);
            mbc.fill();
            mbc.stroke();
        }
        if (rec.category === "pois") {
            const p = rec.data;
            // Show useful landmarks, not every house door or duplicate seam anchor.
            if (hideWalkSeamAnchor({ ...p, zone_id: rec.zone_id }) || !chunkReady(p.x, p.y) || !["altar", "apothecary", "blacksmith", "trader", "stairs_up", "stairs_down", "rest"].includes(p.kind))
                continue;
            const x = (p.x - l) * sx, y = (p.y - t) * sy;
            mbc.fillStyle = "#e5d6ab";
            mbc.strokeStyle = "#4a5147";
            mbc.lineWidth = 1;
            mbc.beginPath();
            mbc.moveTo(x, y - 3);
            mbc.lineTo(x + 3, y);
            mbc.lineTo(x, y + 3);
            mbc.lineTo(x - 3, y);
            mbc.closePath();
            mbc.fill();
            mbc.stroke();
        }
    }
    // Surveyed walk seams are not teleports. Draw the actual corridor only
    // after both adjoining chunk owners are present; never reveal unbuilt map.
    const seams = visibleMiniSeams(stream.manifest?.links ?? [], stream.zones, view).filter(l => chunkReady(l.x - 1, (l.y0 + l.y1) / 2) && chunkReady(l.x + 1, (l.y0 + l.y1) / 2));
    mbc.save();
    mbc.strokeStyle = "#e6d7ae";
    mbc.lineWidth = 1.1;
    mbc.setLineDash([1.5, 1.5]);
    for (const l of seams) {
        const [x, a] = miniPoint([l.x, l.y0], view), [, b] = miniPoint([l.x, l.y1], view);
        mbc.beginPath();
        mbc.moveTo(x, a);
        mbc.lineTo(x, b);
        mbc.stroke();
    }
    mbc.restore();
    mini.dataset.walkApertures = seams.map(s => s.id).join(",");
    mini.dataset.visibleChunks = String(visibleChunks);
    miniView = view;
    miniDirty = false;
}
function drawMini() {
    if (!ready || zoneLoading)
        return;
    const target = miniTransform();
    // Update only after meaningful movement; actor marker remains exact within
    // the same displayed projection (never uses a newer camera on stale image).
    if (miniDirty || !miniView || Math.abs(target.sx - miniView.sx) > 1e-6 || Math.hypot(target.l - miniView.l, target.t - miniView.t) * target.sx > .60)
        rebuildMiniBase(target);
    const v = miniView;
    mc.imageSmoothingEnabled = false;
    mc.drawImage(miniBase, 0, 0);
    for (const n of visibleSceneNpcs(state)) {
        if (n.carried_by || npcAgeGroup(n) === "infant" || !chunkReady(n.x, n.y))
            continue;
        const [x, y] = miniPoint([n.x, n.y], v);
        if (x < 0 || x > mini.width || y < 0 || y > mini.height)
            continue;
        mc.fillStyle = "#d0dbc7";
        mc.beginPath();
        mc.arc(x, y, 1.5, 0, Math.PI * 2);
        mc.fill();
    }
    const [x, y] = miniPoint([shownX, shownY], v);
    // Directional, high-contrast ivory arrow. Actual player coordinates and
    // facing from the state; position matches the rendered/interpolated global
    // actor, no inferred target/heading.
    mc.save();
    mc.translate(x, y);
    mc.rotate(minimapArrow(state.player.facing));
    mc.fillStyle = "#29382f";
    mc.beginPath();
    mc.arc(0, 0, 7.5, 0, Math.PI * 2);
    mc.fill();
    mc.fillStyle = "#f5e8bc";
    mc.strokeStyle = "#f5e8bc";
    mc.lineWidth = 1;
    mc.lineJoin = "round";
    mc.beginPath();
    mc.moveTo(0, -6.6);
    mc.lineTo(4.6, 4.2);
    mc.lineTo(0, 1.9);
    mc.lineTo(-4.6, 4.2);
    mc.closePath();
    mc.fill();
    mc.stroke();
    mc.restore();
    mini.dataset.playerMapX = x.toFixed(2);
    mini.dataset.playerMapY = y.toFixed(2);
    mini.dataset.localMapBounds = [v.l, v.t, v.r, v.b].map(n => n.toFixed(2)).join(",");
    mini.dataset.facing = state.player.facing;
}
// UI imagery is generated pixel art; the canvas only places the image.
const uiIconImages = {};
for (const type of [
    "sword",
    "weapon-sword",
    "blade",
    "fan",
    "seal",
    "slash",
    "shield",
    "dodge",
    "pill",
    "herb",
    "ore",
    "stone",
    "bag",
    "scroll",
    "book",
    "cauldron",
]) {
    const im = new Image();
    im.src = `assets/ui/icon-${type}.png`;
    uiIconImages[type] = im;
    im.addEventListener("load", () => icons(document));
}
const itemUiIcons = new Set(["item-boar_meat", "item-boar_bone", "item-boar_tusk", "item-spirit_stone", "item-demon_core", "item-mount_horse", "item-flying_sword",
    "item-wood_shield", "item-cloth_shoe_left", "item-cloth_shoe_right", "item-cloth_robe", "item-cloth_trousers", "item-linen_inner_top", "item-linen_inner_bottom", "item-cloth_belt", "item-copper_necklace", "item-copper_ring", "item-belt_jade", "item-belt_gourd", "item-belt_talisman", "item-pet_rabbit", "item-cloth_wrist_wrap", "item-copper_bracelet"]);
function extraUiIcon(type) {
    if (!itemUiIcons.has(type) && !["punch", "kick", "storage-pouch", "storage-ring", "storage-space", "mount", "dismount", "mount-horse", "mount-flying-sword"].includes(type))
        return;
    if (!uiIconImages[type]) {
        const im = new Image();
        uiIconImages[type] = im;
        im.addEventListener("load", () => icons(document), { once: true });
        im.src = `assets/ui/${itemUiIcons.has(type) ? type : "icon-" + type}.png`;
    }
    return uiIconImages[type];
}
function drawIcon(c, type) {
    const w = c.canvas.width, h = c.canvas.height;
    c.clearRect(0, 0, w, h);
    c.imageSmoothingEnabled = false;
    if (type === "linh-chan" || type === "phong-nhan") {
        const art = artAssets[`fx-${type}`];
        if (art?.complete && art.naturalWidth) {
            const tile = art.naturalHeight, sz = Math.min(w - 2, h - 2);
            c.drawImage(art, tile * 2, 0, tile, tile, Math.round((w - sz) / 2), Math.round((h - sz) / 2), sz, sz);
        }
        return;
    }
    const art = uiIconImages[type] ?? extraUiIcon(type);
    if (!art?.complete || !art.naturalWidth)
        return;
    const k = Math.min((w - 2) / art.naturalWidth, (h - 2) / art.naturalHeight), iw = Math.round(art.naturalWidth * k), ih = Math.round(art.naturalHeight * k);
    c.drawImage(art, Math.round((w - iw) / 2), Math.round((h - ih) / 2), iw, ih);
}
function icons(root = document) {
    root.querySelectorAll("canvas[data-icon]").forEach((c) => {
        drawIcon(c.getContext("2d"), c.dataset.icon || "");
    });
}
const weaponCatalog = {
    sword: {
        name: "Thanh Phong Kiếm",
        icon: "weapon-sword",
        description: "Kiếm mảnh, linh hoạt, hợp đòn thẳng.",
        ordinary: "Kiếm pháp",
        technique: "Kiếm khí",
    },
    blade: {
        name: "Trảm Phong Đao",
        icon: "blade",
        description: "Đao chém vung rộng nhiều mục tiêu.",
        ordinary: "Đao pháp",
        technique: "Đao khí",
    },
    fan: {
        name: "Linh Vũ Phiến",
        icon: "fan",
        description: "Quạt pháp phóng linh khí theo hình quạt.",
        ordinary: "Phiến pháp",
        technique: "Linh phong",
    },
    seal: {
        name: "Huyền Linh Ấn",
        icon: "seal",
        description: "Pháp ấn đánh trúng vùng tập trung.",
        ordinary: "Ấn pháp",
        technique: "Pháp ấn",
    },
};
const itemCatalog = {
    herb: {
        category: "material",
        name: "Thanh Linh Thảo",
        icon: "herb",
        description: "Linh dược tự nhiên, dùng để luyện Hồi Xuân Đan hoặc bán tại Trà Quán.",
    },
    ore: {
        category: "material",
        name: "Linh Thiết Khoáng",
        icon: "ore",
        description: "Quặng linh thiết dùng chế tạo hoặc nâng phẩm vũ khí tại Luyện Khí Phường.",
    },
    pill: {
        category: "consumable",
        name: "Hồi Xuân Đan",
        icon: "pill",
        description: "Hồi tối đa 40 sinh lực và 25 linh lực. Mỗi lần dùng tiêu hao một viên.",
        usable: true,
    },
};
function catalogInfo(id) {
    const base = itemCatalog[id];
    const item = state.item_catalog?.find(d => d.id === id);
    const category = item?.kind === "material" || item?.kind === "consumable" || item?.kind === "equipment" || item?.kind === "mount"
        ? item.kind : base?.category ?? "other";
    const key = item?.icon_key?.replace(/^ui\//, "").replace(/\.png$/, "");
    const icon = base?.icon || (key && itemUiIcons.has(key) ? key : itemUiIcons.has("item-" + id) ? "item-" + id : undefined);
    return { name: item?.name ?? base?.name ?? id, category, icon,
        description: base?.description ?? (category === "material" ? "Nguyên liệu." : item?.kind === "mount" ? (id === "mount_horse" ? "Khế ước gọi ngựa. Chọn rồi dùng Ngự (V); mất khế ước thì không thể cưỡi." : "Pháp khí phi kiếm riêng biệt, yêu cầu Trúc Cơ. Chọn rồi dùng Ngự (V); hiện bay thấp theo nền đi được.") : "Vật phẩm sở hữu."),
        usable: item ? item.quick_action === "use_item" : !!base?.usable, known: !!item, canDrop: !!item && !item.quest_exclusive && item.kind !== "equipment" };
}
const professionLabels = {
    herbalism: "Hái dược",
    mining: "Khai khoáng",
    alchemy: "Luyện đan",
    smithing: "Luyện khí",
    commerce: "Giao thương",
};
const isUnarmed = () => state.player.equipped_weapon === "unarmed";
const weaponName = (id) => id === "unarmed" ? "Tay không" : state?.item_catalog?.find(d => d.id === id)?.name || weaponCatalog[id]?.name || id || "Chưa trang bị";
const ownedRank = (id) => state.player.weapons?.[id] || 0;
function currentTechnique(slot) {
    const equipped = state.player.equipped_weapon;
    const rows = state.techniques ?? [];
    // Kick is a physical technique even when a weapon is equipped.
    if (slot === "kick")
        return rows.find(t => t.slot === "kick" && (t.weapon_id === "unarmed" || t.weapon_id === null));
    return rows.find(t => (t.slot === slot || (slot === "strike" && isUnarmed() && t.slot === "punch")) && t.weapon_id === equipped)
        ?? rows.find(t => t.slot === slot && t.weapon_id === null);
}
const learned = (id) => {
    if (id === "q" && isUnarmed())
        return false;
    const entry = currentTechnique(id);
    if (entry)
        return entry.learned && entry.available;
    return ["strike", "dodge", "pill"].includes(id) || (state.player.learned_skills || []).includes(id);
};
const skillInfo = () => {
    const w = isUnarmed() ? { ordinary: "Quyền pháp", technique: "Cần vũ khí", icon: "punch" } :
        weaponCatalog[state.player.equipped_weapon] || weaponCatalog.sword;
    const info = {
        strike: {
            name: w.ordinary,
            key: "Chuột trái",
            icon: w.icon,
            cd: "strike",
            duration: isUnarmed() ? 0.30 : 0.34,
            description: isUnarmed() ? "Đấm bằng tay không." : "Đòn thường của vũ khí đang trang bị.",
        },
        kick: {
            name: "Cước pháp", key: "Chuột phải", icon: "kick", cd: "kick", duration: 0.56,
            description: "Đá bằng cước pháp, dùng được khi cầm vũ khí.",
        },
        q: {
            name: w.technique,
            key: "Q",
            icon: state.player.equipped_weapon === "sword" ? "slash" : w.icon,
            cd: "slash",
            duration: 1.4,
            description: isUnarmed() ? "Trang bị vũ khí để dùng kỹ năng Q." : "Kỹ năng chính mang đặc tính vũ khí đang trang bị.",
        },
        e: {
            name: "Hộ thể",
            key: "E",
            icon: "shield",
            cd: "guard",
            duration: 5,
            description: "Tạo hộ thể giảm sát thương nhận vào, tiêu hao linh lực.",
        },
        r: {
            name: "Linh Chấn",
            key: "R",
            icon: "linh-chan",
            cd: "burst",
            duration: 6,
            description: "Tấn công quanh bản thân trong bán kính 88; tiêu hao 22 linh lực.",
        },
        x: {
            name: "Phong Nhận",
            key: "X",
            icon: "phong-nhan",
            cd: "wind",
            duration: 3.8,
            description: "Phóng lưỡi gió theo hướng ngắm, tầm 155; tiêu hao 18 linh lực.",
        },
        dodge: {
            name: "Thân pháp",
            key: "Space",
            icon: "dodge",
            cd: "dodge",
            duration: 1.3,
            description: touchMode() ? "Chạm: lướt 60px. Giữ đến 0,75s: tối đa 132px. Hai chạm nhanh: dịch chuyển tối đa 100px. Cùng hồi chiêu, không xuyên địa hình." : "Space: lướt ngay 60px theo hướng di chuyển, 20 thể lực, hồi 0,8 giây. Không cần giữ hoặc chạm lần hai.",
        },
        mount: {
            name: state.traversal?.mode && state.traversal.mode !== "ground" ? "Xuống" : "Ngự",
            key: "V", icon: state.traversal?.mode && state.traversal.mode !== "ground" ? "dismount" : "mount",
            cd: "none", duration: 1,
            description: state.traversal?.reason || "Cưỡi thú hoặc ngự kiếm đã chọn. Quản lý ngự hành trong Nhân vật · Trang bị.",
        },
        pill: {
            name: "Hồi Xuân",
            key: "1",
            icon: "pill",
            cd: "none",
            duration: 1,
            description: "Dùng một viên Hồi Xuân Đan.",
        },
    };
    for (const [slot, def] of Object.entries(info)) {
        const row = currentTechnique(slot);
        if (!row)
            continue;
        def.name = row.label;
        def.duration = row.cooldown_seconds;
        const energy = row.resource === "qi" ? "linh lực" : "thể lực";
        def.description = `Tiêu hao ${row.cost} ${energy} · Tầm ${row.range} · Hồi ${row.cooldown_seconds}s`;
    }
    return info;
};
function setText(el, value) {
    if (el.textContent !== value)
        el.textContent = value;
}
function setAttr(el, key, value) {
    if (el.getAttribute(key) !== value)
        el.setAttribute(key, value);
}
function setWidth(el, value) {
    const v = `${Math.round(clamp(value, 0, 100) * 10) / 10}%`;
    if (el.style.width !== v)
        el.style.width = v;
}
function loadedLocalPois(range) {
    if (!ready || zoneLoading || !world || !state)
        return [];
    const { x, y } = state.player, [ox, oy] = activeOrigin();
    const cells = stream.visible([x + ox - range - 1, y + oy - range - 1, x + ox + range + 1, y + oy + range + 1]).map(e => stream.get(e)).filter((c) => !!c);
    return planeRecords(cells, stream.zones).filter(r => r.category === "pois" && r.zone_id === state.world_id).map(r => { const q = r.data; return { ...q, x: q.x - ox, y: q.y - oy }; }).filter(p => chunkReady(p.x + ox, p.y + oy));
}
function nearestPoi() {
    if (!ready || zoneLoading || !world || !state)
        return undefined;
    let best, nearest = 34;
    for (const p of loadedLocalPois(34)) {
        const d = dist(state.player.x, state.player.y, p.x, p.y);
        if (d < nearest || (!best && d === nearest)) {
            best = p;
            nearest = d;
        }
    }
    return best;
}
function actionablePoi(p) {
    return poiActionAvailable(state, p, !!world.interior, stream.manifest);
}
function nearbyTarget() {
    if (!ready || zoneLoading || !state || groundActionBlock(state))
        return;
    const ground = localGroundTarget(state);
    if (ground)
        return ground;
    const rawPoi = nearestPoi(), poi = rawPoi && actionablePoi(rawPoi) ? rawPoi : undefined;
    let nearest = poi ? dist(state.player.x, state.player.y, poi.x, poi.y) : 34.001;
    let result = poi ? { kind: "poi", object: poi } : undefined;
    for (const npc of state.npcs || []) {
        if (!currentSceneNpc(npc, state.world_id) || npc.carried_by || npcAgeGroup(npc) === "infant")
            continue;
        const d = dist(state.player.x, state.player.y, npc.x, npc.y);
        if (d <= 34 && d < nearest) {
            result = { kind: "npc", object: npc };
            nearest = d;
        }
    }
    return result;
}
const npcRole = {
    villager: "Dân làng",
    guard: "Hộ vệ",
    herbalist: "Hái dược",
    wanderer: "Lữ khách",
};
const npcJobs = {
    farmer: "Nông dân", cook: "Nấu ăn", smith: "Thợ rèn", blacksmith: "Thợ rèn",
    merchant: "Thương nhân", apprentice: "Học nghề", student: "Trẻ đi học",
    herbalist: "Hái dược", guard: "Hộ vệ", elder: "Trưởng lão", dependent: "Em bé",
};
const roleName = (n) => (n.job && npcJobs[n.job]) || npcRole[n.role] || n.role;
const activities = {
    returning_home: "Đang về nhà",
    sleeping: "Đang ngủ",
    going_to_work: "Đang đến nơi làm việc",
    guarding: "Đang canh gác",
    tending_herbs: "Đang chăm sóc dược liệu",
    cultivating: "Đang tu luyện",
    working: "Đang làm việc",
    going_to_market: "Đang đến chợ",
    visiting_market: "Đang ở chợ",
    going_to_rest: "Đang về chỗ nghỉ",
    resting: "Đang nghỉ ngơi",
    blocked: "Đang tìm đường khác",
};
const npcTasks = {
    tending_crop: "Đang chăm ruộng", harvesting: "Đang thu hoạch",
    transporting_crop: "Đang đưa thóc về chợ", cooking_meal: "Đang nấu ăn",
    eating: "Đang dùng bữa", feeding: "Đang cho em bé ăn", playing: "Đang chơi",
    learning: "Đang học", resting: "Đang nghỉ ngơi", guarding: "Đang canh gác",
    tending_herbs: "Đang chăm dược liệu", cultivating: "Đang tu luyện",
    traveling: "Đang đi đến nơi làm việc", waiting_food: "Đang chờ bữa",
    waiting_market: "Đang đợi ở chợ", sleeping: "Đang ngủ",
    visiting_market: "Đang ghé chợ", working: "Đang làm việc", dependent: "Đang được bế",
    delivering_meals: "Đang mang thức ăn",
    harvesting_herbs: "Đang hái dược liệu", delivering_herbs: "Đang mang thuốc về dược phòng",
    preparing_remedy: "Đang bào chế thuốc", taking_remedy: "Đang dùng thuốc",
};
const npcActivity = (n) => {
    const task = n.task === "traveling"
        ? (activities[n.activity] || npcTasks.traveling)
        : (n.task && npcTasks[n.task]);
    const detail = task || activities[n.activity] || n.activity;
    const carrying = (state.npcs ?? []).some(child => currentSceneNpc(child, state.world_id) && child.carried_by === n.id && npcAgeGroup(child) === "infant");
    return carrying && n.task !== "feeding" ? detail + " · Bế em bé" : detail;
};
function setMeter(id, v, max, t) {
    setWidth($(id), (v / max) * 100);
    setText($(id + "Text"), t);
}
let logId = -1, hotbarLegend = "";
const skillButtons = Array.from(document.querySelectorAll(".skill[data-skill]"));
const skillCooldowns = new Map();
function updateHotbar() {
    const defs = skillInfo();
    const touch = touchMode(), arc = effectiveLoadout(), mounted = state.traversal?.mode !== undefined && state.traversal.mode !== "ground";
    const currentLegend = JSON.stringify([
        state.player.equipped_weapon, state.player.learned_skills, document.documentElement.dataset.control, arc, state.traversal?.mode, state.traversal?.selected, state.traversal?.can_toggle, state.traversal?.reason,
        state.techniques?.map(t => [t.id, t.label, t.learned, t.available, t.cost, t.cooldown_seconds]),
    ]);
    if (currentLegend !== hotbarLegend) {
        hotbarLegend = currentLegend;
        for (const el of skillButtons) {
            const id = el.dataset.skill || "strike", def = defs[id], active = id === "mount" ? !!state.traversal?.can_toggle : learned(id);
            const arcIndex = arc.indexOf(id);
            el.hidden = id === "pill" || (loadoutSlots.includes(id) && !active) || (touch && loadoutSlots.includes(id) && arcIndex < 0);
            if (touch && arcIndex >= 0)
                el.dataset.arc = String(arcIndex);
            else
                delete el.dataset.arc;
            el.disabled = id === "mount" ? !state.traversal?.can_toggle : !!mounted;
            if (id === "mount")
                el.classList.toggle("mount-active", !!mounted);
            el.classList.toggle("locked", !active);
            setAttr(el, "aria-label", active
                ? `${def.name} · ${def.key}`
                : `${def.name} · Chưa học · tìm người truyền dạy`);
            el.title = id === "mount" ? def.description : mounted ? "Xuống ngựa/kiếm trước khi chiến đấu." : active ? def.description : "Chưa học. Hãy tìm người truyền dạy.";
            if (id === "mount")
                setAttr(el, "aria-label", def.name + " (V) · " + def.description);
            const canvas = el.querySelector("canvas[data-icon]");
            canvas.dataset.icon = def.icon || "";
            canvas.hidden = !def.icon;
            if (def.icon)
                drawIcon(canvas.getContext("2d"), def.icon);
            if (id !== "pill") {
                const mobilePrimary = id === "strike" && document.documentElement.dataset.control === "touch" && !isUnarmed();
                const label = mobilePrimary ? weaponName(state.player.equipped_weapon) : touch && id === "dodge" ? "Lướt" : def.name;
                setText(el.querySelector("span"), label);
                if (mobilePrimary)
                    setAttr(el, "aria-label", `${label} · Đánh thường`);
            }
            el.dataset.actionLabel = el.getAttribute("aria-label") || def.name;
            const lock = el.querySelector(".skill-lock");
            if (lock)
                lock.hidden = active;
        }
    }
    for (const el of document.querySelectorAll("[data-empty-arc]")) {
        el.hidden = !touch || !!arc[Number(el.dataset.emptyArc)];
        el.disabled = true;
    }
    syncDashUi();
    for (const el of skillButtons) {
        const id = el.dataset.skill || "strike", def = defs[id];
        const tracker = skillCooldowns.get(id) ?? new SkillCooldown();
        skillCooldowns.set(id, tracker);
        const cd = el.querySelector(".cd"), number = cd.querySelector("b");
        const charging = id === "dodge" && !!state.dodge_charge?.charging;
        const eligible = id !== "mount" && id !== "pill" && state.player.alive && !mounted && learned(id) && !el.hidden;
        const face = tracker.sample(state.cooldowns[def.cd] || 0, def.duration, eligible, id === "dodge", charging);
        cd.hidden = !face.visible;
        if (face.visible)
            cd.style.setProperty("--cooldown-sweep", (face.fraction * 360).toFixed(2) + "deg");
        else
            cd.style.removeProperty("--cooldown-sweep");
        setText(number, face.text);
        el.classList.toggle("cooling", face.visible);
        const technique = currentTechnique(id);
        // Keep unavailable distinct from cooling. No invented readiness rules:
        // use live technique cost/resource or the engine's own dodge reason.
        const insufficient = !!technique && (technique.resource === "qi" ? state.player.qi : state.player.stamina) < technique.cost;
        const reason = !state.player.alive ? "Cần hồi sinh" : mounted && id !== "mount" ? "Xuống ngựa/kiếm" : !eligible ? "" : !face.visible && !charging && id === "dodge" && !state.dodge_charge?.can_begin ? (state.dodge_charge?.reason || "Không thể lướt") : !face.visible && insufficient ? (technique?.resource === "qi" ? "Thiếu linh lực" : "Thiếu thể lực") : "";
        el.classList.toggle("action-unavailable", !!reason && !face.visible && id !== "mount");
        const label = id === "dodge" ? (el.getAttribute("aria-label") || def.name) : (el.dataset.actionLabel || def.name);
        setAttr(el, "aria-label", label + (face.visible ? " · Hồi chiêu " + face.text + " giây" : reason ? " · " + reason : ""));
    }
}
let quickSignature = "", quickPending = false;
const quickContacts = new Set();
function refreshQuickItems() {
    const rail = $("quickItems"), list = $("quickItemsList");
    const items = (state.item_catalog ?? []).filter(it => it.quick_action === "use_item" && Number(state.player.inventory[it.id] ?? 0) > 0);
    rail.hidden = items.length === 0;
    const mounted = state.traversal?.mode && state.traversal.mode !== "ground";
    const signature = JSON.stringify([items.map(it => [it.id, it.name, state.player.inventory[it.id]]), state.player.alive, mounted, quickPending]);
    if (signature === quickSignature)
        return;
    quickSignature = signature;
    for (const contact of quickContacts)
        contact.cancel();
    quickContacts.clear();
    list.replaceChildren();
    for (const it of items) {
        const info = catalogInfo(it.id), button = document.createElement("button");
        button.type = "button";
        button.className = "quick-item";
        const count = state.player.inventory[it.id] ?? 0;
        const reason = !state.player.alive ? "Cần hồi sinh" : mounted ? "Xuống ngựa/kiếm để dùng" : quickPending ? "Đang dùng" : "";
        button.disabled = !!reason;
        button.title = it.name + " · " + count + (reason ? " · " + reason : "");
        button.setAttribute("aria-label", button.title);
        if (info.icon) {
            const icon = document.createElement("canvas");
            icon.width = 28;
            icon.height = 28;
            icon.dataset.icon = info.icon;
            drawIcon(icon.getContext("2d"), info.icon);
            button.append(icon);
        }
        const label = document.createElement("span");
        label.textContent = it.name;
        const amount = document.createElement("b");
        amount.textContent = String(count);
        button.append(label, amount);
        const tap = new QuickTap(), viewport = () => innerWidth + "x" + innerHeight;
        quickContacts.add(tap);
        button.addEventListener("pointerdown", e => {
            if (!aimActive() && !dashGesture.active && e.button === 0)
                tap.start(e.pointerId, e.clientX, e.clientY, state.world_id, viewport(), performance.now());
        });
        button.addEventListener("pointermove", e => tap.move(e.pointerId, e.clientX, e.clientY));
        button.addEventListener("pointerup", e => tap.release(e.pointerId, e.clientX, e.clientY));
        button.addEventListener("pointercancel", e => tap.cancel(e.pointerId));
        button.onclick = async (e) => {
            const pointer = e.pointerType;
            const fromTouch = e.sourceCapabilities?.firesTouchEvents;
            const keyboard = e.detail === 0 && !pointer && !fromTouch;
            if (!keyboard && !tap.commit(pointer ? e.pointerId : undefined, state.world_id, viewport(), performance.now()))
                return;
            if (aimActive() || dashGesture.active || panel || worldMapDialog.open || zoneLoading || quickPending || button.disabled)
                return;
            quickPending = true;
            refreshQuickItems();
            const ok = await send({ type: "use_item", item: it.id });
            quickPending = false;
            refreshQuickItems();
            if (ok)
                showToast(state.last_message);
        };
        list.append(button);
    }
}
$("quickItemsToggle").onclick = () => {
    const list = $("quickItemsList"), open = list.hidden;
    list.hidden = !open;
    setAttr($("quickItemsToggle"), "aria-expanded", String(open));
};
function hud() {
    const p = state.player;
    refreshPortrait();
    if (panel === "appearance")
        refreshAppearanceAction();
    setText($("playerName"), p.name);
    setText($("realm"), state.realm_name);
    const derived = state.progression?.derived;
    const hpMax = derived?.max_hp ?? 100, qiMax = derived?.max_qi ?? 100, staminaMax = derived?.max_stamina ?? 100;
    setMeter("hp", p.hp, hpMax, `${Math.ceil(p.hp)}/${hpMax}`);
    setMeter("qi", p.qi, qiMax, `${Math.floor(p.qi)}/${qiMax}`);
    setMeter("stamina", p.stamina, staminaMax, `${Math.floor(p.stamina)}/${staminaMax}`);
    setWidth($("cult"), (p.cultivation / state.breakthrough_need) * 100);
    setText($("cultText"), `${Math.floor(p.cultivation)}/${state.breakthrough_need}`);
    setText($("cultState"), p.resting
        ? "Đang nghỉ ngơi · hồi sinh lực"
        : p.meditating
            ? "Đang vận công · hấp thu linh khí"
            : p.cultivation >= state.breakthrough_need
                ? "Đã đủ tu vi · Có thể đột phá"
                : "Chưa vận công");
    setText($("pillCount"), String(p.inventory.pill || 0));
    const [px, py] = playerGlobal();
    const z = state.elevation?.player_z_px ?? 0;
    const coordinateText = `X ${Math.round(px)} · Y ${Math.round(py)}${z !== 0 ? ` · Z ${Math.round(z)}` : ""}`;
    setText($("pos"), coordinateText);
    setAttr($("pos"), "title", coordinateText);
    const clock = formatWorldClock(state.world_day, state.world_hour);
    if (clock) {
        setAttr($("zoneMini"), "title", `${world.name} · ${clock.full}`);
        cv.dataset.worldClock = clock.full;
        setText($("worldClock"), clock.compact);
        setAttr($("worldClock"), "aria-label", clock.full);
    }
    // The live context is the only interaction affordance on the playfield.
    // Nearby ground drops already carry actual Rust can_pickup/can_harvest.
    const showContext = !panel && !worldMapDialog.open && !aimActive();
    let nearby = showContext ? nearbyTarget() : undefined;
    let capacityReason = "";
    if (showContext && !nearby && ready && !zoneLoading && state) {
        const raw = nearestPoi();
        if (raw && (capacityReason = resourceCapacityBlock(state, raw)))
            nearby = { kind: "poi", object: raw };
    }
    const context = $("context");
    context.hidden = !nearby;
    context.disabled = !!capacityReason;
    context.dataset.ground = String(nearby?.kind === "loot" || nearby?.kind === "corpse");
    let name = "", desc = "";
    if (nearby?.kind === "loot") {
        name = "Nhặt vật phẩm";
        desc = describeLoot(nearby.object.payload, state.item_catalog ?? []);
    }
    else if (nearby?.kind === "corpse") {
        name = "Thu lấy nguyên liệu";
        desc = describeCorpse(nearby.object, state.item_catalog ?? []);
    }
    else if (nearby?.kind === "npc") {
        name = "Trò chuyện · " + nearby.object.name;
        desc = npcActivity(nearby.object);
    }
    else if (nearby?.kind === "poi") {
        const poi = nearby.object;
        switch (poi.kind) {
            case "herb":
                name = "Hái · " + poi.name;
                break;
            case "ore":
                name = "Khai thác · " + poi.name;
                break;
            case "altar":
                name = (p.meditating ? "Ngừng vận công" : "Vận công") + " · " + poi.name;
                break;
            case "rest":
                name = p.resting ? "Ngừng nghỉ" : "Nghỉ tại giường";
                break;
            case "apothecary":
                name = poi.id === "herb_npc" ? "Luyện đan · Bách Thảo Đường" : "Luyện đan";
                break;
            case "blacksmith":
                name = poi.id === "forge_npc" ? "Luyện khí · Luyện Khí Phường" : "Luyện khí";
                break;
            case "trader":
                name = "Giao dịch · " + (poi.name.split(" · ").at(-1) ?? poi.name);
                break;
            default:
                name = poi.name;
                break; // authored doorway/stair name already describes traversal
        }
    }
    if (capacityReason)
        desc = capacityReason;
    setText($("contextName"), name);
    setText($("contextDesc"), desc);
    $("contextDesc").hidden = !desc;
    setAttr(context, "title", capacityReason || (nearby && "name" in nearby.object ? nearby.object.name : name));
    context.dataset.targetKind = nearby?.kind ?? "";
    context.dataset.targetId = nearby ? String(nearby.object.id) : "";
    $("death").hidden = p.alive;
    const deathStorage = $("deathStorage");
    if (!p.alive) {
        const st = state.storage;
        setText(deathStorage, st?.artifact?.bound ? "Vật trữ đã nhận chủ còn giữ lại." :
            st?.last_drop?.cause === "death" ? storageRecoveryText(st) :
                st && !st.artifact ? "Không có vật trữ. Có thể mua lại tại Trà Quán." : "");
    }
    if (panel === "guide")
        refreshJournal();
    updateHotbar();
    refreshQuickItems();
    if (panel === "cult") {
        const cultProgress = clamp(p.cultivation / Math.max(1, state.breakthrough_need) * 100, 0, 100);
        setWidth($("pCult"), cultProgress);
        setAttr($("cultProgressMeter"), "aria-valuemax", String(state.breakthrough_need));
        setAttr($("cultProgressMeter"), "aria-valuenow", String(clamp(p.cultivation, 0, state.breakthrough_need)));
        setText($("cultivationState"), p.meditating ? "Đang vận công" : "Chưa vận công");
        $("cultivationState").dataset.active = String(p.meditating);
        setText($("pCultText"), `${p.cultivation.toFixed(1)} / ${state.breakthrough_need}`);
        setText($("medButtonLabel"), p.meditating ? "Ngừng vận công" : "Vận công");
        setAttr($("medBtn"), "aria-label", p.meditating ? "Ngừng vận công (T)" : "Bắt đầu vận công (T)");
        const why = groundActionBlock(state);
        const med = $("medBtn"), br = $("breakBtn");
        med.disabled = !!why;
        med.title = why;
        const breakReady = p.cultivation + 0.001 >= state.breakthrough_need && p.realm < 2;
        br.disabled = !!why || !breakReady;
        br.title = why || (p.realm >= 2 ? "Cảnh giới tiếp theo chưa mở." : breakReady ? "Đủ tu vi để đột phá." : "Chưa đủ tu vi.");
        setText($("cultActionReason"), why || (p.realm >= 2 ? "Cảnh giới tiếp theo chưa mở." : breakReady ? "Đã đủ tu vi. Có thể đột phá." : "Cần thêm tu vi để đột phá."));
    }
    if (panel === "cult")
        refreshPotential();
    if (panel === "skill")
        refreshSkills();
    if (panel)
        refreshSharedGear();
    if (panel === "inventory")
        refreshInventory();
    if (panel === "craft")
        refreshCraft();
    if (panel === "guide")
        refreshGuideTasks();
}
function showToast(text) {
    const t = $("toast");
    t.textContent = text;
    t.style.opacity = "1";
    clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => (t.style.opacity = "0"), 2300);
}
function updateWorldLabels() {
    const crumb = $("zoneCrumb");
    if (crumb)
        setText(crumb, world.name);
    $("zoneMini").textContent = world.name;
    $("zoneMini").title = world.name;
    mini.setAttribute("aria-label", `Địa đồ quanh nhân vật · ${world.name} · Mở đại bản đồ`);
    mini.title = `${world.name} · Bấm/M để mở đại bản đồ; ngoài vùng tải màu tối`;
    document.title = `1W Alpha 0.26.1 · ${world.name}`;
    detectTouchControls();
}
function markConnected() {
    if (!connected) {
        connected = true;
        const status = $("serverStatus");
        if (status) {
            setText(status, "● Rust kết nối");
            status.classList.add("ok");
        }
    }
}
function markDisconnected(silent) {
    connected = false;
    const status = $("serverStatus");
    if (status) {
        setText(status, "Mất kết nối thử lại");
        status.classList.remove("ok");
    }
    if (!silent)
        showToast("Không kết nối được máy chủ.");
}
async function getJson(path) {
    const r = await fetch(path, { cache: "no-store" });
    if (!r.ok)
        throw new Error(`HTTP ${r.status}: ${path}`);
    return (await r.json());
}
function beginZoneLoad() {
    cancelDashCharge();
    cancelCombatAim(true);
    mouseKnown = false;
    swordStrikeClock.clear();
    swordArcClock.clear();
    renderedSwordArc = null;
    renderedStrike = null;
    delete cv.dataset.playerAttackFrame;
    delete cv.dataset.playerAttackFacing;
    delete cv.dataset.playerAttackId;
    delete cv.dataset.playerAttackKind;
    delete cv.dataset.playerMountMode;
    delete cv.dataset.playerMountFrame;
    delete cv.dataset.playerMountFacing;
    delete cv.dataset.playerMountAltitude;
    delete cv.dataset.playerMountGroundY;
    delete cv.dataset.playerMountPlatformY;
    delete cv.dataset.playerMountShadow;
    zoneLoading = true;
    zoneEpoch++;
    stream.abort();
    groundRasters.clear();
    releaseGround();
    $("zoneLoading").hidden = false;
    $("context").hidden = true;
    closePanel();
    keys.clear();
    inputQueued = false;
    prevVec = "";
    resetJoystick(undefined, false);
    mouse = { x: 0, y: 0 };
    touchAimKnown = false;
    touchAim.dx = 0;
    touchAim.dy = 1;
}
// State.world_id is authoritative. Static visual metadata comes from the small
// immutable manifest, not /api/world (which would send the entire zone).
let zoneRetryTimer = 0;
function scheduleZoneRecovery() {
    if (!zoneLoading || zoneRetryTimer)
        return;
    zoneRetryTimer = window.setTimeout(async () => {
        zoneRetryTimer = 0;
        if (!zoneLoading)
            return;
        try {
            await setState(await getJson("/api/state"));
        }
        catch (err) {
            console.error(err);
            scheduleZoneRecovery();
        }
    }, 1000);
}
async function setState(s) {
    if (s.time < latestTime && connected && !zoneLoading)
        return;
    if (!appearances.get(s.player.appearance?.preset_id) || appearanceBlocked)
        await prepareAppearance(s);
    appearances.pin(s.player.appearance.preset_id);
    const space = s.exterior?.space_id ?? s.world_id;
    if (!world || stream.spaceId !== space || zoneLoading) {
        const previous = world?.id;
        if (!zoneLoading)
            beginZoneLoad();
        // While this awaits, rendering and new commands are paused; there is
        // never an intermediate frame using new world coordinates on the old map.
        const loadingEpoch = zoneEpoch;
        await stream.init();
        if (loadingEpoch !== zoneEpoch)
            return;
        const zone = stream.manifest?.zones.find(z => z.zone_id === s.world_id);
        if (!zone || !s.chunk_interest || s.chunk_interest.zone_id !== zone.zone_id || s.chunk_interest.chunk_px !== zone.chunk_px)
            throw Error("Chunk metadata does not match authoritative state");
        if ((zone.space_id ?? zone.zone_id) !== space || s.exterior && String(originOf(zone)) !== String(s.exterior.origin_px))
            throw Error("Exterior transform mismatch");
        stream.reset(zone.zone_id, zone.width_px, zone.height_px);
        world = worldMeta(zone);
        state = s;
        latestTime = s.time;
        [shownX, shownY] = playerGlobal(s);
        resize();
        centerWorldCamera();
        npcShown.clear();
        npcAnimations.clear();
        boarAnimations.clock.clear();
        lastBoarAttack = null;
        delete cv.dataset.mobLastAttack;
        delete cv.dataset.mobLastHurt;
        npcTalkUntil.clear();
        stream.update(cameraRect(), s.chunk_interest);
        rebuildMiniBase(miniTransform());
        updateWorldLabels();
        zoneLoading = false;
        $("zoneLoading").hidden = true;
        if (ready) {
            hud();
            drawMini();
            if (previous !== world.id)
                showToast(`Đã đến ${world.name}`);
        }
    }
    else {
        const ownerChanged = world.id !== s.world_id;
        latestTime = s.time;
        state = s;
        if (ownerChanged) {
            cancelCombatAim(true);
            const zone = stream.manifest?.zones.find(z => z.zone_id === s.world_id);
            if (!zone || s.exterior && String(originOf(zone)) !== String(s.exterior.origin_px))
                throw Error("Missing or mismatched adjacent owner zone");
            world = worldMeta(zone);
            updateWorldLabels();
            miniDirty = true;
        }
    }
    if (!state.player.alive) {
        cancelCombatAim(true);
        cancelDashCharge();
        if (joystick.pointer !== null)
            resetJoystick(undefined, false);
    }
    else if (state.traversal?.mode && state.traversal.mode !== "ground")
        cancelDashCharge();
    else if (dashGesture.active?.accepted && state.dodge_charge && !state.dodge_charge.charging)
        cancelDashCharge(false);
    validateTargetLock();
    markConnected();
}
// Epoch only changes for a different physical space (interior/floor), not
// an outdoor owner seam. Local-target actions queued for the old owner are
// invalid after crossing; continuous direction input remains valid.
let commandTail = Promise.resolve();
function send(cmd, silent = false, before) {
    if (!ready || zoneLoading)
        return Promise.resolve(false);
    const epoch = zoneEpoch, owner = state.world_id;
    const dashEpoch = dashInputEpoch;
    const next = commandTail.then(async () => {
        if (epoch !== zoneEpoch || zoneLoading)
            return false;
        if (["dodge", "dodge_begin", "dodge_release", "dodge_gesture_begin", "dodge_gesture_release"].includes(cmd.type) && dashEpoch !== dashInputEpoch)
            return false;
        if (before && !await before())
            return false;
        if (["dodge", "dodge_begin", "dodge_release", "dodge_gesture_begin", "dodge_gesture_release"].includes(cmd.type) && dashEpoch !== dashInputEpoch)
            return false;
        if (!["input", "mount", "save", "respawn", "dodge_cancel"].includes(cmd.type)) {
            const why = groundActionBlock(state);
            if (why) {
                if (!silent)
                    showToast(why);
                return false;
            }
        }
        if (owner !== state.world_id && ["cast", "strike", "kick", "skill", "interact", "talk_npc", "learn_skill", "accept_quest", "turn_in_quest", "craft", "trade", "pickup_loot", "harvest_corpse", "use_item", "mount", "equip_mount", "drop_item", "drop_equipment", "drop_storage", "buy_storage"].includes(cmd.type))
            return false;
        // A map view only allows zero movement commands (also used to poll state).
        if (worldMapDialog.open && cmd.type !== "dodge_cancel" &&
            (cmd.type !== "input" || cmd.dx !== 0 || cmd.dy !== 0))
            return false;
        try {
            const r = await fetch("/api/command", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(cmd),
            });
            const j = await r.json();
            if (j.state)
                await setState(j.state);
            if (!j.ok && !silent)
                showToast(j.error || "Hành động chưa hợp lệ.");
            return !!j.ok;
        }
        catch (e) {
            markDisconnected(silent);
            if (zoneLoading)
                scheduleZoneRecovery();
            return false;
        }
    });
    commandTail = next.then(() => undefined, () => undefined);
    return next;
}
// Start this revision in Auto instead of inheriting an old HUD override.
const controlPreferenceKey = "1w-control-layout-v2";
const primaryTouch = window.matchMedia("(hover: none) and (pointer: coarse)");
const primaryDesktop = window.matchMedia("(hover: hover) and (pointer: fine)");
const anyFine = window.matchMedia("(any-pointer: fine)");
const anyHover = window.matchMedia("(any-hover: hover)");
const localTouchPreview = ["127.0.0.1", "localhost"].includes(location.hostname) &&
    new URLSearchParams(location.search).get("preview") === "touch";
function loadControlPreference() {
    try {
        const value = localStorage.getItem(controlPreferenceKey);
        if (value === "keyboard" || value === "touch")
            return value;
    }
    catch { /* Private browsing or a blocked storage area: session only. */ }
    return "auto";
}
let controlPreference = loadControlPreference();
let observedDesktopInput = false;
let observedTouchInput = false;
function autoControlLayout() {
    if (localTouchPreview)
        return "touch";
    if (observedDesktopInput || primaryDesktop.matches || (anyFine.matches && anyHover.matches))
        return "keyboard";
    // A real coarse contact is enough if capability APIs under-report touch.
    // Without a touchscreen, ambiguous pointer:none hosts remain PC.
    if (observedTouchInput || (navigator.maxTouchPoints > 0 &&
        (primaryTouch.matches || !anyFine.matches)))
        return "touch";
    return "keyboard";
}
function controlModeName(mode) { return mode === "touch" ? "Cảm ứng" : "PC"; }
function syncControlPreferenceUi() {
    const actual = document.documentElement.dataset.control || "keyboard";
    for (const select of document.querySelectorAll("[data-control-preference]")) {
        const auto = select.querySelector('option[value="auto"]');
        if (auto)
            auto.textContent = `Tự động · ${controlModeName(actual)}`;
        select.value = controlPreference;
        select.title = `Bố cục hiện tại: ${controlModeName(actual)}`;
    }
    const text = document.getElementById("controlModeStatus");
    if (text)
        text.textContent = `Đang dùng bố cục ${controlModeName(actual)}.`;
}
function detectTouchControls() {
    const mode = controlPreference === "auto" ? autoControlLayout() : controlPreference;
    const changed = document.documentElement.dataset.control !== mode;
    // Switching modes relinquishes old pointer captures/movement. Repeated
    // world-label refreshes do not interrupt a live joystick or skill gesture.
    if (changed && ready)
        cancelViewportInput();
    document.documentElement.dataset.control = mode;
    cv.setAttribute("aria-label", `Game ${world?.name || "Nhân Giới"}, dùng ${mode === "touch" ? "joystick để di chuyển" : "WASD để di chuyển, giữ Shift để chạy"}`);
    syncControlPreferenceUi();
    if (changed && ready) {
        updateHotbar();
        requestAnimationFrame(layoutSharedGear);
    }
}
function setControlPreference(value) {
    if (value !== "auto" && value !== "keyboard" && value !== "touch")
        return;
    controlPreference = value;
    if (value === "auto") {
        observedDesktopInput = false;
        observedTouchInput = false;
    }
    try {
        localStorage.setItem(controlPreferenceKey, value);
    }
    catch { /* session only */ }
    detectTouchControls();
}
function bindControlPreference(id) {
    const select = document.getElementById(id);
    if (select)
        select.onchange = () => setControlPreference(select.value);
    syncControlPreferenceUi();
}
detectTouchControls();
for (const media of [primaryTouch, primaryDesktop, anyFine, anyHover])
    media.addEventListener("change", detectTouchControls);
// Auto evidence is session-sticky: a real keyboard command or mouse on the
// playfield selects desktop, and incidental touches never flip a laptop back.
// No reflow under a pressed HUD button, an active aim, or a joystick contact.
window.addEventListener("keydown", e => {
    if (controlPreference !== "auto" || localTouchPreview || !e.isTrusted ||
        e.ctrlKey || e.altKey || e.metaKey || e.repeat || panel || worldMapDialog.open ||
        (e.target instanceof HTMLElement && e.target.matches("input,textarea,select,[contenteditable=true]")))
        return;
    if (!["w", "a", "s", "d", "q", "e", "r", "x", " ", "f", "v"].includes(e.key.toLowerCase()))
        return;
    if (!observedDesktopInput) {
        observedDesktopInput = true;
        detectTouchControls();
    }
}, { capture: true });
function observeFieldPointer(e) {
    if (controlPreference !== "auto" || localTouchPreview || !e.isTrusted || !ready ||
        panel || worldMapDialog.open || aimActive() || dashGesture.active || joystick.pointer !== null)
        return;
    if (e.pointerType === "mouse" && (e.type === "pointerdown" || (!e.buttons &&
        (Math.abs(e.movementX) + Math.abs(e.movementY) > 1)))) {
        if (!observedDesktopInput) {
            observedDesktopInput = true;
            detectTouchControls();
        }
    }
    else if (e.type === "pointerdown" && e.pointerType === "touch" && !observedDesktopInput &&
        !primaryDesktop.matches && !(anyFine.matches && anyHover.matches) && !observedTouchInput) {
        observedTouchInput = true;
        detectTouchControls();
    }
}
cv.addEventListener("pointerdown", observeFieldPointer, { capture: true });
cv.addEventListener("pointermove", observeFieldPointer, { capture: true });
const joystick = new FloatingJoystick();
const touchAim = { dx: 0, dy: 1 };
let touchAimKnown = false;
function setTouchAim(dx, dy) {
    const length = Math.hypot(dx, dy);
    if (length > 0.001) {
        touchAimKnown = true;
        touchAim.dx = dx / length;
        touchAim.dy = dy / length;
    }
}
const inputVector = () => {
    const stopped = { dx: 0, dy: 0, sprint: false };
    if (worldMapDialog.open)
        return stopped;
    const dx = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) + joystick.dx;
    const dy = (keys.has("s") ? 1 : 0) - (keys.has("w") ? 1 : 0) + joystick.dy;
    if (!state)
        return stopped;
    const [x, y] = playerGlobal();
    if (!chunkReady(x, y))
        return stopped;
    const n = Math.hypot(dx, dy);
    if (n > 0) {
        const tx = x + dx / n * 24, ty = y + dy / n * 24;
        if (stream.visible([tx, ty, tx + .01, ty + .01]).length && !chunkReady(tx, ty))
            return stopped;
    }
    return { dx, dy, sprint: !!state.sprint && n > 0 && !panel && !touchMode() && keys.has("shift") && ["w", "a", "s", "d"].some(k => keys.has(k)) };
};
const dashGesture = new DashGesture();
let dashInputEpoch = 0;
const dashBeginPromises = new WeakMap();
let dashPointerEl = null;
let dashCommitInFlight = false;
let dashGestureReleasesInFlight = 0;
let dashLocalCueUntil = 0, dashCueSuppressed = false;
const dashPressTimes = new WeakMap();
const enhancedDash = () => !!state?.dodge_charge?.double_window_seconds;
function awaitingSecondDash() { return !dashCueSuppressed && !state?.cooldowns?.dodge && (!!state?.dodge_charge?.pending_tap || performance.now() < dashLocalCueUntil); }
function dashSpace() { return state?.exterior?.space_id ?? state?.world_id ?? ""; }
function rawDashDirection() {
    const dx = (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) + joystick.dx;
    const dy = (keys.has("s") ? 1 : 0) - (keys.has("w") ? 1 : 0) + joystick.dy;
    const n = Math.hypot(dx, dy);
    return n > 0.001 ? { dx: dx / n, dy: dy / n } : { dx: 0, dy: 0 };
}
function fallbackDashDirection() {
    const d = rawDashDirection();
    if (Math.hypot(d.dx, d.dy) > 0)
        return d;
    return facingVector(state.player.facing);
}
function syncDashUi() {
    const button = document.querySelector('.skill[data-skill="dodge"]');
    const meter = button?.querySelector(".dash-charge-meter");
    const labelEl = button?.querySelector("span");
    if (!button || !meter || !labelEl || !state)
        return;
    const d = state.dodge_charge, charging = !!dashGesture.active && !!d?.charging;
    const pending = enhancedDash() && !dashGesture.active && awaitingSecondDash();
    if (state.cooldowns?.dodge)
        dashLocalCueUntil = 0;
    button.classList.toggle("dash-pending", pending);
    if (pending)
        cv.dataset.dashPending = "true";
    else
        delete cv.dataset.dashPending;
    meter.hidden = !charging;
    meter.style.setProperty("--dash-charge", String(d?.fraction ?? 0));
    button.classList.toggle("dash-held", !!dashGesture.active);
    if (charging) {
        setText(labelEl, Math.round(d.distance_px) + "px");
        button.setAttribute("aria-label", "Đang tụ lực lướt " + Math.round(d.distance_px) + " điểm");
    }
    else if (pending) {
        setText(labelEl, "×2");
        button.setAttribute("aria-label", "Chạm lần nữa để dịch chuyển nhanh");
    }
    else {
        setText(labelEl, touchMode() ? "Lướt" : "Thân pháp");
        button.setAttribute("aria-label", touchMode() ? (enhancedDash() ? "Lướt · chạm, giữ hoặc chạm hai lần" : "Lướt · chạm hoặc giữ") : "Thân pháp · Space lướt ngay");
    }
    if (charging) {
        cv.dataset.dashCharging = "true";
        cv.dataset.dashFraction = String(d.fraction);
        cv.dataset.dashDistance = String(d.distance_px);
        cv.dataset.dashCost = String(d.stamina_cost);
    }
    else {
        delete cv.dataset.dashCharging;
        delete cv.dataset.dashFraction;
        delete cv.dataset.dashDistance;
        delete cv.dataset.dashCost;
    }
}
function releaseDashCapture(contact) {
    const el = dashPointerEl;
    dashPointerEl = null;
    if (contact.source.kind === "pointer" && el?.hasPointerCapture(contact.source.id))
        el.releasePointerCapture(contact.source.id);
}
function cancelDashCharge(notify = true) {
    dashInputEpoch++;
    const hadPending = awaitingSecondDash() || dashGestureReleasesInFlight > 0;
    dashLocalCueUntil = 0;
    dashCueSuppressed = true;
    const contact = dashGesture.cancel();
    if (contact)
        releaseDashCapture(contact);
    syncDashUi();
    if (notify && (contact || hadPending || state?.dodge_charge?.pending_tap || state?.dodge_charge?.charging) && ready && !zoneLoading)
        void send({ type: "dodge_cancel" }, true);
}
function startDash(source, el) {
    if (!ready || zoneLoading || !state.player.alive || panel || worldMapDialog.open || dashCommitInFlight)
        return false;
    if (state.traversal?.mode && state.traversal.mode !== "ground") {
        showToast("Xuống ngựa/kiếm trước khi lướt.");
        return false;
    }
    // The next contact may arrive before the first release HTTP reply.
    // CommandTail serializes begin/release, and Rust is still authoritative.
    if (state.dodge_charge && !state.dodge_charge.can_begin && !(enhancedDash() && dashGestureReleasesInFlight > 0 && awaitingSecondDash())) {
        showToast(state.dodge_charge.reason || "Thân pháp đang hồi.");
        return false;
    }
    const d = fallbackDashDirection(), contact = dashGesture.start(source, dashSpace(), d, joystick.pointer);
    if (!contact)
        return false;
    dashPressTimes.set(contact, performance.now());
    dashCueSuppressed = false;
    cancelCombatAim();
    for (const q of quickContacts)
        q.cancel();
    if (source.kind === "pointer" && el) {
        dashPointerEl = el;
        try {
            el.setPointerCapture(source.id);
        }
        catch {
            cancelDashCharge(false);
            return false;
        }
    }
    const promise = state.dodge_charge ? send({ type: enhancedDash() ? "dodge_gesture_begin" : "dodge_begin", ...d }) : Promise.resolve(true);
    dashBeginPromises.set(contact, promise);
    void promise.then(ok => {
        if (dashGesture.active !== contact)
            return;
        if (ok) {
            dashGesture.accept(contact);
            syncDashUi();
        }
        else
            cancelDashCharge(false);
    });
    syncDashUi();
    return true;
}
function releaseDash(source) {
    const contact = dashGesture.release(source, dashSpace());
    if (!contact)
        return;
    releaseDashCapture(contact);
    const d = rawDashDirection(); // actual latest held keys/joystick; zero = Rust last charge direction
    if (enhancedDash()) {
        // Release physical contact immediately; enqueue authority release
        // synchronously behind its begin, not behind a network-response wait.
        if (!dashGesture.detachReleased(contact))
            return;
        const held = (performance.now() - (dashPressTimes.get(contact) ?? performance.now())) / 1000;
        dashLocalCueUntil = held <= (state.dodge_charge?.tap_max_seconds ?? 0.18) ? performance.now() + (state.dodge_charge?.double_window_seconds ?? 0.18) * 1000 : 0;
        dashGestureReleasesInFlight++;
        syncDashUi();
        void send({ type: "dodge_gesture_release", ...d }, false, () => dashBeginPromises.get(contact) ?? Promise.resolve(false)).then(ok => {
            if (!ok)
                dashLocalCueUntil = 0;
        }).finally(() => { dashGestureReleasesInFlight--; syncDashUi(); });
        return;
    }
    void (async () => {
        const ok = await (dashBeginPromises.get(contact) ?? Promise.resolve(false));
        if (!ok || dashGesture.active !== contact || contact.space !== dashSpace())
            return;
        if (!dashGesture.finish(contact))
            return;
        dashCommitInFlight = true;
        syncDashUi();
        try {
            if (state.dodge_charge)
                await send({ type: "dodge_release", ...d });
            else
                await send({ type: "dodge", ...(Math.hypot(d.dx, d.dy) > 0 ? d : contact.direction) });
        }
        finally {
            dashCommitInFlight = false;
            syncDashUi();
        }
    })();
}
function tapDash() { const source = { kind: "assistive" }; if (startDash(source))
    releaseDash(source); }
// Physical keyboard Space is a single immediate request, not a touch
// contact. Capture direction on down; keyup and auto-repeat never spend again.
// The existing Rust `dodge` command validates cooldown, stamina and collision.
let keyboardDashHeld = false;
function pressKeyboardDash(repeat) {
    if (repeat || keyboardDashHeld)
        return;
    keyboardDashHeld = true;
    if (!ready || zoneLoading || !state.player.alive || panel || worldMapDialog.open || dashCommitInFlight || dashGesture.active)
        return;
    if (state.traversal?.mode && state.traversal.mode !== "ground") {
        showToast("Xuống ngựa/kiếm trước khi lướt.");
        return;
    }
    // Do not reject from a possibly stale client cooldown snapshot. Rust
    // authoritatively decides readiness when this one physical press arrives.
    const d = fallbackDashDirection();
    cancelCombatAim();
    for (const q of quickContacts)
        q.cancel();
    dashCommitInFlight = true;
    void send({ type: "dodge", ...d }).finally(() => { dashCommitInFlight = false; syncDashUi(); });
}
async function sendInput() {
    if (!ready || zoneLoading)
        return;
    if (inputBusy) {
        inputQueued = true;
        return;
    }
    inputBusy = true;
    await send({ type: "input", ...inputVector() }, true);
    inputBusy = false;
    if (inputQueued) {
        inputQueued = false;
        void sendInput();
    }
}
let prevVec = "";
setInterval(() => {
    if (!ready || zoneLoading)
        return;
    const v = inputVector();
    const k = `${v.dx},${v.dy},${v.sprint}`;
    if (k !== "0,0,false" || k !== prevVec || !inputBusy) {
        if (!inputBusy)
            void sendInput();
    }
    prevVec = k;
}, 85);
let mouseKnown = false;
const castGesture = new AimGesture();
let gestureElement = null;
let keyboardAim = null;
let lockedTarget = null;
const aimCancel = $("aimCancel");
function touchMode() { return document.documentElement.dataset.control === "touch"; }
function currentPlayerDirection() {
    if (touchMode() && touchAimKnown)
        return { x: touchAim.dx, y: touchAim.dy };
    const d = facingVector(state.player.facing);
    return { x: d.dx, y: d.dy };
}
function aimTarget() {
    const [ox, oy] = activeOrigin();
    if (mouseKnown) {
        const x = camX + mouse.x;
        return { x: x - ox, y: logicalY(x, camY + mouse.y) - oy };
    }
    const d = currentPlayerDirection(), p = state.player;
    return { x: p.x + d.x * 90, y: p.y + d.y * 90 };
}
function aimedPointer() { return { mode: "pointer", ...aimTarget() }; }
function validCastSlot(slot, notify = true) {
    if (!ready || zoneLoading || worldMapDialog.open || !state.player.alive || dashGesture.active)
        return false;
    if (state.traversal?.mode && state.traversal.mode !== "ground") {
        if (notify)
            showToast("Xuống ngựa/kiếm trước khi chiến đấu.");
        return false;
    }
    if (slot === "q" && isUnarmed()) {
        if (notify)
            showToast("Trang bị vũ khí để dùng kỹ năng Q.");
        return false;
    }
    if (!learned(slot)) {
        if (notify)
            showToast("Chưa học chiêu này. Hãy tìm người truyền dạy.");
        return false;
    }
    return true;
}
function validateTargetLock() {
    if (!state || !lockedTarget)
        return;
    if (!state.mobs.some(m => m.id === lockedTarget && m.hp > 0) || !eligibleIds(state.cast_targets).has(lockedTarget))
        lockedTarget = null;
    cv.dataset.targetLock = lockedTarget ?? "";
}
function targetAtPointer(p) {
    const [ox, oy] = activeOrigin();
    return nearestSelectable(p, state.mobs.filter(m => chunkReady(m.x + ox, m.y + oy)), state.cast_targets);
}
function selectTargetLock(p) {
    const target = targetAtPointer(p);
    lockedTarget = target && target.id !== lockedTarget ? target.id : null;
    cv.dataset.targetLock = lockedTarget ?? "";
}
function aimActive() { return !!castGesture.active || !!keyboardAim; }
function syncAimUi() {
    aimCancel.hidden = !aimActive();
    if (aimCancel.hidden)
        aimCancel.classList.remove("is-canceling");
    for (const btn of skillButtons) {
        const slot = castGesture.active?.slot ?? keyboardAim?.slot;
        btn.classList.toggle("aim-active", !!slot && btn.dataset.skill === slot);
    }
    if (!aimActive()) {
        delete cv.dataset.aimSlot;
        delete cv.dataset.aimShape;
        delete cv.dataset.aimRange;
    }
}
function cancelCombatAim(clearLock = false) {
    const g = castGesture.cancel(), el = gestureElement;
    gestureElement = null;
    keyboardAim = null;
    if (g && el?.hasPointerCapture(g.pointer))
        el.releasePointerCapture(g.pointer);
    if (clearLock) {
        lockedTarget = null;
        cv.dataset.targetLock = "";
    }
    syncAimUi();
}
function dragScale() {
    const rect = cv.getBoundingClientRect();
    return [viewW / Math.max(1, rect.width), viewH / Math.max(1, rect.height)];
}
function defaultCastAim(slot, kind = "pointer") {
    validateTargetLock();
    const pointer = aimedPointer();
    return castAimMode(slot, kind, uiSettings.keyboardAutoAim, pointer, lockedTarget, state.cast_targets);
}
function sendCast(slot, aim) {
    if (!validCastSlot(slot))
        return;
    // New engine advertises authoritative targeting. Preserve old manual
    // commands only when opening a pre-aim build, without claiming auto aim.
    if (state.cast_targets !== undefined) {
        void send({ type: "cast", slot, aim });
        return;
    }
    let point = aimTarget();
    if (aim.mode === "pointer")
        point = { x: aim.x, y: aim.y };
    else if (aim.mode === "direction")
        point = { x: state.player.x + aim.dx * 90, y: state.player.y + aim.dy * 90 };
    else if (touchMode()) {
        const d = currentPlayerDirection();
        point = { x: state.player.x + d.x * 90, y: state.player.y + d.y * 90 };
    }
    if (slot === "strike" || slot === "kick")
        void send({ type: slot, ...point });
    else
        void send({ type: "skill", slot, ...point });
}
function useSkill(s, aim, source = "pointer") {
    if (!ready || zoneLoading || !state.player.alive || worldMapDialog.open)
        return;
    if (s === "mount") {
        cancelDashCharge();
        if (state.traversal?.can_toggle) {
            cancelCombatAim();
            void send({ type: "mount" });
        }
        else
            showToast(state.traversal?.reason || "Chọn phương tiện tại Nhân vật · Trang bị → Quản lý ngự hành.");
        return;
    }
    if (state.traversal?.mode && state.traversal.mode !== "ground") {
        showToast("Xuống ngựa/kiếm trước khi chiến đấu.");
        return;
    }
    if (dashGesture.active && s !== "dodge")
        return;
    if (isCastSlot(s)) {
        sendCast(s, aim ?? defaultCastAim(s, source));
        return;
    }
    if (s === "dodge")
        tapDash();
    else if (s === "pill")
        void send({ type: "use_item", item: "pill" });
}
function drawCombatAim(c) {
    const active = castGesture.active, slot = active?.slot ?? keyboardAim?.slot;
    const [ox, oy] = activeOrigin();
    const locked = lockedTarget && state.mobs.find(m => m.id === lockedTarget && m.hp > 0);
    if (locked && eligibleIds(state.cast_targets).has(locked.id)) {
        c.save();
        c.strokeStyle = "#e4c58d";
        c.lineWidth = 1.3;
        c.setLineDash([4, 3]);
        c.beginPath();
        c.ellipse(locked.x + ox, py(locked.x + ox, locked.y + oy) - 5, 15, 10, 0, 0, Math.PI * 2);
        c.stroke();
        c.restore();
    }
    if (!slot || !validCastSlot(slot, false))
        return;
    const row = currentTechnique(slot), geo = previewGeometry(row);
    if (!geo)
        return; // never invent hit geometry from a legacy/unknown engine
    const [px, gy] = playerGlobal();
    const [sx, sy] = dragScale();
    let aim;
    if (active?.dragged)
        aim = castGesture.vector(sx, sy, currentPlayerDirection());
    else if (active && active.touch)
        aim = autoAim(slot, lockedTarget, state.cast_targets);
    else
        aim = aimedPointer();
    const pendingAuto = aim.mode === "auto";
    if (aim.mode === "auto") {
        const id = aim.target_id ?? state.cast_targets?.[slot]?.[0];
        const mob = state.mobs.find(m => m.id === id && m.hp > 0);
        aim = mob ? direction(mob.x + ox - px, mob.y + oy - gy) : direction(currentPlayerDirection().x, currentPlayerDirection().y);
    }
    if (aim.mode === "pointer")
        aim = direction(aim.x + ox - px, aim.y + oy - gy, currentPlayerDirection());
    if (aim.mode !== "direction")
        return;
    const theta = Math.atan2(aim.dy, aim.dx);
    const arc = (x, y, r, a, b, move) => {
        const n = Math.max(8, Math.ceil((b - a) * r / 4));
        for (let i = 0; i <= n; i++) {
            const t = a + (b - a) * i / n, xx = x + Math.cos(t) * r, yy = py(xx, y + Math.sin(t) * r);
            if (i === 0 && move)
                c.moveTo(xx, yy);
            else
                c.lineTo(xx, yy);
        }
    };
    const canceling = active && inBox(active.x, active.y, aimCancel.getBoundingClientRect());
    aimCancel.classList.toggle("is-canceling", !!canceling);
    c.save();
    c.lineWidth = 1;
    c.strokeStyle = canceling ? "#c59a97" : "#d9cfac";
    c.fillStyle = canceling ? "rgba(183,103,94,.12)" : "rgba(201,201,166,.13)";
    c.globalAlpha = .9;
    if (geo.shape === "self") {
        // Self effect has no attack range; mark only player's feet.
        c.beginPath();
        arc(px, gy, 8, 0, Math.PI * 2, true);
        c.stroke();
    }
    else if (geo.shape === "circle") {
        c.beginPath();
        arc(px, gy, geo.radius, 0, Math.PI * 2, true);
        c.fill();
        c.stroke();
    }
    else {
        c.setLineDash([3, 4]);
        c.beginPath();
        arc(px, gy, geo.radius, 0, Math.PI * 2, true);
        c.stroke();
        c.setLineDash([]);
        // Exact hit cone and near-contact omni radius from the authority.
        if (!pendingAuto || state.cast_targets?.[slot]?.length) {
            c.beginPath();
            c.moveTo(px, py(px, gy));
            arc(px, gy, geo.radius, theta - geo.halfAngle, theta + geo.halfAngle, false);
            c.closePath();
            c.fill();
            c.stroke();
            if (geo.nearRadius > 0) {
                c.beginPath();
                arc(px, gy, geo.nearRadius, 0, Math.PI * 2, true);
                c.stroke();
            }
            c.beginPath();
            c.moveTo(px, py(px, gy));
            c.lineTo(px + aim.dx * geo.radius, py(px + aim.dx * geo.radius, gy + aim.dy * geo.radius));
            c.stroke();
        }
    }
    c.restore();
    cv.dataset.aimSlot = slot;
    cv.dataset.aimShape = geo.shape;
    cv.dataset.aimRange = String(geo.radius);
}
async function interact() {
    if (!ready || zoneLoading || panel || worldMapDialog.open || aimActive())
        return;
    const why = groundActionBlock(state);
    if (why) {
        showToast(why);
        return;
    }
    const nearby = nearbyTarget();
    if (!nearby) {
        showToast("Không có thao tác khả dụng ở gần.");
        return;
    }
    if (nearby.kind === "loot") {
        if (await send({ type: "pickup_loot", drop_id: nearby.object.id }))
            showToast(state.last_message);
        return;
    }
    if (nearby.kind === "corpse") {
        if (await send({ type: "harvest_corpse", corpse_id: nearby.object.id }))
            showToast(state.last_message);
        return;
    }
    if (nearby.kind === "npc") {
        const npcId = nearby.object.id;
        const talkZone = world.id;
        if (await send({ type: "talk_npc", npc_id: npcId })) {
            if (world.id === talkZone)
                npcTalkUntil.set(npcId, performance.now() + 1400);
            showToast(state.last_message);
            if ((state.skill_lessons ?? []).some(lesson => lesson.source_id === npcId)) {
                openPanel("skill", { refresh: true });
                showSkillTeacher(npcId);
            }
            else if ((state.profession_lessons ?? []).some(lesson => lesson.kind === "npc" && lesson.source_id === npcId && lesson.can_learn)) {
                openPanel("craft", { refresh: true });
                showProfessionDiscovery(npcId);
            }
            else if ((state.npc_quests ?? []).some(quest => quest.npc_id === npcId && quest.status !== "completed")) {
                guideNpc = npcId;
                openPanel("guide");
                showGuideTasks(true);
            }
        }
        return;
    }
    const p = nearby.object;
    if (["apothecary", "blacksmith", "trader"].includes(p.kind)) {
        openPanel("craft");
        showProfessionService(p.kind === "apothecary" ? "alchemy" : p.kind === "blacksmith" ? "smithing" : "commerce", p.id);
    }
    await send({ type: "interact" });
}
const worldMapDialog = $("worldMapDialog");
const worldMapFrame = $("worldMapFrame");
let worldMapReturnFocus = null;
function setMapExpanded(open) {
    mini.setAttribute("aria-expanded", String(open));
}
function syncAtlasContext() {
    const atlas = worldMapFrame.contentDocument;
    if (!atlas?.getElementById("map"))
        return;
    // Read-only snapshot in local-plane px; never invent a macro player point.
    const exterior = state.exterior?.space_id === "thanh_khe_exterior";
    const localZone = exterior ? state.world_id : "";
    atlas.body.dataset.localMapVisible = "true";
    atlas.body.dataset.localMapZone = localZone;
    atlas.body.dataset.localMapPosition = exterior ? JSON.stringify(playerGlobal()) : "";
    atlas.dispatchEvent(new CustomEvent("local-map-context"));
}
function backFromLocalAtlas() {
    const atlas = worldMapFrame.contentDocument;
    const local = atlas?.getElementById("localAtlas");
    if (!local || local.hidden)
        return false;
    atlas?.getElementById("localBack")?.click();
    return true;
}
function openMap(trigger) {
    if (worldMapDialog.open) {
        worldMapDialog.close();
        return;
    }
    if (!ready || zoneLoading)
        return;
    cancelDashCharge();
    cancelCombatAim();
    if (inventoryDetailOpen)
        closeInventoryDetail(true);
    worldMapReturnFocus = trigger ?? document.activeElement;
    keys.clear();
    resetJoystick(undefined, false);
    inputQueued = false;
    worldMapDialog.showModal();
    // Queue a stop after any movement already sent to the real game engine.
    void send({ type: "input", dx: 0, dy: 0, sprint: false }, true);
    setMapExpanded(true);
    $("worldMapClose").focus();
    // Reuse the same frame so zoom and selection survive closing/reopening.
    if (!worldMapFrame.hasAttribute("src"))
        worldMapFrame.src = "./world-map.html";
    else
        syncAtlasContext();
}
function mapCloseKey(e) {
    const k = e.key.toLowerCase();
    const target = e.target;
    const editing = typeof target?.closest === "function" &&
        target.closest("input,textarea,select,[contenteditable]");
    if (k !== "escape" &&
        (k !== "m" || editing || e.repeat || e.ctrlKey || e.altKey || e.metaKey))
        return;
    e.preventDefault();
    if (k === "escape" && backFromLocalAtlas())
        return;
    if (worldMapDialog.open)
        worldMapDialog.close();
}
$("worldMapClose").onclick = e => {
    if (e.detail !== 0)
        worldMapReturnFocus = cv;
    worldMapDialog.close();
};
worldMapDialog.addEventListener("cancel", e => { if (backFromLocalAtlas())
    e.preventDefault(); });
worldMapDialog.addEventListener("close", () => {
    if (worldMapDialog.open)
        return;
    setMapExpanded(false);
    const atlas = worldMapFrame.contentDocument;
    if (atlas?.getElementById("map")) {
        atlas.body.dataset.localMapVisible = "false";
        atlas.dispatchEvent(new CustomEvent("local-map-context"));
    }
    const target = worldMapReturnFocus;
    worldMapReturnFocus = null;
    (target?.isConnected && target !== document.body ? target : cv).focus();
});
// Events inside an iframe do not bubble to its parent; this is our own
// same-origin atlas, so listen in the frame without changing its runtime data.
worldMapFrame.addEventListener("load", () => {
    const atlas = worldMapFrame.contentDocument;
    if (!atlas?.getElementById("map"))
        return;
    atlas.addEventListener("keydown", mapCloseKey, true);
    if (worldMapDialog.open)
        syncAtlasContext();
    const nav = atlas.querySelector("header");
    if (nav)
        nav.style.display = "none";
    // Remove the standalone title's height reservation, keeping responsive layout.
    const atlasLayout = atlas.querySelector(".layout");
    if (atlasLayout) {
        const sizing = atlas.createElement("style");
        sizing.textContent =
            "@media (min-width:781px){.layout{height:100dvh;min-height:0}}";
        atlas.head.append(sizing);
    }
});
const bagFilters = [
    ["all", "Tất cả"],
    ["equipment", "Trang bị"],
    ["currency", "Linh thạch"],
    ["material", "Nguyên liệu"],
    ["consumable", "Tiêu hao"],
    ["mount", "Ngự hành"],
];
let inventorySelected = "", inventorySignature = "", inventoryBusy = false, inventoryDetailOpen = false, storageManageOpen = false, inventoryGearOpen = false, inventoryFilter = "all", inventoryQuery = "";
let inventoryDetailReturn = null;
let inventoryDetailOwner = "bag", inventoryBagSelected = "";
let gearSignature = "", gearWeaponPickerOpen = false, gearWeaponPickerSignature = "", gearShopOpen = false, gearShopSignature = "";
let currencyDropKey = "", currencyDropArmed = "";
let gearPickerSlot = "right_hand", inventoryDetailSlot = null;
let inventoryPage = 0;
const inventoryPageSize = 60;
function bagSearchKey(value) {
    return value
        .toLocaleLowerCase("vi")
        .normalize("NFD")
        .replace(/\p{M}/gu, "")
        .replace(/đ/g, "d")
        .trim();
}
function visibleInventoryEntries(entries) {
    const terms = bagSearchKey(inventoryQuery).split(/\s+/u).filter(Boolean);
    return entries.filter((entry) => {
        if (inventoryFilter !== "all" && entry.category !== inventoryFilter)
            return false;
        if (!terms.length)
            return true;
        const key = bagSearchKey(entry.name);
        return terms.every((term) => key.includes(term));
    });
}
let panelReturnFocus = null;
function inventoryEntries() {
    const p = state.player;
    const gear = p.equipment_instances;
    const weapons = gear ? gear.map(g => {
        const weapon = weaponCatalog[g.item_id], info = catalogInfo(g.item_id);
        return { key: `gear:${g.id}`, id: g.item_id, kind: weapon ? "weapon" : "gear", category: "equipment", instanceId: g.id,
            name: weapon ? weaponName(g.item_id) : info.name, description: weapon?.description || "Trang bị sở hữu. Dùng đúng ô tương thích do hệ thống xác nhận.",
            icon: weapon?.icon || info.icon, quantity: 1, rank: g.rank };
    }) : Object.entries(p.weapons || {}).filter(([id, rank]) => id !== "unarmed" && rank > 0).map(([id, rank]) => ({
        key: `weapon:${id}`, id, kind: "weapon", category: "equipment", name: weaponName(id),
        description: weaponCatalog[id]?.description || "Vũ khí sở hữu.", icon: weaponCatalog[id]?.icon, quantity: 1, rank,
    }));
    const items = Object.entries(p.inventory).filter(([id, quantity]) => quantity > 0 && id !== "spirit_stone").map(([id, quantity]) => {
        const info = catalogInfo(id);
        return { key: `item:${id}`, id, kind: "item", category: info.category, name: info.name,
            description: info.description, icon: info.icon, quantity };
    });
    // One authoritative balance, projected into physical bag stacks by Rust.
    // Never mint a parallel inventory entry or an auxiliary wallet tile.
    const coins = state.storage?.slot_runs.find(r => r.item_id === "spirit_stone");
    const currency = p.spirit_stones > 0 && coins ? [{ key: "item:spirit_stone", id: "spirit_stone", kind: "currency", category: "currency", name: "Linh thạch",
            description: "Linh thạch dùng để giao dịch, tính ô và cân nặng hành trang.", icon: "item-spirit_stone", quantity: coins.quantity }] : [];
    return [...currency, ...weapons, ...items];
}
function gearSlot(id) { return state.equipment?.slots.find(slot => slot.id === id); }
function equippedGearSlot(entry) { return entry.instanceId ? state.equipment?.slots.find(slot => slot.instance_id === entry.instanceId) : undefined; }
function equipmentEntry(entry) { return entry.kind === "weapon" || entry.kind === "gear"; }
function equippedEntry(entry) {
    if (!equipmentEntry(entry) || !entry.instanceId)
        return false;
    const ids = state.storage?.equipped_instance_ids;
    return ids ? ids.includes(entry.instanceId) : !!equippedGearSlot(entry) || entry.instanceId === state.storage?.active_equipment_id;
}
function selectedEquippedEntry() {
    const right = gearSlot("right_hand")?.instance_id ?? state.storage?.active_equipment_id;
    return inventoryEntries().find(e => equipmentEntry(e) && e.instanceId === right);
}
function compatibleGearSlots(entry) { return state.equipment?.slots.filter(slot => slot.compatible_instances.some(c => c.id === entry.instanceId) || slot.instance_id === entry.instanceId) ?? []; }
/** Backend projects stack runs; this view only slices them into physical cells.
 * No client-side capacity rule or acceptance estimate. Legacy overflow is paged.
 */
function carryProjection() {
    const st = state.storage, all = inventoryEntries(), entries = visibleInventoryEntries(all);
    const runs = st?.slot_runs ?? [];
    const countedIds = new Set(runs.map(run => run.item_id));
    const groups = [];
    for (const entry of entries) {
        if (equipmentEntry(entry) && !equippedEntry(entry))
            groups.push({ entry, count: 1 });
        if (entry.kind === "item" || entry.kind === "currency") {
            const run = runs.find(row => row.item_id === entry.id);
            if (run && run.occupied_slots > 0)
                groups.push({ entry, count: run.occupied_slots, run });
        }
    }
    const auxiliary = entries.filter(entry => entry.kind === "item" && !countedIds.has(entry.id));
    const filtered = inventoryFilter !== "all" || !!inventoryQuery.trim();
    const occupied = groups.reduce((total, row) => total + row.count, 0);
    const total = filtered ? occupied : Math.max(st?.slot_capacity ?? 0, st?.used_slots ?? 0);
    return { st, groups, auxiliary, filtered, occupied, total };
}
function physicalBagEntry(group, index) {
    if (!group.run)
        return group.entry;
    const run = group.run;
    return { ...group.entry, key: index === 0 ? group.entry.key : group.entry.key + ":stack:" + index,
        quantity: Math.min(run.stack_limit, run.quantity - index * run.stack_limit), stackIndex: index,
        stackLimit: run.stack_limit, unitWeightGrams: run.unit_weight_grams, totalQuantity: run.quantity };
}
function selectedBagEntry(key) {
    const projection = carryProjection();
    for (const group of projection.groups) {
        if (group.entry.key === key)
            return physicalBagEntry(group, 0);
        if (group.run && key.startsWith(group.entry.key + ":stack:")) {
            const index = Number(key.slice((group.entry.key + ":stack:").length));
            if (Number.isInteger(index) && index > 0 && index < group.count)
                return physicalBagEntry(group, index);
        }
    }
    return projection.auxiliary.find(entry => entry.key === key)
        ?? visibleInventoryEntries(inventoryEntries()).find(entry => entry.key === key && equippedEntry(entry));
}
function carryKg(grams) {
    return (grams / 1000).toLocaleString("vi", { minimumFractionDigits: 0, maximumFractionDigits: 3 }) + " kg";
}
function bagTiles() { return Array.from($("panelBody").querySelectorAll("button[data-inv-key]")); }
function makeIcon(icon) {
    const c = document.createElement("canvas");
    c.width = 56;
    c.height = 56;
    c.dataset.icon = icon || "";
    c.hidden = !icon;
    c.setAttribute("aria-hidden", "true");
    return c;
}
function inventoryButton(entry) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "item bag-slot";
    btn.dataset.invKey = entry.key;
    btn.title = entry.name;
    if (equipmentEntry(entry) && entry.rank !== undefined)
        btn.dataset.rank = String(entry.rank);
    const badge = document.createElement("em");
    badge.textContent =
        equipmentEntry(entry) ? `P${entry.rank}` : String(entry.quantity);
    const title = document.createElement("small");
    title.className = "bag-item-name";
    title.textContent = entry.name;
    title.title = entry.name;
    btn.append(badge, makeIcon(entry.icon), title);
    if (equippedEntry(entry)) {
        const equipped = document.createElement("small");
        equipped.className = "equipped-tag";
        equipped.textContent = "Đang trang bị";
        equipped.title = "Trang bị đang sử dụng";
        btn.append(equipped);
    }
    btn.setAttribute("aria-label", `${entry.name}, ${equipmentEntry(entry) ? `phẩm ${entry.rank}` : entry.kind === "currency" ? `${entry.quantity} linh thạch trong ô` : `${entry.quantity} vật phẩm`}`);
    btn.addEventListener("click", () => {
        openInventoryDetail(entry.key, btn);
    });
    return btn;
}
/** One persistent sibling drawer. Position against real panel bounds,
 * never change the panel's width, tab body, camera or inventory grid. */
function gearDrawerVisible() { return !!panel && inventoryGearOpen && !$("characterGearDrawer")?.hidden; }
function syncGearInert() {
    const body = $("panelBody"), drawerBody = $("bagCharacterDetails"), drawer = $("characterGearDrawer"), detail = $("bagDetail");
    const overlay = gearDrawerVisible() && drawer?.dataset.dock === "overlay";
    const detailOverlay = inventoryDetailOpen && !detail?.hidden && detail?.dataset.dock === "overlay";
    body.inert = overlay || (detailOverlay && inventoryDetailOwner === "bag");
    if (drawerBody)
        drawerBody.inert = !!(detailOverlay && inventoryDetailOwner === "gear");
}
function layoutSharedGear() {
    const toggle = $("bagGearToggle"), drawer = $("characterGearDrawer");
    if (!toggle || !drawer)
        return;
    toggle.hidden = !panel;
    drawer.hidden = !panel || !inventoryGearOpen;
    if (!panel) {
        syncGearInert();
        return;
    }
    const view = $("view").getBoundingClientRect(), box = $("panel").getBoundingClientRect();
    const head = $("panel").querySelector(".panel-head")?.getBoundingClientRect();
    const relLeft = box.left - view.left, relTop = box.top - view.top, headerBottom = (head?.bottom ?? box.top + 50) - view.top;
    // Desktop has room for a useful 260–320px separate paper doll. Touch
    // landscape/narrow desktops use an overlay below the unchanged tab rail.
    const pad = 6, handle = touchMode() ? 44 : 34, minWidth = 286;
    const side = relLeft >= minWidth + handle + pad;
    const width = side ? Math.min(362, relLeft - handle - pad) : box.width;
    drawer.dataset.dock = side ? "left" : "overlay";
    toggle.dataset.dock = side ? "left" : "overlay";
    $("panel").dataset.gearDock = side ? "left" : "overlay";
    const pos = (el, left, top, w, h) => {
        el.style.left = Math.round(left) + "px";
        el.style.top = Math.round(top) + "px";
        el.style.width = Math.round(w) + "px";
        if (h !== undefined)
            el.style.height = Math.max(0, Math.round(h)) + "px";
    };
    if (side) {
        $("panel").style.setProperty("--gear-header-reserve", "0px");
        const drawerLeft = relLeft - width;
        pos(drawer, drawerLeft, relTop, width, box.height);
        pos(toggle, inventoryGearOpen ? drawerLeft : relLeft - handle, relTop, handle, 44);
    }
    else {
        // Narrow screen: place the 44px (touch) target alongside the fixed header,
        // consuming only the portion that intersects the tab rail. At 320px the
        // viewport's outer margin supplies the rest of the hit area, so every
        // 44px tab and the close control still fits without covering body controls.
        pos(drawer, relLeft, headerBottom, width, box.bottom - view.top - headerBottom);
        const handleLeft = Math.max(0, relLeft - handle), headLeft = (head?.left ?? box.left) - view.left;
        const headerReserve = Math.max(0, handleLeft + handle - headLeft);
        $("panel").style.setProperty("--gear-header-reserve", Math.ceil(headerReserve) + "px");
        pos(toggle, inventoryGearOpen ? relLeft : handleLeft, inventoryGearOpen ? headerBottom : (head?.top ?? box.top) - view.top + Math.max(0, ((head?.height ?? 50) - 44) / 2), handle, 44);
        if (inventoryGearOpen && inventoryDetailOwner === "bag" && inventoryDetailOpen)
            closeInventoryDetail(false);
    }
    const label = inventoryGearOpen ? "Ẩn nhân vật và trang bị" : "Hiện nhân vật và trang bị";
    setAttr(toggle, "aria-expanded", String(inventoryGearOpen));
    setAttr(toggle, "aria-label", label);
    toggle.title = label;
    if (inventoryDetailOpen)
        positionInventoryDetail();
    syncGearInert();
}
function selectedDetailEntry(key) {
    if (inventoryDetailOwner === "gear")
        return inventoryEntries().find(e => e.key === key);
    return selectedBagEntry(key);
}
function detailAllowed() { return !!panel && (inventoryDetailOwner === "gear" ? gearDrawerVisible() : panel === "inventory"); }
function detailReturnTarget(key, prior) {
    if (prior?.isConnected && prior.getClientRects().length)
        return prior;
    if (inventoryDetailOwner === "gear")
        return $("bagGearToggle");
    return bagTiles().find(b => b.dataset.invKey === key) || $("bagSearch") || $("bagGearToggle");
}
function positionInventoryDetail() {
    const detail = document.getElementById("bagDetail");
    if (!detail || detail.hidden || !detailAllowed())
        return;
    const view = $("view").getBoundingClientRect(), drawer = $("characterGearDrawer");
    const owner = inventoryDetailOwner === "gear" ? drawer : $("panel"), box = owner.getBoundingClientRect();
    const head = owner.querySelector(inventoryDetailOwner === "gear" ? ".gear-drawer-head" : ".panel-head")?.getBoundingClientRect();
    const visible = window.visualViewport;
    const vh = Math.min(view.height, visible?.height ?? view.height), vw = Math.min(view.width, visible?.width ?? view.width);
    const pad = 8, gap = 7, maxWidth = 270;
    // A bag detail never covers an open side drawer. Use free space further
    // left, or overlay its own origin if the viewport cannot fit three windows.
    const gearSide = gearDrawerVisible() && drawer.dataset.dock === "left";
    let leftBoundary = gearSide ? Math.min(box.left, drawer.getBoundingClientRect().left) : box.left;
    const toggle = $("bagGearToggle");
    if (toggle && !toggle.hidden && toggle.dataset.dock === "left")
        leftBoundary = Math.min(leftBoundary, toggle.getBoundingClientRect().left);
    const leftSpace = leftBoundary - view.left;
    const side = leftSpace >= maxWidth + gap + pad;
    const w = Math.max(120, Math.min(maxWidth, side ? leftSpace - gap - pad : Math.min(box.width - 2 * pad, vw - 2 * pad)));
    const top = side ? Math.max(pad, box.top - view.top + 4) : Math.max(pad, (head?.bottom ?? box.top) - view.top + pad);
    const safeTop = Math.max(pad, Math.min(top, vh - 100));
    const maxHeight = Math.max(80, Math.min(vh - pad, side ? vh - pad : box.bottom - view.top - pad) - safeTop);
    detail.dataset.dock = side ? "left" : "overlay";
    detail.dataset.owner = inventoryDetailOwner;
    detail.style.width = w + "px";
    detail.style.left = (side ? leftSpace - gap - w : clamp(box.left - view.left + (box.width - w) / 2, pad, vw - w - pad)) + "px";
    detail.style.top = safeTop + "px";
    detail.style.maxHeight = maxHeight + "px";
    syncGearInert();
    const body = inventoryDetailOwner === "gear" ? $("bagCharacterDetails") : $("panelBody");
    if (!side && body.contains(document.activeElement))
        $("bagDetailClose").focus({ preventScroll: true });
}
function openInventoryDetail(key, trigger = null, focusDetail = true, owner = "bag", slot = null) {
    if (!panel || (owner === "bag" ? panel !== "inventory" : !gearDrawerVisible()))
        return;
    const previousOwner = inventoryDetailOwner;
    inventoryDetailOwner = owner;
    if (!selectedDetailEntry(key)) {
        inventoryDetailOwner = previousOwner;
        return;
    }
    if (inventorySelected !== key || previousOwner !== owner || slot !== inventoryDetailSlot) {
        setText($("bagStatus"), "");
        currencyDropKey = "";
        currencyDropArmed = "";
    }
    inventoryDetailSlot = slot;
    inventorySelected = key;
    if (owner === "bag")
        inventoryBagSelected = key;
    inventoryDetailOpen = true;
    inventoryDetailReturn = trigger;
    refreshInventoryDetails();
    const detail = $("bagDetail");
    if (!detail.hidden && (focusDetail || detail.dataset.dock === "overlay"))
        $("bagDetailClose").focus({ preventScroll: true });
}
function closeInventoryDetail(restore = true) {
    const detail = document.getElementById("bagDetail"), wasOpen = !!detail && !detail.hidden;
    const key = inventorySelected, prior = inventoryDetailReturn;
    inventoryDetailOpen = false;
    inventoryDetailReturn = null;
    currencyDropKey = "";
    currencyDropArmed = "";
    if (detail)
        detail.hidden = true;
    syncGearInert();
    if (restore && wasOpen && panel)
        detailReturnTarget(key, prior)?.focus({ preventScroll: true });
}
function refreshInventoryDetails() {
    if (!panel || !$("bagDetail"))
        return;
    const entries = inventoryEntries(), entry = detailAllowed() ? selectedDetailEntry(inventorySelected) : undefined;
    for (const b of bagTiles())
        b.setAttribute("aria-pressed", String(b.dataset.invKey === inventoryBagSelected));
    $("equippedSlot").setAttribute("aria-pressed", String(inventorySelected === selectedEquippedEntry()?.key));
    const selectedMount = state.traversal?.options.find(o => o.kind === state.traversal?.selected && o.owned);
    $("equippedMount").setAttribute("aria-pressed", String(!!selectedMount && entry?.id === selectedMount.item_id));
    const action = $("bagAction");
    $("bagEquipSlotRow").hidden = true;
    $("bagChooseOtherGear").hidden = true;
    action.hidden = true;
    action.disabled = true;
    action.title = "";
    setText($("bagActionHint"), "");
    const drop = $("bagDrop");
    drop.hidden = true;
    drop.disabled = true;
    drop.title = "";
    $("bagCoinDropRow").hidden = true;
    $("bagCoinDropCancel").hidden = true;
    const why = groundActionBlock(state);
    const icon = $("bagDetailIcon");
    $("bagDetail").hidden = !entry || !inventoryDetailOpen;
    if (!entry || !inventoryDetailOpen) {
        const focused = !!$("bagDetail").contains(document.activeElement);
        const target = focused ? detailReturnTarget(inventorySelected, inventoryDetailReturn) : null;
        if (inventoryDetailOpen) {
            closeInventoryDetail(false);
        }
        syncGearInert();
        target?.focus({ preventScroll: true });
    }
    if (!entry) {
        setText($("bagDetailName"), "Chưa chọn vật phẩm");
        setText($("bagDetailQuantity"), "");
        setText($("bagDetailDescription"), entries.length
            ? "Thử đổi nhóm hoặc từ khóa tìm kiếm."
            : "Chưa có vật phẩm trong túi.");
        icon.hidden = true;
        return;
    }
    icon.hidden = !entry.icon;
    icon.dataset.icon = entry.icon || "";
    if (entry.icon)
        drawIcon(icon.getContext("2d"), entry.icon);
    setText($("bagDetailName"), entry.name);
    setText($("bagDetailQuantity"), entry.kind === "weapon"
        ? `Phẩm ${entry.rank} / 3 · Thuần thục ${state.player.weapon_xp?.[entry.id] || 0}`
        : entry.kind === "gear" ? `Phẩm ${entry.rank ?? 1}${equippedGearSlot(entry) ? ` · ${equippedGearSlot(entry)?.label}` : " · Chưa trang bị"}`
            : entry.stackLimit ? `Ô này: ${entry.quantity}/${entry.stackLimit} · Tổng: ${entry.totalQuantity}` : `Số lượng: ${entry.quantity}`);
    setText($("bagDetailDescription"), entry.description);
    const definition = state.item_catalog?.find(d => d.id === entry.id);
    const grams = entry.unitWeightGrams ?? definition?.weight_grams;
    setText($("bagDetailWeight"), grams !== undefined ? `${grams} g / món${entry.stackLimit ? ` · Tối đa ${entry.stackLimit}/ô` : ""}${equippedEntry(entry) ? " · Đang trang bị, chỉ tính cân nặng" : ""}` :
        "Vật phẩm riêng · không thuộc ô chứa thông thường");
    if (equipmentEntry(entry) && state.equipment) {
        const slots = compatibleGearSlots(entry), current = equippedGearSlot(entry);
        let chosen = slots.find(slot => slot.id === inventoryDetailSlot);
        if (!chosen)
            chosen = current ?? slots.find(slot => slot.unlocked && !slot.instance_id && slot.compatible_instances.some(c => c.id === entry.instanceId && c.can_equip)) ?? slots.find(slot => slot.compatible_instances.some(c => c.id === entry.instanceId && c.can_equip)) ?? slots[0];
        inventoryDetailSlot = chosen?.id ?? null;
        const select = $("bagEquipSlot");
        const signature = JSON.stringify(slots.map(slot => [slot.id, slot.label, slot.unlocked, slot.instance_id, slot.reason, slot.compatible_instances.find(c => c.id === entry.instanceId)]));
        if (select.dataset.signature !== signature) {
            select.dataset.signature = signature;
            select.replaceChildren();
            for (const slot of slots) {
                const candidate = slot.compatible_instances.find(c => c.id === entry.instanceId);
                const active = slot.instance_id === entry.instanceId;
                const option = new Option(slot.label + (active ? " · Đang dùng" : !slot.unlocked ? " · Khóa" : slot.instance_id ? " · Có trang bị" : ""), slot.id);
                option.disabled = !active && (!slot.unlocked || !candidate?.can_equip);
                option.title = candidate?.reason || slot.reason || "";
                select.add(option);
            }
        }
        if (chosen)
            select.value = chosen.id;
        $("bagEquipSlotRow").hidden = !slots.length;
        select.disabled = inventoryBusy || mountPending || !!why;
        action.hidden = false;
        const same = chosen?.instance_id === entry.instanceId;
        const check = chosen?.compatible_instances.find(c => c.id === entry.instanceId);
        const reason = why || (!chosen ? "Không có ô phù hợp." : same ? (!chosen.can_unequip ? chosen.reason || "Chưa thể tháo." : "") : !chosen.unlocked ? chosen.reason || "Ô đang khóa." : !check?.can_equip ? check?.reason || "Chưa thể trang bị." : "");
        action.disabled = inventoryBusy || mountPending || !!reason;
        action.title = reason;
        setText(action, same ? (entry.kind === "weapon" ? "Tháo vũ khí" : "Tháo trang bị") : chosen?.instance_id ? "Đổi vào ô đã chọn" : "Trang bị vào ô đã chọn");
        drop.hidden = !entry.instanceId || entry.instanceId === "equipment:starter-sword" || equippedEntry(entry);
        drop.disabled = drop.hidden || inventoryBusy || mountPending || !!why;
        drop.title = why;
        setText(drop, "Bỏ trang bị");
        const other = $("bagChooseOtherGear");
        other.hidden = inventoryDetailOwner !== "gear" || !chosen || !chosen.compatible_instances.some(c => c.id !== entry.instanceId && c.can_equip);
        other.disabled = inventoryBusy || mountPending || !!why;
    }
    else if (entry.kind === "weapon") {
        action.hidden = false;
        const equipped = equippedEntry(entry);
        const reason = equipBlock(state, equipped ? "unarmed" : entry.id);
        action.disabled = inventoryBusy || !!reason;
        action.title = reason;
        setText(action, equipped ? "Tháo vũ khí" : "Trang bị loại này (phẩm cao nhất)");
        drop.hidden = !entry.instanceId || entry.instanceId === "equipment:starter-sword" || equippedEntry(entry);
        drop.disabled = drop.hidden || inventoryBusy || !!why;
        drop.title = why;
        setText(drop, "Bỏ trang bị");
    }
    else if (entry.category === "mount") {
        const option = state.traversal?.options.find(o => o.item_id === entry.id);
        if (option) {
            action.hidden = false;
            action.disabled = inventoryBusy || !!why || !option.can_select || state.traversal?.selected === option.kind;
            setText(action, state.traversal?.selected === option.kind ? "Đã chọn ngự hành" : "Chọn ngự hành");
            action.title = why || (!option.unlocked ? "Cần Trúc Cơ." : "");
        }
    }
    else if (entry.kind === "item" && catalogInfo(entry.id).usable) {
        action.hidden = false;
        action.disabled = inventoryBusy || !!why || entry.quantity < 1;
        action.title = why;
        setText(action, `Dùng 1 viên · còn ${entry.totalQuantity ?? entry.quantity}`);
    }
    if (entry.kind === "item" && catalogInfo(entry.id).canDrop && entry.quantity > 0) {
        drop.hidden = false;
        drop.disabled = inventoryBusy || !!why;
        drop.title = why;
        setText(drop, "Bỏ 1 xuống đất");
    }
    if (entry.kind === "currency" && entry.stackLimit && catalogInfo(entry.id).canDrop && entry.quantity > 0) {
        const input = $("bagCoinDropQuantity");
        if (currencyDropKey !== entry.key) {
            currencyDropKey = entry.key;
            currencyDropArmed = "";
            input.value = "1";
        }
        input.max = String(entry.quantity);
        input.disabled = inventoryBusy || !!why;
        const quantity = Number(input.value), valid = Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= entry.quantity;
        const token = entry.key + ":" + quantity + ":" + entry.quantity + ":" + entry.totalQuantity;
        if (currencyDropArmed !== token || why || !valid)
            currencyDropArmed = "";
        const armed = !!currencyDropArmed;
        $("bagCoinDropRow").hidden = false;
        $("bagCoinDropCancel").hidden = !armed;
        drop.hidden = false;
        drop.disabled = inventoryBusy || !!why || !valid;
        drop.title = why || (!valid ? "Chọn số lượng hợp lệ trong ô." : "");
        setText(drop, armed ? `Xác nhận bỏ ${quantity}` : "Bỏ linh thạch");
        setText($("bagActionHint"), armed ? `Bỏ ${quantity} linh thạch xuống đất?` : why || (!valid ? "Số lượng phải nằm trong ô hiện tại." : ""));
    }
    else
        setText($("bagActionHint"), why || (!action.hidden && action.disabled ? action.title : ""));
    positionInventoryDetail();
}
function refreshInventory(force = false) {
    if (panel !== "inventory")
        return;
    const p = state.player, owned = inventoryEntries(), entries = visibleInventoryEntries(owned);
    const projection = carryProjection();
    const signature = JSON.stringify([
        p.equipped_weapon, p.name, p.appearance?.preset_id,
        p.inventory,
        p.weapons,
        p.weapon_xp,
        p.spirit_stones, p.equipment_instances, state.storage, state.item_catalog, equipmentUiSnapshot(), p.alive, state.traversal, inventoryBusy,
        inventoryFilter,
        inventoryQuery, inventoryPage,
    ]);
    if (!force && signature === inventorySignature)
        return;
    inventorySignature = signature;
    const grid = $("inventoryGrid"), currentFocus = document.activeElement;
    const previousKey = $("panelBody").contains(currentFocus)
        ? currentFocus?.dataset.invKey
        : null;
    const detailHadFocus = $("bagDetail").contains(currentFocus);
    if (!selectedBagEntry(inventoryBagSelected))
        inventoryBagSelected = "";
    if (inventoryDetailOwner === "bag" && !selectedBagEntry(inventorySelected)) {
        if (inventoryDetailOpen)
            closeInventoryDetail(true);
        inventorySelected = "";
    }
    $("bagFilters").value = inventoryFilter;
    $("bagReset").hidden = inventoryFilter === "all" && !inventoryQuery;
    $("bagClearSearch").hidden = !inventoryQuery;
    grid.replaceChildren();
    const aux = $("inventoryAuxiliary");
    aux.replaceChildren();
    for (const entry of projection.auxiliary)
        aux.append(inventoryButton(entry));
    $("inventoryAuxiliaryWrap").hidden = !projection.auxiliary.length;
    const pages = Math.max(1, Math.ceil(projection.total / inventoryPageSize));
    inventoryPage = clamp(inventoryPage, 0, pages - 1);
    const start = inventoryPage * inventoryPageSize, end = Math.min(projection.total, start + inventoryPageSize);
    let cursor = 0;
    for (const group of projection.groups) {
        const from = Math.max(0, start - cursor), to = Math.min(group.count, end - cursor);
        for (let i = from; i < to; i++) {
            const tile = inventoryButton(physicalBagEntry(group, i));
            tile.dataset.physicalSlot = String(cursor + i + 1);
            if (!projection.filtered && cursor + i >= (projection.st?.slot_capacity ?? 0))
                tile.dataset.overflow = "true";
            grid.append(tile);
        }
        cursor += group.count;
        if (cursor >= end)
            break;
    }
    if (!projection.filtered)
        for (let i = Math.max(start, projection.occupied); i < end; i++) {
            const cell = document.createElement("div");
            cell.className = "bag-empty-cell";
            cell.dataset.physicalSlot = String(i + 1);
            cell.setAttribute("aria-hidden", "true");
            grid.append(cell);
        }
    if (!projection.total && !projection.auxiliary.length) {
        const empty = document.createElement("p");
        empty.className = "bag-empty";
        empty.textContent = projection.filtered ? "Không có vật phẩm phù hợp." : "Chưa nhận được dung lượng hành trang.";
        grid.prepend(empty);
    }
    setText($("bagSlotCount"), `${projection.st?.used_slots ?? 0} / ${projection.st?.slot_capacity ?? 0} ô`);
    const st = projection.st;
    setText($("bagWeightCount"), st ? `${carryKg(st.used_weight_grams)} / ${carryKg(st.weight_capacity_grams)}` : "");
    $("bagWeightCount").dataset.over = String((st?.overflow_weight_grams ?? 0) > 0);
    $("bagSlotCount").dataset.over = String((st?.overflow_slots ?? 0) > 0);
    setText($("bagCapacityWarning"), st ? [st.overflow_slots > 0 ? `Quá ${st.overflow_slots} ô` : "", st.overflow_weight_grams > 0 ? `Quá ${carryKg(st.overflow_weight_grams)}` : ""].filter(Boolean).join(" · ") : "");
    $("bagPagination").hidden = pages <= 1;
    setText($("bagPageLabel"), `${inventoryPage + 1} / ${pages}`);
    $("bagPrevPage").disabled = inventoryPage === 0;
    $("bagNextPage").disabled = inventoryPage >= pages - 1;
    icons(grid);
    icons(aux);
    refreshInventoryDetails();
    if (detailHadFocus && !inventoryDetailOpen && inventoryDetailOwner === "bag")
        $("bagSearch").focus({ preventScroll: true });
    else if (previousKey) {
        const buttons = Array.from(bagTiles());
        (buttons.find((b) => b.dataset.invKey === previousKey) ||
            buttons[0] ||
            $("bagSearch")).focus();
    }
}
/** UI-only expanded state survives tab switches for this browser session.
 * Uses the actual committed appearance's loaded idle sprite and actual gear.
 * No authored paper-doll armor slots or gameplay commands are invented. */
function equipmentUiSnapshot() {
    const e = state.equipment;
    if (!e)
        return null;
    // Pet position and facing update at movement cadence, not equipment cadence.
    // Keep selectors/focus stable while the companion moves.
    return { slots: e.slots, offers: e.offers, near_trader: e.near_trader,
        pet: e.pet ? { instance_id: e.pet.instance_id, item_id: e.pet.item_id, active: e.pet.active } : null };
}
function refreshSharedGear(force = false) {
    if (!panel || !$("characterGearDrawer"))
        return;
    if (!inventoryGearOpen)
        return;
    const p = state.player;
    const signature = JSON.stringify([p.name, p.appearance?.preset_id, p.equipped_weapon, p.weapons, p.weapon_xp, p.equipment_instances, state.storage, state.traversal, equipmentUiSnapshot(), state.item_catalog, p.spirit_stones, inventoryBusy, mountPending, p.alive, groundActionBlock(state)]);
    if (force || signature !== gearSignature) {
        gearSignature = signature;
        refreshStorageUi();
        refreshTraversal();
        setText($("equippedName"), weaponName(p.equipped_weapon));
        setText($("equippedRank"), isUnarmed() ? "Không trang bị vũ khí" : p.equipped_weapon
            ? `Đang trang bị · P${ownedRank(p.equipped_weapon)}`
            : "Ô vũ khí trống");
        const eqIcon = $("equippedIcon");
        eqIcon.dataset.icon = isUnarmed() ? "punch" : weaponCatalog[p.equipped_weapon]?.icon || "";
        eqIcon.hidden = !eqIcon.dataset.icon;
        if (!eqIcon.hidden)
            drawIcon(eqIcon.getContext("2d"), eqIcon.dataset.icon);
        const equipped = $("equippedSlot");
        equipped.hidden = isUnarmed() || !ownedRank(p.equipped_weapon);
        equipped.disabled = equipped.hidden;
        equipped.title = isUnarmed() ? "Tay không" : `${weaponName(p.equipped_weapon)} · P${ownedRank(p.equipped_weapon)}`;
        equipped.setAttribute("aria-label", equipped.title);
        setText($("bagWeaponBadge"), isUnarmed() ? "" : `P${ownedRank(p.equipped_weapon)}`);
        $("noEquipped").hidden = !equipped.hidden;
        const selectedMount = state.traversal?.options.find(o => o.kind === state.traversal?.selected && o.owned);
        $("equippedMount").hidden = !selectedMount;
        setText($("equippedMountName"), selectedMount?.name || "");
        const mountIcon = $("bagMountIcon");
        mountIcon.dataset.icon = selectedMount?.kind === "horse" ? "mount-horse" : selectedMount?.kind === "flying_sword" ? "mount-flying-sword" : "mount";
        drawIcon(mountIcon.getContext("2d"), mountIcon.dataset.icon);
        setText($("bagMountLabel"), selectedMount?.kind === "horse" ? "Ngựa" : selectedMount?.kind === "flying_sword" ? "Phi kiếm" : "Ngự hành");
        const mountSummary = $("bagMountSummary");
        mountSummary.title = selectedMount ? `Quản lý ${selectedMount.name}` : "Chọn hoặc mua ngự hành";
        mountSummary.setAttribute("aria-label", mountSummary.title);
        const equippedMountIcon = $("equippedMountIcon");
        equippedMountIcon.dataset.icon = mountIcon.dataset.icon;
        drawIcon(equippedMountIcon.getContext("2d"), equippedMountIcon.dataset.icon);
        refreshEquipmentSlots();
        refreshGearWeaponPicker();
        refreshGearShop();
        if (inventoryDetailOpen && inventoryDetailOwner === "gear")
            refreshInventoryDetails();
    }
    refreshInventoryGearPortrait();
}
function refreshInventoryGearPortrait() {
    if (!gearDrawerVisible())
        return;
    const p = state.player, preset = confirmedPreset(), images = preset && appearances.get(preset.id);
    setText($("bagCharacterName"), p.name);
    setText($("bagCharacterAppearance"), preset?.name || "Diện mạo đang tải…");
    setText($("bagCharacterOutfit"), preset?.outfit_name || "Đang tải y phục");
    setText($("bagCharacterWeapon"), isUnarmed() ? "Tay không" : `${weaponName(p.equipped_weapon)} · P${gearSlot("right_hand")?.rank ?? ownedRank(p.equipped_weapon)}`);
    const mount = state.traversal?.options.find(o => o.kind === state.traversal?.selected && o.owned);
    $("bagCharacterNoMount").hidden = !!mount;
    const sprite = $("bagCharacterSprite"), ctx = sprite.getContext("2d");
    if (!preset || !images || appearanceBlocked) {
        ctx.clearRect(0, 0, sprite.width, sprite.height);
        delete sprite.dataset.appearance;
        sprite.hidden = true;
        $("bagCharacterSpriteStatus").hidden = false;
        return;
    }
    $("bagCharacterSpriteStatus").hidden = true;
    sprite.hidden = false;
    sprite.setAttribute("aria-label", `Diện mạo hiện tại: ${preset.name}`);
    if (sprite.dataset.appearance !== preset.id) {
        ctx.clearRect(0, 0, sprite.width, sprite.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(images.walk, preset.art.idle_column * 32, 0, 32, 40, 0, 0, sprite.width, sprite.height);
        sprite.dataset.appearance = preset.id;
    }
}
let storageDropArmed = null, storageOfferSignature = "";
async function performInventoryAction(cmd, status) {
    if (inventoryBusy || mountPending || !panel || groundActionBlock(state))
        return;
    inventoryBusy = true;
    refreshSharedGear(true);
    refreshInventory(true);
    refreshInventoryDetails();
    setText(status, "Đang xử lý...");
    const ok = await send(cmd);
    inventoryBusy = false;
    if (panel) {
        refreshSharedGear(true);
        refreshInventory(true);
        refreshInventoryDetails();
        if (status.isConnected)
            setText(status, ok ? state.last_message || "Đã thực hiện." : "Không thực hiện được. Xem thông báo game.");
    }
}
function storageRecoveryText(st) {
    const drop = st.last_drop;
    if (!drop)
        return st.artifact ? "" : "Túi cơ bản vẫn sử dụng được. Có thể mua pháp bảo trữ vật ở Trà Quán.";
    const zone = stream.manifest?.zones.find(z => z.zone_id === drop.zone_id)?.name || drop.zone_id;
    return `Vị trí rơi lần cuối: ${zone} (${Math.round(drop.x)}, ${Math.round(drop.y)}). Có thể đã bị thu nhặt hoặc mất theo thời gian.`;
}
function refreshStorageUi() {
    const st = state.storage, section = $("storagePanel"), why = groundActionBlock(state);
    if (!section)
        return;
    section.hidden = !st;
    if (!st)
        return;
    const artifact = st.artifact;
    const icon = $("storageIcon");
    icon.dataset.icon = artifact ? `storage-${artifact.kind}` : "bag";
    icon.hidden = false;
    drawIcon(icon.getContext("2d"), icon.dataset.icon);
    const slots = `${st.used_slots}/${st.slot_capacity} ô`;
    const weight = `${carryKg(st.used_weight_grams)} / ${carryKg(st.weight_capacity_grams)}`;
    setText($("storageTitle"), artifact ? storageNames[artifact.kind] : "Túi cơ bản");
    setText($("bagStorageLabel"), artifact?.kind === "ring" ? "Nhẫn" : artifact?.kind === "space" ? "Không gian" : "Túi");
    const storageManage = $("storageManage");
    storageManage.title = artifact ? `Quản lý ${storageNames[artifact.kind]}` : "Quản lý túi cơ bản";
    storageManage.setAttribute("aria-label", storageManage.title);
    setText($("storageSummary"), artifact ? `+${st.bonus_slots} ô` : "");
    $("storageSummary").title = `${slots} · ${weight}`;
    $("storageSummary").setAttribute("aria-label", $("storageSummary").title);
    setText($("storageBinding"), `Cơ bản: ${st.base_slots} ô / ${carryKg(st.base_weight_grams)} · Tu vi +${carryKg(st.cultivation_bonus_grams)}${artifact ? ` · Pháp bảo +${st.bonus_slots} ô / +${carryKg(st.bonus_weight_grams)} · ${artifact.bound ? "Đã nhận chủ" : "Chưa nhận chủ"}` : ""}`);
    $("storageManage").setAttribute("aria-expanded", String(storageManageOpen));
    $("storageManageBody").hidden = !storageManageOpen;
    $("storageMeter").hidden = st.weight_capacity_grams < 1;
    setWidth($("storageFill"), st.weight_capacity_grams > 0 ? 100 * Math.min(1, st.used_weight_grams / st.weight_capacity_grams) : 0);
    setText($("storageRecovery"), storageRecoveryText(st));
    if (storageDropArmed !== artifact?.id || why)
        storageDropArmed = null;
    const armed = !!artifact && storageDropArmed === artifact.id;
    const drop = $("storageDrop");
    drop.hidden = !st.can_drop;
    drop.disabled = inventoryBusy || mountPending || !!why;
    drop.title = why;
    setText(drop, armed ? "Xác nhận bỏ vật trữ" : "Bỏ vật trữ");
    $("storageWarning").hidden = !armed;
    $("storageCancel").hidden = !armed;
    const offers = $("storageOffers");
    offers.hidden = !st.can_buy;
    const signature = JSON.stringify([st.can_buy, st.offers, inventoryBusy, mountPending, why]);
    if (signature !== storageOfferSignature) {
        storageOfferSignature = signature;
        offers.replaceChildren();
        if (st.can_buy)
            for (const offer of st.offers) {
                const row = document.createElement("div");
                row.className = "storage-offer";
                const title = document.createElement("span");
                title.textContent = `${offer.name} · +${offer.bonus_slots} ô / +${carryKg(offer.bonus_weight_grams)} · ${offer.bound ? "Nhận chủ" : "Chưa nhận chủ"}`;
                const button = document.createElement("button");
                button.type = "button";
                button.textContent = `Mua · ${offer.price} linh thạch`;
                button.disabled = inventoryBusy || mountPending || !offer.can_buy || !!why;
                button.title = why || (!offer.can_buy ? "Không đủ linh thạch, dung lượng hoặc không phải nâng cấp hợp lệ." : "");
                button.onclick = () => {
                    const current = state.storage?.offers.find(o => o.kind === offer.kind);
                    if (current?.can_buy && !inventoryBusy && !mountPending && gearDrawerVisible())
                        void performInventoryAction({ type: "buy_storage", kind: offer.kind }, $("storageStatus"));
                };
                row.append(title, button);
                offers.append(row);
            }
    }
}
const equipmentGroups = {
    gearLeftSlots: ["left_hand", "left_wrist_wrap", "left_bracelet", "left_foot"],
    gearRightSlots: ["right_hand", "right_wrist_wrap", "right_bracelet", "right_foot"],
    gearLeftRingSlots: ["left_ring_1", "left_ring_2"], gearRightRingSlots: ["right_ring_1", "right_ring_2"],
    gearNeckSlot: ["neck"],
    gearClothesSlots: ["outer_top", "outer_bottom", "inner_top", "inner_bottom"],
    gearBeltSlots: ["belt", "belt_1", "belt_2", "belt_3"],
    gearPetSlot: ["pet"],
};
const equipmentShortLabel = {
    right_hand: "Tay phải", left_hand: "Tay trái", left_foot: "Chân trái", right_foot: "Chân phải",
    left_wrist_wrap: "Băng cổ tay", right_wrist_wrap: "Băng cổ tay", left_bracelet: "Vòng tay", right_bracelet: "Vòng tay",
    outer_top: "Áo ngoài", outer_bottom: "Quần ngoài", inner_top: "Áo lót", inner_bottom: "Quần lót",
    belt: "Đai lưng", belt_1: "Đồ đeo 1", belt_2: "Đồ đeo 2", belt_3: "Đồ đeo 3", neck: "Cổ",
    left_ring_1: "Nhẫn 1", left_ring_2: "Nhẫn 2", right_ring_1: "Nhẫn 1", right_ring_2: "Nhẫn 2", pet: "Pet",
};
function gearSlotEntry(slot) { return slot.instance_id ? inventoryEntries().find(e => e.instanceId === slot.instance_id) : undefined; }
function openGearSlot(id, trigger) {
    if (!gearDrawerVisible())
        return;
    const slot = gearSlot(id);
    if (slot) {
        const entry = gearSlotEntry(slot);
        if (entry) {
            openInventoryDetail(entry.key, trigger, true, "gear", id);
            return;
        }
        if (slot.unlocked && slot.compatible_instances.some(c => c.can_equip))
            setGearWeaponPicker(true, id);
    }
    else if (id === "right_hand") {
        const entry = selectedEquippedEntry();
        if (entry)
            openInventoryDetail(entry.key, trigger, true, "gear");
    }
}
function decorateEquipmentSlot(button, slot, entry) {
    const canPick = slot.unlocked && slot.compatible_instances.some(c => c.can_equip);
    button.dataset.equipmentSlot = slot.id;
    button.dataset.slotUnlocked = String(slot.unlocked);
    button.dataset.slotInstance = slot.instance_id || "";
    button.dataset.slotItem = slot.item_id || "";
    button.dataset.occupied = String(!!entry);
    button.disabled = !slot.unlocked || (!entry && !canPick);
    setAttr(button, "aria-label", `${slot.label}: ${entry ? entry.name + " · P" + entry.rank : slot.unlocked ? "Trống" : "Khóa"}`);
    button.title = entry ? `${slot.label} · ${entry.name} · P${entry.rank}` : slot.reason || (!canPick ? "Chưa sở hữu trang bị phù hợp." : `${slot.label} · Chọn trang bị`);
    setAttr(button, "aria-pressed", String(inventoryDetailOpen && inventoryDetailSlot === slot.id && inventorySelected === entry?.key));
}
function refreshEquipmentSlots() {
    const gear = state.equipment;
    for (const [groupId, ids] of Object.entries(equipmentGroups)) {
        const group = $(groupId);
        if (!group)
            continue;
        for (const id of ids) {
            const slot = gearSlot(id);
            if (id === "right_hand") {
                if (!slot)
                    continue;
                const entry = gearSlotEntry(slot), occupied = $("equippedSlot"), empty = $("noEquipped");
                occupied.hidden = !entry;
                empty.hidden = !!entry;
                decorateEquipmentSlot(occupied, slot, entry);
                decorateEquipmentSlot(empty, slot, entry);
                setText(occupied.querySelector(".gear-slot-caption"), equipmentShortLabel[id]);
                setText(empty.querySelector(".gear-slot-caption"), "Tay phải");
                if (entry) {
                    const icon = $("equippedIcon");
                    icon.dataset.icon = entry.icon || "";
                    icon.hidden = !entry.icon;
                    if (entry.icon)
                        drawIcon(icon.getContext("2d"), entry.icon);
                    setText($("equippedName"), entry.name);
                    setText($("equippedRank"), "P" + entry.rank);
                    setText($("bagWeaponBadge"), "P" + entry.rank);
                }
                continue;
            }
            const key = "gearSlot-" + id;
            let button = $(key);
            if (!slot) {
                if (button)
                    button.hidden = true;
                continue;
            }
            if (!button) {
                button = document.createElement("button");
                button.id = key;
                button.type = "button";
                button.className = "gear-slot equipment-slot";
                button.innerHTML = '<canvas width="40" height="40" aria-hidden="true"></canvas><span class="equipment-empty-symbol" aria-hidden="true">—</span><span class="gear-slot-caption"></span><small class="equipment-slot-state"></small>';
                button.onclick = () => openGearSlot(id, button);
                group.append(button);
            }
            button.hidden = false;
            const entry = gearSlotEntry(slot);
            decorateEquipmentSlot(button, slot, entry);
            const icon = button.querySelector("canvas");
            icon.hidden = !entry?.icon;
            icon.dataset.icon = entry?.icon || "";
            if (entry?.icon)
                drawIcon(icon.getContext("2d"), entry.icon);
            const empty = button.querySelector(".equipment-empty-symbol");
            empty.hidden = !!entry;
            setText(empty, slot.unlocked ? "—" : "×");
            setText(button.querySelector(".gear-slot-caption"), equipmentShortLabel[id]);
            setText(button.querySelector(".equipment-slot-state"), entry ? `P${entry.rank}` : slot.unlocked ? "Trống" : "Khóa");
        }
    }
    const pet = gear?.pet;
    setText($("gearPetState"), pet ? (pet.active ? "Pet · Đang theo chân" : "Pet · Đang nghỉ") : "Pet · Chưa chọn");
}
function setGearWeaponPicker(open, slotId = gearPickerSlot) {
    gearWeaponPickerOpen = open;
    if (open)
        gearPickerSlot = slotId;
    if (open) {
        gearShopOpen = false;
        refreshGearShop();
        storageManageOpen = false;
        storageDropArmed = null;
        $("bagMountManager") && ($("bagMountManager").open = false);
        refreshStorageUi();
    }
    refreshGearWeaponPicker();
    if (open) {
        $("gearWeaponPicker")?.scrollIntoView({ block: "nearest" });
        $("gearWeaponPickerToggle")?.focus({ preventScroll: true });
    }
}
function refreshGearWeaponPicker() {
    const picker = $("gearWeaponPicker"), toggle = $("gearWeaponPickerToggle"), rowsRoot = $("gearPickerRows");
    if (!picker || !toggle || !rowsRoot)
        return;
    picker.hidden = !gearWeaponPickerOpen;
    setAttr(toggle, "aria-expanded", String(gearWeaponPickerOpen));
    setAttr($("noEquipped"), "aria-expanded", String(gearWeaponPickerOpen && gearPickerSlot === "right_hand"));
    setText(toggle, gearWeaponPickerOpen ? "Ẩn danh sách trang bị" : "Đổi vũ khí");
    if (!gearWeaponPickerOpen)
        return;
    const slot = gearSlot(gearPickerSlot), owned = inventoryEntries(), rows = slot ? slot.compatible_instances.map(c => ({ c, entry: owned.find(e => e.instanceId === c.id) })).filter((r) => !!r.entry) : [];
    setText($("gearPickerTitle"), slot ? `Chọn · ${slot.label}` : "Trang bị sở hữu");
    const signature = JSON.stringify([slot?.id, slot?.instance_id, rows.map(r => [r.entry.key, r.entry.rank, r.c.can_equip, r.c.reason, equippedGearSlot(r.entry)?.id])]);
    if (signature === gearWeaponPickerSignature)
        return;
    gearWeaponPickerSignature = signature;
    rowsRoot.replaceChildren();
    if (!rows.length) {
        const p = document.createElement("p");
        p.textContent = "Chưa sở hữu trang bị phù hợp.";
        rowsRoot.append(p);
        return;
    }
    for (const { entry, c } of rows) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "gear-owned-weapon";
        button.dataset.gearKey = entry.key;
        const icon = makeIcon(entry.icon), text = document.createElement("span"), equipped = equippedGearSlot(entry);
        text.textContent = `${entry.name} · P${entry.rank ?? 1}${equipped ? ` · ${equipped.label}` : ""}`;
        button.disabled = !c.can_equip && slot?.instance_id !== entry.instanceId;
        button.title = c.reason || entry.name;
        button.append(icon, text);
        button.onclick = () => openInventoryDetail(entry.key, button, true, "gear", gearPickerSlot);
        rowsRoot.append(button);
        if (entry.icon)
            drawIcon(icon.getContext("2d"), entry.icon);
    }
}
function setGearShop(open) {
    gearShopOpen = open;
    if (open) {
        gearWeaponPickerOpen = false;
        refreshGearWeaponPicker();
        storageManageOpen = false;
        storageDropArmed = null;
        $("bagMountManager").open = false;
        refreshStorageUi();
    }
    refreshGearShop();
    if (open)
        $("gearShop")?.scrollIntoView({ block: "nearest" });
}
function refreshGearShop() {
    const shop = $("gearShop"), toggle = $("gearShopToggle"), root = $("gearShopOffers");
    if (!shop || !toggle || !root)
        return;
    shop.hidden = !gearShopOpen;
    toggle.hidden = !state.equipment?.offers?.length;
    setAttr(toggle, "aria-expanded", String(gearShopOpen));
    setText(toggle, gearShopOpen ? "Ẩn thương nhân" : "Mua trang bị");
    if (!gearShopOpen)
        return;
    const gear = state.equipment;
    setText($("gearShopLocation"), gear?.near_trader ? "Đang ở gần thương nhân." : "Đến gần thương nhân (Trà Quán).");
    const signature = JSON.stringify([gear?.offers, inventoryBusy, mountPending]);
    if (signature === gearShopSignature)
        return;
    gearShopSignature = signature;
    root.replaceChildren();
    for (const offer of gear?.offers ?? []) {
        const item = catalogInfo(offer.item_id), row = document.createElement("div");
        row.className = "gear-shop-offer";
        const icon = makeIcon(item.icon), label = document.createElement("span"), price = document.createElement("small");
        label.textContent = item.name;
        price.textContent = `${offer.price} linh thạch`;
        label.append(price);
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = "Mua";
        button.dataset.buyGear = offer.item_id;
        button.disabled = inventoryBusy || mountPending || !offer.can_buy;
        button.title = offer.reason || "Mua trang bị";
        button.onclick = () => { const current = state.equipment?.offers.find(o => o.item_id === offer.item_id); if (gearDrawerVisible() && current?.can_buy && !inventoryBusy && !mountPending)
            void performInventoryAction({ type: "buy_gear", item_id: offer.item_id }, $("gearShopStatus")); };
        row.append(icon, label, button);
        root.append(row);
        if (item.icon)
            drawIcon(icon.getContext("2d"), item.icon);
    }
}
function setGearDrawerOpen(open, focus = true) {
    if (!panel || !$("characterGearDrawer"))
        return;
    if (!open && inventoryDetailOwner === "gear" && inventoryDetailOpen)
        closeInventoryDetail(false);
    inventoryGearOpen = open;
    if (!open) {
        storageDropArmed = null;
        refreshStorageUi();
    }
    layoutSharedGear();
    refreshSharedGear(true);
    if (focus)
        $("bagGearToggle").focus({ preventScroll: true });
}
function initSharedGear() {
    if ($("characterGearDrawer"))
        return;
    $("view").insertAdjacentHTML("beforeend", `
    <button id="bagGearToggle" type="button" aria-expanded="false" aria-controls="characterGearDrawer" aria-label="Hiện nhân vật và trang bị" title="Hiện nhân vật và trang bị" hidden><svg aria-hidden="true" viewBox="0 0 16 16" width="16" height="16" fill="none"><path d="M9 4l-4 4 4 4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <aside id="characterGearDrawer" class="bag-equipped gear-drawer" aria-labelledby="gearDrawerTitle" hidden>
      <header class="gear-drawer-head"><h3 id="gearDrawerTitle">Tu vi nhân vật</h3></header>
      <div id="bagCharacterDetails" class="bag-character-details">
        <div class="gear-doll-name"><b id="bagCharacterName"></b><small id="bagCharacterAppearance"></small></div>
        <div class="gear-outfit"><small>Y phục hiển thị · Ngoại hình</small><span id="bagCharacterOutfit"></span></div>
        <section class="gear-layer-section" aria-label="Quần áo">
          <h4>Y phục</h4><div id="gearClothesSlots" class="gear-four-slots"></div>
        </section>
        <div class="gear-paper-doll" aria-label="Nhân vật đang trang bị">
          <section id="gearLeftSlots" class="gear-side-slots" aria-label="Bên trái nhân vật"></section>
          <div class="gear-center">
            <div id="gearNeckSlot" class="gear-neck-slot" aria-label="Ô cổ"></div>
            <div class="bag-character-figure gear-portrait"><canvas id="bagCharacterSprite" width="96" height="120" role="img" aria-label="Diện mạo hiện tại" hidden></canvas><small id="bagCharacterSpriteStatus" hidden>Đang tải diện mạo</small></div>
          </div>
          <section id="gearRightSlots" class="gear-side-slots" aria-label="Bên phải nhân vật">
          <div class="gear-weapon-cell" id="gearRightHandCell">
            <button type="button" id="equippedSlot" class="equipped-slot gear-slot equipment-slot" data-equipment-slot="right_hand" aria-pressed="false" hidden><canvas id="equippedIcon" width="40" height="40" data-icon="" aria-hidden="true"></canvas><span class="gear-slot-caption">Tay phải</span><span id="bagWeaponBadge" class="gear-rank"></span><span class="sr-only" aria-hidden="true"><b id="equippedName"></b><small id="equippedRank"></small></span></button>
            <button id="noEquipped" type="button" class="gear-slot gear-unarmed equipment-slot" data-equipment-slot="right_hand" title="Chọn vũ khí sở hữu" aria-expanded="false" aria-controls="gearWeaponPicker"><span class="equipment-empty-symbol" aria-hidden="true">—</span><span class="gear-slot-caption">Tay phải</span><small class="equipment-slot-state">Trống</small></button>
            <span id="bagCharacterWeapon" class="sr-only" aria-hidden="true"></span>
          </div>
          </section>
        </div>
        <section class="gear-layer-section" aria-label="Linh thú và vật trữ"><h4>Linh thú · Ngự hành · Vật trữ</h4>
        <div class="gear-slot-grid" aria-label="Linh thú, phương tiện, pháp bảo trữ vật">
          <div id="gearPetSlot"></div>
          <details id="bagMountManager" class="bag-mount-manager gear-mount-cell">
            <summary id="bagMountSummary" class="gear-slot"><canvas id="bagMountIcon" width="40" height="40" data-icon="mount" aria-hidden="true"></canvas><span id="bagMountLabel" class="gear-slot-caption">Ngự hành</span></summary>
            <div class="gear-manager-body">
              <h4>Ngự hành</h4><small id="bagCharacterNoMount">Chưa chọn ngự hành</small>
              <button id="equippedMount" type="button" class="equipped-slot" aria-pressed="false" hidden><canvas id="equippedMountIcon" width="40" height="40" data-icon="mount" aria-hidden="true"></canvas><span><b id="equippedMountName"></b><small>Xem vật sở hữu</small></span></button>
              <div id="traversalOptions" class="sc-traversal"></div>
            </div>
          </details>
          <section id="storagePanel" class="storage-panel gear-storage-cell" hidden aria-labelledby="storageTitle">
            <button id="storageManage" class="storage-title-row gear-slot" type="button" aria-expanded="false" aria-controls="storageManageBody" title="Quản lý vật trữ">
              <canvas id="storageIcon" width="40" height="40" data-icon="bag" aria-hidden="true"></canvas><span id="bagStorageLabel" class="gear-slot-caption">Túi</span>
              <span id="storageTitle" class="sr-only">Vật trữ</span><span id="storageSummary" class="sr-only" aria-label="Dung lượng vật trữ"></span>
            </button>
        <div id="storageManageBody" class="storage-manage gear-manager-body" hidden>
          <h4>Vật trữ</h4><p id="storageBinding"></p>
          <div id="storageMeter" class="meter" aria-hidden="true" hidden><i id="storageFill"></i></div>
          <p id="storageRecovery"></p><p id="storageWarning" hidden>Vật trữ và đồ trong đó sẽ rơi xuống đất. Bấm xác nhận nếu muốn bỏ.</p>
          <div class="storage-controls"><button id="storageDrop" type="button" hidden>Bỏ vật trữ</button><button id="storageCancel" type="button" hidden>Giữ lại</button></div>
          <div id="storageOffers" class="storage-offers" hidden></div><p id="storageStatus" role="status"></p>
        </div>
          </section>
        </div>
        <p id="gearPetState" class="gear-pet-state" role="status"></p></section>
        <section class="gear-layer-section" aria-label="Đai lưng và đồ đeo">
          <h4>Đai lưng · đồ đeo</h4><div id="gearBeltSlots" class="gear-four-slots"></div>
        </section>
        <section class="gear-layer-section gear-rings-section" aria-label="Nhẫn hai tay">
          <div class="gear-ring-group" aria-labelledby="gearLeftRingTitle"><h4 id="gearLeftRingTitle">Tay trái</h4><div id="gearLeftRingSlots" class="gear-two-slots"></div></div>
          <div class="gear-ring-group" aria-labelledby="gearRightRingTitle"><h4 id="gearRightRingTitle">Tay phải</h4><div id="gearRightRingSlots" class="gear-two-slots"></div></div>
        </section>
        <button id="gearWeaponPickerToggle" type="button" aria-expanded="false" aria-controls="gearWeaponPicker">Đổi vũ khí</button>
        <section id="gearWeaponPicker" aria-label="Trang bị tương thích" hidden><h4 id="gearPickerTitle"></h4><div id="gearPickerRows"></div></section>
        <button id="gearShopToggle" type="button" aria-expanded="false" aria-controls="gearShop">Mua trang bị</button>
        <section id="gearShop" class="gear-manager-body" aria-label="Trang bị được bán" hidden><h4>Thương nhân</h4><p id="gearShopLocation"></p><div id="gearShopOffers"></div><p id="gearShopStatus" role="status"></p></section>
      </div>
    </aside>`);
    $("view").insertAdjacentHTML("beforeend", `
    <section id="bagDetail" class="bag-detail bag-floating-detail" role="dialog" aria-labelledby="bagDetailName" hidden>
      <div class="bag-detail-head"><canvas id="bagDetailIcon" width="96" height="96" aria-hidden="true"></canvas>
      <div><h3 id="bagDetailName"></h3><small id="bagDetailQuantity"></small></div><button id="bagDetailClose" type="button" aria-label="Đóng chi tiết">×</button></div>
      <p id="bagDetailDescription"></p><small id="bagDetailWeight"></small><label id="bagEquipSlotRow" hidden>Ô trang bị <select id="bagEquipSlot" aria-label="Ô trang bị tương thích"></select></label><label id="bagCoinDropRow" hidden>Số lượng bỏ <input id="bagCoinDropQuantity" type="number" min="1" step="1" inputmode="numeric" value="1" aria-label="Số linh thạch bỏ xuống đất"></label><div class="bag-actions"><button type="button" id="bagAction" hidden></button><button type="button" id="bagDrop" hidden></button><button type="button" id="bagCoinDropCancel" hidden>Giữ lại</button><button type="button" id="bagChooseOtherGear" hidden>Chọn món khác</button></div>
      <small id="bagActionHint"></small>
    <p id="bagStatus" role="status" aria-live="polite"></p></section>

  `);
    $("bagGearToggle").onclick = () => setGearDrawerOpen(!inventoryGearOpen);
    $("gearWeaponPickerToggle").onclick = () => setGearWeaponPicker(!gearWeaponPickerOpen, "right_hand");
    $("noEquipped").onclick = () => openGearSlot("right_hand", $("noEquipped"));
    $("equippedSlot").onclick = () => openGearSlot("right_hand", $("equippedSlot"));
    $("gearShopToggle").onclick = () => setGearShop(!gearShopOpen);
    $("bagEquipSlot").onchange = () => { inventoryDetailSlot = $("bagEquipSlot").value; refreshInventoryDetails(); };
    $("bagChooseOtherGear").onclick = () => { const slot = inventoryDetailSlot; if (slot && gearDrawerVisible()) {
        closeInventoryDetail(false);
        setGearWeaponPicker(true, slot);
    } };
    $("equippedMount").onclick = () => {
        const mount = state.traversal?.options.find(o => o.kind === state.traversal?.selected && o.owned);
        if (mount) {
            const key = inventoryEntries().find(e => e.id === mount.item_id)?.key;
            if (key)
                openInventoryDetail(key, $("equippedMount"), true, "gear");
        }
    };
    $("bagDetailClose").onclick = () => closeInventoryDetail(true);
    $("bagMountManager").addEventListener("toggle", () => {
        const mountManager = $("bagMountManager");
        if (mountManager.open) {
            setGearWeaponPicker(false);
            setGearShop(false);
            if (storageManageOpen) {
                storageManageOpen = false;
                storageDropArmed = null;
                refreshStorageUi();
            }
        }
    });
    $("storageManage").onclick = () => {
        storageManageOpen = !storageManageOpen;
        if (storageManageOpen) {
            setGearWeaponPicker(false);
            setGearShop(false);
            $("bagMountManager").open = false;
        }
        if (!storageManageOpen)
            storageDropArmed = null;
        refreshStorageUi();
    };
    $("bagAction").addEventListener("click", async () => {
        if (inventoryBusy || mountPending || !detailAllowed() || !inventoryDetailOpen || groundActionBlock(state))
            return;
        const action = $("bagAction");
        const restoreFocus = document.activeElement === action;
        const entry = selectedDetailEntry(inventorySelected);
        if (!entry || entry.kind === "currency" || action.disabled)
            return;
        let cmd;
        if (equipmentEntry(entry) && state.equipment) {
            const slot = inventoryDetailSlot ? gearSlot(inventoryDetailSlot) : undefined;
            if (!slot || !entry.instanceId)
                return;
            if (slot.instance_id === entry.instanceId) {
                if (!slot.can_unequip)
                    return;
                cmd = { type: "unequip_gear", slot: slot.id };
            }
            else {
                if (!slot.unlocked || !slot.compatible_instances.some(c => c.id === entry.instanceId && c.can_equip))
                    return;
                cmd = { type: "equip_gear", slot: slot.id, instance_id: entry.instanceId };
            }
        }
        else if (entry.kind === "weapon")
            cmd = { type: "equip_weapon", weapon: equippedEntry(entry) ? "unarmed" : entry.id };
        else if (entry.category === "mount") {
            const o = state.traversal?.options.find(o => o.item_id === entry.id);
            if (!o?.can_select)
                return;
            cmd = { type: "equip_mount", mount: o.kind };
        }
        else if (entry.kind === "item" &&
            catalogInfo(entry.id).usable &&
            entry.quantity > 0)
            cmd = { type: "use_item", item: entry.id };
        else
            return;
        inventoryBusy = true;
        refreshSharedGear(true);
        refreshInventory(true);
        refreshInventoryDetails();
        setText($("bagStatus"), "Đang xử lý...");
        const ok = await send(cmd);
        inventoryBusy = false;
        if (panel) {
            refreshSharedGear(true);
            refreshInventory(true);
            refreshInventoryDetails();
            setText($("bagStatus"), ok
                ? state.last_message || "Đã thực hiện."
                : "Không thực hiện được. Xem thông báo game.");
            // A consumed last item removes its action. Keep keyboard focus in the bag.
            if (restoreFocus &&
                (action.hidden || action.disabled) &&
                (document.activeElement === document.body ||
                    document.activeElement === action)) {
                (detailReturnTarget(inventorySelected, inventoryDetailReturn)).focus();
            }
        }
    });
    $("bagCoinDropQuantity").oninput = () => { currencyDropArmed = ""; refreshInventoryDetails(); };
    $("bagCoinDropCancel").onclick = () => { currencyDropArmed = ""; refreshInventoryDetails(); $("bagDrop").focus({ preventScroll: true }); };
    $("bagDrop").onclick = async () => {
        if (inventoryBusy || groundActionBlock(state) || !detailAllowed() || !inventoryDetailOpen)
            return;
        const entry = selectedDetailEntry(inventorySelected);
        if (!entry)
            return;
        let cmd;
        if (equipmentEntry(entry)) {
            if (!entry.instanceId || entry.instanceId === "equipment:starter-sword" || equippedEntry(entry))
                return;
            cmd = { type: "drop_equipment", instance_id: entry.instanceId };
        }
        else if (entry.kind === "currency") {
            const quantity = Number($("bagCoinDropQuantity").value);
            if (!catalogInfo(entry.id).canDrop || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > entry.quantity)
                return;
            const token = entry.key + ":" + quantity + ":" + entry.quantity + ":" + entry.totalQuantity;
            if (currencyDropArmed !== token) {
                currencyDropArmed = token;
                refreshInventoryDetails();
                return;
            }
            currencyDropArmed = "";
            cmd = { type: "drop_item", item_id: entry.id, quantity };
        }
        else if (entry.kind === "item") {
            if (!catalogInfo(entry.id).canDrop || entry.quantity < 1)
                return;
            cmd = { type: "drop_item", item_id: entry.id, quantity: 1 };
        }
        else {
            return;
        }
        await performInventoryAction(cmd, $("bagStatus"));
    };
    $("storageDrop").onclick = async () => {
        const st = state.storage;
        const artifact = st?.artifact;
        if (!gearDrawerVisible() || !artifact || !st?.can_drop || inventoryBusy || groundActionBlock(state))
            return;
        if (storageDropArmed !== artifact.id) {
            storageDropArmed = artifact.id;
            refreshStorageUi();
            return;
        }
        storageDropArmed = null;
        await performInventoryAction({ type: "drop_storage" }, $("storageStatus"));
    };
    $("storageCancel").onclick = () => { storageDropArmed = null; refreshStorageUi(); };
    icons($("characterGearDrawer"));
}
function initInventory() {
    const body = $("panelBody");
    body.innerHTML = `<div class="inventory-content inventory-content-v3 inventory-content-v4 inventory-content-v5 inventory-content-v6">
    <div id="bagWorkspace" class="bag-workspace">
    <section class="bag-items" aria-label="Vật phẩm trong túi">
      <div class="bag-browse">
        <div class="bag-search-row">
          <label class="sr-only" for="bagSearch">Tìm vật phẩm trong túi</label>
          <input id="bagSearch" type="search" placeholder="Tìm vật phẩm" autocomplete="off" maxlength="80" enterkeyhint="search">
          <button type="button" id="bagClearSearch" aria-label="Xóa từ khóa" hidden>×</button>
          <label class="sr-only" for="bagFilters">Nhóm vật phẩm</label>
          <select id="bagFilters" aria-label="Nhóm vật phẩm">${bagFilters.map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}</select>
        </div>
        <button id="bagReset" type="button" hidden>Xóa lọc · Xem tất cả</button>
      </div>
      <div id="inventoryAuxiliaryWrap" hidden><small>Vật phẩm riêng · ngoài ô</small><div id="inventoryAuxiliary" class="inventory-grid" role="group" aria-label="Vật phẩm riêng ngoài ô"></div></div>
      <div id="inventoryGrid" class="inventory-grid" role="group" aria-label="Ô hành trang vật lý"></div>
      <div id="bagPagination" class="bag-pagination" hidden><button id="bagPrevPage" type="button" aria-label="Trang trước">‹</button><small id="bagPageLabel"></small><button id="bagNextPage" type="button" aria-label="Trang sau">›</button></div>
    </section>
    </div>
    <footer id="bagCapacityFooter" class="bag-capacity-footer" aria-label="Dung lượng hành trang">
      <div class="bag-load-summary"><small id="bagSlotCount" role="status"></small><small id="bagWeightCount"></small></div>
      <small id="bagCapacityWarning" role="status"></small>
    </footer>
  </div>`;
    inventorySignature = "";
    inventoryPage = 0;
    inventoryFilter = "all";
    inventoryQuery = "";
    inventoryBagSelected = "";
    if (inventoryDetailOwner === "bag") {
        inventoryDetailReturn = null;
        inventorySelected = "";
        inventoryDetailOpen = false;
    }
    const search = $("bagSearch");
    const setSearch = (query) => {
        inventoryQuery = query;
        inventoryPage = 0;
        if (inventoryDetailOwner === "bag")
            setText($("bagStatus"), "");
        refreshInventory();
    };
    search.addEventListener("input", () => setSearch(search.value));
    search.addEventListener("keydown", (event) => {
        // Empty Escape falls through to close the panel. Filled Escape clears search.
        if (event.key === "Escape" && search.value) {
            event.preventDefault();
            event.stopPropagation();
            search.value = "";
            setSearch("");
        }
    });
    $("bagClearSearch").addEventListener("click", () => {
        search.value = "";
        setSearch("");
        search.focus();
    });
    const filter = $("bagFilters");
    filter.addEventListener("change", () => {
        inventoryFilter = filter.value;
        inventoryPage = 0;
        inventoryBagSelected = "";
        if (inventoryDetailOwner === "bag") {
            inventorySelected = "";
            closeInventoryDetail(false);
            setText($("bagStatus"), "");
        }
        refreshInventory();
    });
    $("bagReset").onclick = () => {
        inventoryFilter = "all";
        inventoryBagSelected = "";
        if (inventoryDetailOwner === "bag") {
            inventorySelected = "";
            closeInventoryDetail(false);
        }
        search.value = "";
        setSearch("");
        filter.focus();
    };
    const changePage = (delta) => { inventoryPage += delta; inventoryBagSelected = ""; if (inventoryDetailOwner === "bag") {
        closeInventoryDetail(false);
        inventorySelected = "";
    } refreshInventory(true); };
    $("bagPrevPage").onclick = () => changePage(-1);
    $("bagNextPage").onclick = () => changePage(1);
    $("inventoryGrid").addEventListener("keydown", (e) => {
        const btns = Array.from($("inventoryGrid").querySelectorAll("button[data-inv-key]"));
        const idx = btns.indexOf(e.target);
        if (idx < 0 || !btns.length)
            return;
        const col = Math.max(1, getComputedStyle($("inventoryGrid")).gridTemplateColumns.split(" ")
            .length);
        const offset = {
            ArrowLeft: -1,
            ArrowRight: 1,
            ArrowUp: -col,
            ArrowDown: col,
        };
        let target = e.key === "Home"
            ? 0
            : e.key === "End"
                ? btns.length - 1
                : e.key in offset
                    ? clamp(idx + offset[e.key], 0, btns.length - 1)
                    : -1;
        if (target < 0)
            return;
        e.preventDefault();
        btns[target].focus();
        openInventoryDetail(btns[target].dataset.invKey || "", btns[target], false);
    });
    refreshInventory(true);
}
let allocatingPotential = false;
function initPotential() {
    const section = document.createElement("section");
    section.className = "section potential-section";
    section.id = "potentialSection";
    section.innerHTML = `<div class="cultivation-section-heading"><h3>Tiềm năng</h3><strong id="potentialAvailable"></strong></div>
    <p id="potentialSummary"></p><div id="potentialRows" class="potential-rows"></div>
    <div id="potentialDerived" class="cultivation-derived">
      <h4>Thuộc tính hiệu dụng</h4>
      <dl>
        <div><dt>Sinh lực tối đa</dt><dd id="potentialDerivedHp"></dd></div>
        <div><dt>Linh lực</dt><dd id="potentialDerivedQi"></dd></div>
        <div><dt>Thể lực</dt><dd id="potentialDerivedStamina"></dd></div>
        <div><dt>Công vật lý</dt><dd id="potentialDerivedPhysical"></dd></div>
        <div><dt>Thuần thục</dt><dd id="potentialDerivedMastery"></dd></div>
      </dl>
    </div><p id="potentialStatus" role="status"></p>`;
    const body = $("panelBody");
    body.insertBefore(section, body.children[1] ?? null);
    for (const [key, label] of Object.entries(potentialLabels)) {
        const row = document.createElement("div");
        row.className = "potential-row";
        const title = document.createElement("span");
        title.textContent = label;
        const score = document.createElement("b");
        score.id = `potential-${key}`;
        const track = document.createElement("span");
        track.className = "cultivation-stat-track";
        track.id = `potentialFill-${key}`;
        track.setAttribute("aria-hidden", "true");
        const button = document.createElement("button");
        button.type = "button";
        button.setAttribute("aria-label", `Tăng ${label} 1 điểm`);
        button.dataset.potential = key;
        button.textContent = "+";
        button.onclick = async () => {
            const data = state.progression, attribute = key;
            if (allocatingPotential || groundActionBlock(state) || !canAllocate(data, attribute, state.player.alive) || !data)
                return;
            allocatingPotential = true;
            refreshPotential();
            const ok = await send({ type: "allocate_potential", attribute, amount: 1,
                expected_unspent: data.unspent_points, expected_allocated: data.attributes[attribute] });
            allocatingPotential = false;
            if (panel === "cult") {
                refreshPotential();
                setText($("potentialStatus"), ok ? state.last_message || "Đã tăng tiềm năng." : "Không thể tăng. Xem thông báo game.");
            }
        };
        row.append(title, track, score, button);
        $("potentialRows").append(row);
    }
    refreshPotential();
}
function refreshPotential() {
    const section = $("potentialSection"), data = state.progression;
    if (!section)
        return;
    $("potentialRows").hidden = !data;
    $("potentialDerived").hidden = !data;
    if (!data) {
        setText($("potentialAvailable"), "");
        setText($("potentialSummary"), "Chưa có dữ liệu tiềm năng.");
        return;
    }
    setText($("potentialAvailable"), `Còn ${data.unspent_points} điểm`);
    setText($("potentialSummary"), `Đã nhận ${data.total_earned} điểm · mỗi lần đột phá +${data.points_per_breakthrough}`);
    const d = data.derived;
    setText($("potentialDerivedHp"), String(d.max_hp));
    setText($("potentialDerivedQi"), String(d.max_qi));
    setText($("potentialDerivedStamina"), String(d.max_stamina));
    setText($("potentialDerivedPhysical"), `+${d.physical_bonus}`);
    setText($("potentialDerivedMastery"), `+${d.mastery_bonus}`);
    for (const button of $("potentialRows").querySelectorAll("[data-potential]")) {
        const attribute = button.dataset.potential;
        setText($(`potential-${attribute}`), `${data.attributes[attribute]}/${data.stat_cap}`);
        const track = $(`potentialFill-${attribute}`);
        if (track.childElementCount !== data.stat_cap) {
            track.replaceChildren(...Array.from({ length: data.stat_cap }, () => document.createElement("i")));
            track.style.setProperty("--stat-segments", String(Math.max(1, data.stat_cap)));
        }
        for (let i = 0; i < track.children.length; i++)
            setAttr(track.children[i], "data-filled", String(i < data.attributes[attribute]));
        button.disabled = allocatingPotential || !!groundActionBlock(state) || !canAllocate(data, attribute, state.player.alive);
        button.title = groundActionBlock(state);
    }
}
// Only place authored icon PNGs/effect tiles. The panel adds no drawn art.
function setSkillCraftIcon(canvas, icon) {
    const value = icon ?? "";
    if (canvas.dataset.icon !== value) {
        canvas.dataset.icon = value;
        drawIcon(canvas.getContext("2d"), value);
    }
}
let learningSkill = "";
let skillTeacher = null;
let skillTeacherSignature = "";
let skillTeacherName = "";
let skillStructure = "";
let traversalSignature = "";
let traversalRoot = null;
const panelSkillIds = ["strike", "kick", "q", "e", "r", "x", "dodge"];
const learnedArtIds = ["kick", "q", "e", "r", "x"];
const lessonLabels = { kick: "Cước pháp", q: "Vũ kỹ", e: "Hộ thể", r: "Linh Chấn", x: "Phong Nhận" };
let selectedPanelSkill = "strike";
const visibleArts = () => learnedArtIds.filter(id => { const row = currentTechnique(id); return !!row?.learned || (state.player.learned_skills ?? []).includes(id); });
const visiblePanelSkills = () => ["strike", ...visibleArts(), "dodge"];
function selectSkill(id) {
    if (panel !== "skill" || !visiblePanelSkills().includes(id) || !$("skillList"))
        return;
    selectedPanelSkill = id;
    for (const slot of visiblePanelSkills()) {
        const chosen = slot === selectedPanelSkill, entry = $(`skill-entry-${slot}`);
        if (!entry)
            continue;
        entry.dataset.selected = String(chosen);
        setAttr($(`skill-select-${slot}`), "aria-pressed", String(chosen));
        $(`skill-detail-${slot}`).hidden = !chosen;
    }
}
const skillStats = [["damage", "Sát thương gốc"], ["bonus", "Thưởng thuần thục"], ["cost", "Tiêu hao"], ["cooldown", "Hồi chiêu"], ["range", "Tầm"], ["charge", "Giữ lướt"], ["blink", "Dịch chuyển đôi"]];
function skillListRow(id) {
    return `<article class="skill-entry sc-skill" id="skill-entry-${id}">
    <button type="button" id="skill-select-${id}" data-skill-choice="${id}" aria-pressed="false" class="sc-select-row">
      <span class="sc-ref-icon-frame"><canvas class="sc-icon sc-icon-md" width="32" height="32" id="skill-icon-${id}" aria-hidden="true"></canvas></span>
      <span class="sc-ref-row-name"><b id="skill-name-${id}"></b><small id="skill-rank-${id}"></small><progress id="skill-row-progress-${id}" aria-label="Tiến độ thuần thục" hidden></progress></span>
      <kbd id="skill-key-${id}"></kbd>
    </button></article>`;
}
function skillDetailMarkup(id) {
    return `<section class="sc-ref-skill-detail" id="skill-detail-${id}" aria-labelledby="skill-detail-name-${id}" hidden>
    <div class="sc-detail-grid">
      <span class="sc-ref-detail-icon"><canvas class="sc-icon" width="56" height="56" id="skill-detail-icon-${id}" aria-hidden="true"></canvas></span>
      <div class="sc-detail-main">
        <div class="sc-detail-title"><h4 id="skill-detail-name-${id}"></h4><b id="skill-state-${id}" class="sc-detail-state"></b></div>
        <dl class="sc-stat-list">
          ${skillStats.map(([key, label]) => `<div><dt>${label}</dt><dd id="skill-stat-${key}-${id}"></dd></div>`).join("")}
          <div><dt>Thuần thục (XP)</dt><dd id="skill-xp-${id}"></dd></div>
        </dl>
        <div class="sc-mastery-label" id="skill-progress-label-${id}" hidden><span>Tiến độ bậc</span><b id="skill-progress-text-${id}"></b></div>
        <div class="sc-mastery-meter" id="skill-progress-${id}" role="progressbar" aria-label="Thuần thục trong bậc" aria-valuemin="0" aria-valuemax="20" aria-valuenow="0" hidden><i id="skill-progress-fill-${id}"></i></div>
        <p id="skill-desc-${id}" class="sc-guide"></p>
      </div>
    </div>
    <label id="skill-arc-inline-${id}" class="sc-arc-inline" hidden>Ô chiêu nhanh <select id="skill-arc-select-${id}" aria-label="Chọn ô chiêu nhanh"></select></label>
  </section>`;
}
function rebuildSkillList() {
    const arts = visibleArts(), ids = visiblePanelSkills(), signature = JSON.stringify([state.player.equipped_weapon, ids]);
    if (signature === skillStructure)
        return;
    skillStructure = signature;
    if (!ids.includes(selectedPanelSkill))
        selectedPanelSkill = "strike";
    $("skillBasicRows").innerHTML = skillListRow("strike");
    $("skillArtRows").innerHTML = arts.map(skillListRow).join("");
    $("skillArtEmpty").hidden = arts.length > 0;
    $("skillMoveRows").innerHTML = skillListRow("dodge");
    $("skillDetails").innerHTML = ids.map(skillDetailMarkup).join("");
    for (const button of $("skillList").querySelectorAll("[data-skill-choice]"))
        button.onclick = () => selectSkill(button.dataset.skillChoice);
}
function skillDetailStat(id, key, value) {
    const field = $(`skill-stat-${key}-${id}`);
    field.closest("div").hidden = value === undefined;
    setText(field, value === undefined ? "" : String(value));
}
function skillMastery(id, row) {
    const value = row?.mastery_progress_xp, need = row?.mastery_progress_need, maxed = row?.mastery_maxed;
    const valid = typeof value === "number" && typeof need === "number" && need > 0;
    const rowMeter = $(`skill-row-progress-${id}`), detail = $(`skill-progress-${id}`), label = $(`skill-progress-label-${id}`);
    rowMeter.hidden = detail.hidden = label.hidden = !valid;
    if (!valid)
        return;
    const actual = Math.min(need, Math.max(0, value));
    const copy = maxed ? "Tối đa" : `${actual}/${need} XP`;
    rowMeter.max = need;
    rowMeter.value = actual;
    setAttr(rowMeter, "aria-label", `Tiến độ bậc · ${copy}`);
    setWidth($(`skill-progress-fill-${id}`), actual / need * 100);
    setAttr(detail, "aria-valuemax", String(need));
    setAttr(detail, "aria-valuenow", String(actual));
    setAttr(detail, "aria-valuetext", copy);
    setText($(`skill-progress-text-${id}`), copy);
}
function showSkillTeacher(source) {
    skillTeacher = source;
    skillTeacherName = (state.skill_lessons ?? []).find(l => l.source_id === source)?.source_name ?? "Người truyền dạy";
    skillTeacherSignature = "";
    refreshSkills();
}
function refreshSkillTeacher() {
    const block = $("skillTeacher"), list = $("skillTeacherLessons"), lessons = (state.skill_lessons ?? []).filter(l => l.source_id === skillTeacher);
    const quest = !!skillTeacher && (state.npc_quests ?? []).some(q => q.npc_id === skillTeacher && q.status !== "completed");
    block.hidden = !skillTeacher;
    if (!skillTeacher)
        return;
    const signature = JSON.stringify([skillTeacher, lessons, quest, learningSkill]);
    if (signature === skillTeacherSignature)
        return;
    skillTeacherSignature = signature;
    setText($("skillTeacherName"), lessons[0]?.source_name ?? skillTeacherName);
    list.replaceChildren();
    for (const lesson of lessons) {
        const card = document.createElement("section");
        card.className = "skill-lesson";
        const title = document.createElement("b");
        title.textContent = lesson.label || lessonLabels[lesson.skill];
        const hint = document.createElement("small");
        hint.textContent = lesson.reason || (!lesson.cost_stones ? "Miễn phí" : `${lesson.cost_stones} linh thạch`);
        const button = document.createElement("button");
        button.type = "button";
        button.id = `learn-${lesson.skill}`;
        button.dataset.learn = lesson.skill;
        button.textContent = learningSkill === lesson.skill ? "Đang học…" : "Học";
        button.disabled = !!learningSkill || !lesson.can_learn;
        button.title = lesson.reason;
        button.onclick = async () => {
            if (learningSkill || button.disabled || skillTeacher !== lesson.source_id)
                return;
            learningSkill = lesson.skill;
            refreshSkills();
            const ok = await send({ type: "learn_skill", skill: lesson.skill, source_id: lesson.source_id });
            learningSkill = "";
            if (panel === "skill") {
                refreshSkills();
                setText($("learnStatus"), ok ? state.last_message || "Đã học kỹ năng." : "Không thể học. Kiểm tra điều kiện từ người dạy.");
                if (ok) {
                    effectiveLoadout();
                    updateHotbar();
                    if (visiblePanelSkills().includes(lesson.skill))
                        selectSkill(lesson.skill);
                    showToast(state.last_message || "Đã học kỹ năng.");
                }
            }
        };
        card.append(title, hint, button);
        list.append(card);
    }
    $("skillTeacherEmpty").hidden = lessons.length > 0;
    const questButton = $("skillTeacherQuest");
    questButton.hidden = !quest;
    questButton.onclick = () => { guideNpc = skillTeacher ?? ""; openPanel("guide"); showGuideTasks(true); };
}
function refreshSkills() {
    if (panel !== "skill" || !$("skillList"))
        return;
    rebuildSkillList();
    const defs = skillInfo(), arts = visibleArts(), p = state.player;
    setText($("skillLearnedCount"), `${arts.length} chiêu đã học`);
    const why = groundActionBlock(state);
    setText($("skillActionReason"), why);
    $("skillActionReason").hidden = !why;
    const actual = effectiveLoadout(), available = loadoutSlots.filter(usableLoadout);
    for (const id of visiblePanelSkills()) {
        const row = currentTechnique(id), def = defs[id], dodge = id === "dodge" ? state.dodge_charge : undefined;
        // A known weapon art remains in the ledger when the weapon is removed.
        // There is no current weapon-specific mastery/stat row, so do not borrow
        // another weapon's data or construct fictional numbers.
        const needsWeapon = id === "q" && isUnarmed(), icon = needsWeapon ? "slash" : def.icon;
        setSkillCraftIcon($(`skill-icon-${id}`), icon);
        setSkillCraftIcon($(`skill-detail-icon-${id}`), icon);
        const label = id === "strike" ? "Đánh thường" : id === "dodge" ? "Lướt" : needsWeapon ? "Vũ kỹ" : def.name;
        setText($(`skill-name-${id}`), label);
        setText($(`skill-detail-name-${id}`), id === "strike" ? `${label} · ${def.name}` : label);
        const shortKey = def.key === "Chuột trái" ? "LMB" : def.key === "Chuột phải" ? "RMB" : def.key;
        setText($(`skill-key-${id}`), shortKey);
        setAttr($(`skill-select-${id}`), "aria-label", label + " · " + def.key);
        const rank = needsWeapon ? "Cần vũ khí" : row ? `Bậc ${row.mastery_rank}` : id === "dodge" ? "Di chuyển" : "Cơ bản";
        setText($(`skill-rank-${id}`), row ? `${id === "strike" ? def.name + " · " : ""}${rank} · ${row.mastery_maxed ? "Tối đa" : `${row.mastery_progress_xp}/${row.mastery_progress_need} XP`}` : rank);
        setText($(`skill-state-${id}`), rank);
        setText($(`skill-xp-${id}`), row ? String(row.mastery_xp) : "");
        $(`skill-xp-${id}`).closest("div").hidden = !row;
        skillMastery(id, row);
        skillDetailStat(id, "damage", row?.base_damage);
        skillDetailStat(id, "bonus", row && row.base_damage > 0 ? `+${row.mastery_damage_bonus}` : undefined);
        skillDetailStat(id, "cost", row ? `${row.cost} ${row.resource === "qi" ? "linh lực" : "thể lực"}` : dodge ? `${dodge.stamina_cost} thể lực` : undefined);
        skillDetailStat(id, "cooldown", row ? `${row.cooldown_seconds}s` : dodge ? `${dodge.cooldown_seconds}s` : undefined);
        skillDetailStat(id, "range", row && row.range > 0 ? `${row.range} px` : dodge ? `${dodge.base_distance_px} px` : undefined);
        skillDetailStat(id, "charge", dodge ? `${dodge.max_distance_px} px · tối đa ${dodge.max_charge_seconds}s` : undefined);
        skillDetailStat(id, "blink", dodge && dodge.blink_distance_px !== undefined ? `${dodge.blink_distance_px} px · ${dodge.blink_stamina_cost} thể lực` : undefined);
        const copy = needsWeapon ? "Đã học Vũ kỹ. Trang bị vũ khí để xem thuần thục và dùng chiêu." : id === "strike" ? (isUnarmed() ? "Đòn thường tay không." : "Đòn thường · " + weaponName(p.equipped_weapon)) : id === "kick" ? "Cước pháp dùng cả khi cầm vũ khí." : id === "e" ? "Tạo hộ thể giảm sát thương nhận vào." : id === "dodge" ? def.description : "";
        const description = $(`skill-desc-${id}`);
        setText(description, copy);
        description.hidden = !copy;
        const inline = $(`skill-arc-inline-${id}`), select = $(`skill-arc-select-${id}`);
        inline.hidden = available.length <= 4 || !usableLoadout(id) || actual.includes(id);
        if (!inline.hidden) {
            const sig = JSON.stringify(actual);
            if (select.dataset.signature !== sig) {
                select.dataset.signature = sig;
                select.replaceChildren(new Option("Chọn ô để thay", ""));
                actual.forEach((bound, i) => select.append(new Option(`Ô ${i + 1} · ${bound ? defs[bound].name : "Trống"}`, String(i))));
            }
            select.onchange = () => { if (select.value !== "")
                setLoadout(Number(select.value), id); };
        }
    }
    selectSkill(selectedPanelSkill);
    refreshSkillTeacher();
}
let mountPending = false;
function refreshTraversal() {
    const root = $("traversalOptions");
    if (!root)
        return;
    if (traversalRoot !== root) {
        traversalRoot = root;
        traversalSignature = "";
    }
    const t = state.traversal;
    const signature = JSON.stringify([t?.mode, t?.selected, t?.reason, t?.options, mountPending, inventoryBusy]);
    if (signature === traversalSignature)
        return;
    traversalSignature = signature;
    root.replaceChildren();
    const status = document.createElement("p");
    status.textContent = t ? ("Hiện tại: " + (t.mode === "ground" ? "Đi bộ" : t.options.find(o => o.kind === t.mode)?.name ?? t.mode) + (t.reason ? " · " + t.reason : "")) : "Phiên bản này chưa hỗ trợ phương tiện.";
    root.append(status);
    for (const o of t?.options ?? []) {
        const row = document.createElement("div");
        row.className = "mount-option";
        const icon = document.createElement("canvas");
        icon.width = 40;
        icon.height = 40;
        icon.dataset.icon = o.kind === "horse" ? "mount-horse" : "mount-flying-sword";
        drawIcon(icon.getContext("2d"), icon.dataset.icon);
        const txt = document.createElement("div");
        const name = document.createElement("b");
        name.textContent = o.name;
        const detail = document.createElement("p");
        detail.textContent = (o.owned ? (o.unlocked ? "Đã sở hữu" : "Cần Trúc Cơ") : (o.price_stones > 0 ? o.price_stones + " linh thạch tại Trà Quán" : o.recipe_ore + " Linh Thiết tại Luyện Khí Phường · Trúc Cơ · nghề Luyện khí")) + " · " + (o.kind === "horse" ? "Tốn thể lực" : "Tốn linh lực, bay thấp theo nền đi được");
        txt.append(name, detail);
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = t?.selected === o.kind ? "Đã chọn" : o.owned ? "Chọn" : o.kind === "horse" ? "Mua" : "Luyện";
        button.disabled = inventoryBusy || mountPending || (o.owned ? (!o.can_select || t?.selected === o.kind) : !o.can_acquire);
        button.title = groundActionBlock(state) || (!o.unlocked ? "Cần Trúc Cơ." : !o.owned && o.kind === "flying_sword" && !ownProfession("smithing") ? "Cần học nghề Luyện khí." : !o.owned && !o.can_acquire ? "Đến đúng nơi, đủ vật liệu, linh thạch và sức chứa." : "");
        button.onclick = async () => {
            if (button.disabled || mountPending || inventoryBusy || !gearDrawerVisible())
                return;
            mountPending = true;
            refreshTraversal();
            const ok = await send(o.owned ? { type: "equip_mount", mount: o.kind } : o.kind === "horse" ? { type: "trade", action: "buy_horse" } : { type: "craft", recipe: "flying_sword" });
            mountPending = false;
            refreshTraversal();
            if (ok)
                showToast(state.last_message);
        };
        row.append(icon, txt, button);
        root.append(row);
    }
}
function initSkills() {
    selectedPanelSkill = "strike";
    skillTeacher = null;
    skillTeacherSignature = "";
    skillStructure = "";
    $("panelBody").innerHTML = `<div class="sc-stack sc-ref-skills">
    <div class="sc-ref-heading"><h3>Chiêu thức</h3><small id="skillLearnedCount"></small></div>
    <section id="skillTeacher" class="sc-teacher" hidden>
      <div class="sc-teacher-heading"><h4 id="skillTeacherName"></h4><button id="skillTeacherClose" type="button" aria-label="Đóng mục truyền dạy">×</button></div>
      <div id="skillTeacherLessons"></div><p class="sc-guide" id="skillTeacherEmpty" hidden>Đã học hết chiêu từ người này.</p>
      <button type="button" id="skillTeacherQuest" class="sc-button" hidden>Nhiệm vụ</button>
      <p id="learnStatus" class="sc-notice" role="status" aria-live="polite"></p>
    </section>
    <div id="skillList" class="sc-skill-list sc-ref-list" role="group" aria-label="Kỹ năng đang dùng">
      <h4 class="sc-skill-group">Cơ bản</h4><div id="skillBasicRows"></div>
      <h4 class="sc-skill-group">Đã học</h4><div id="skillArtRows"></div><p id="skillArtEmpty" class="sc-guide">Chưa học chiêu thức. Hãy tìm người truyền dạy.</p>
      <h4 class="sc-skill-group">Di chuyển</h4><div id="skillMoveRows"></div>
    </div>
    <div id="skillDetails" class="sc-ref-details"></div>
    <p id="skillActionReason" class="sc-notice" hidden></p>
  </div>`;
    $("skillTeacherClose").onclick = () => { skillTeacher = null; refreshSkillTeacher(); };
    refreshSkills();
}
const panelProfessionIds = ["herbalism", "mining", "alchemy", "smithing", "commerce"];
let selectedProfession = null;
let professionRoute = "owned";
let professionSource = null;
let professionStructure = "";
let learningPending = false;
const professionIcons = { herbalism: "herb", mining: "ore", alchemy: "cauldron", smithing: "weapon-sword", commerce: "stone" };
const ownProfession = (id) => state.professions?.find(p => p.id === id);
function setProfessionRoute() {
    if (panel !== "craft" || !$("professionList"))
        return;
    $("professionOwned").hidden = professionRoute !== "owned";
    $("professionDiscovery").hidden = professionRoute !== "discover";
    $("professionService").hidden = professionRoute !== "service";
    $("professionDetails").hidden = professionRoute === "discover" || !selectedProfession;
    for (const id of panelProfessionIds) {
        const button = $(`profession-select-${id}`);
        if (button)
            setAttr(button, "aria-pressed", String(professionRoute === "owned" && selectedProfession === id));
        $(`profession-detail-${id}`).hidden = selectedProfession !== id || professionRoute === "discover";
    }
}
function selectProfession(id) {
    if (panel !== "craft" || !ownProfession(id))
        return;
    professionRoute = "owned";
    professionSource = null;
    selectedProfession = id;
    setProfessionRoute();
}
function showProfessionDiscovery(source = null) {
    professionRoute = "discover";
    professionSource = source;
    selectedProfession = null;
    professionStructure = "";
    refreshCraft();
}
function showProfessionService(id, source) {
    professionRoute = "service";
    professionSource = source;
    selectedProfession = id;
    professionStructure = "";
    refreshCraft();
}
function resetProfessionRoute() {
    professionRoute = "owned";
    professionSource = null;
    selectedProfession = state.professions?.[0]?.id ?? null;
    professionStructure = "";
    refreshCraft();
}
function professionProgress(p) {
    return p.maxed ? "Tối đa" : `${p.rank_progress_xp}/${p.rank_progress_need} XP`;
}
function refreshProfessionNavigation() {
    const learned = state.professions ?? [], lessons = state.profession_lessons ?? [], catalog = state.profession_catalog ?? [];
    const structure = JSON.stringify([professionRoute, professionSource, learned.map(p => p.id), catalog.map(p => p.id), lessons.map(l => [l.profession_id, l.kind, l.source_id, l.can_learn, l.reason]), (state.npc_quests ?? []).some(q => q.npc_id === professionSource && q.status !== "completed"), learningPending]);
    if (professionStructure !== structure) {
        professionStructure = structure;
        $("professionEmpty").hidden = learned.length > 0;
        const list = $("professionList");
        list.replaceChildren();
        for (const v of learned) {
            const button = document.createElement("button");
            button.type = "button";
            button.className = "sc-select-row sc-profession-choice";
            button.id = "profession-select-" + v.id;
            button.dataset.professionChoice = v.id;
            button.innerHTML = `<span class="sc-ref-icon-frame"><canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="${professionIcons[v.id]}" aria-hidden="true"></canvas></span><span class="sc-ref-row-name"><b data-profession-name></b><small data-profession-rank></small><progress data-profession-progress aria-label="Tiến độ nghề"></progress></span><strong id="profession-${v.id}" class="sc-profession-xp"></strong>`;
            button.querySelector("[data-profession-name]").textContent = v.name;
            button.onclick = () => selectProfession(v.id);
            list.append(button);
        }
        icons(list);
        const discovery = $("professionLessonList");
        discovery.replaceChildren();
        const service = $("professionServiceLessons");
        service.replaceChildren();
        for (const p of catalog.filter(p => !ownProfession(p.id))) {
            const relevant = lessons.filter(l => l.profession_id === p.id && (!professionSource || l.source_id === professionSource));
            if (professionSource && !relevant.length)
                continue;
            const available = relevant.find(l => l.can_learn);
            const card = document.createElement("section");
            card.className = "profession-lesson";
            const heading = document.createElement("b");
            heading.textContent = p.name;
            const hint = document.createElement("small");
            hint.textContent = available ? `Học từ ${available.name} · Miễn phí` : p.hint;
            const button = document.createElement("button");
            button.type = "button";
            button.dataset.learnProfession = p.id;
            button.textContent = available ? "Học nghề" : "Chưa ở gần";
            button.disabled = !available || learningPending;
            if (available)
                button.onclick = async () => {
                    if (learningPending)
                        return;
                    learningPending = true;
                    refreshCraft();
                    const ok = await send({ type: "learn_profession", profession_id: p.id, source_kind: available.kind, source_id: available.source_id });
                    learningPending = false;
                    if (panel === "craft") {
                        if (ok && ownProfession(p.id)) {
                            selectProfession(p.id);
                            professionStructure = "";
                        }
                        refreshCraft();
                        setText($("craftStatus"), ok ? state.last_message : "Không thể học nghề. Hãy kiểm tra vị trí.");
                    }
                };
            card.append(heading, hint, button);
            (professionRoute === "service" ? service : discovery).append(card);
        }
        const quest = $("professionQuestBtn");
        quest.hidden = !professionSource || !(state.npc_quests ?? []).some(q => q.npc_id === professionSource && q.status !== "completed");
        quest.onclick = () => { guideNpc = professionSource ?? ""; openPanel("guide"); showGuideTasks(true); };
        $("professionDiscoveryEmpty").hidden = discovery.childElementCount > 0;
        $("professionServiceNote").hidden = professionRoute !== "service" || !!selectedProfession && !!ownProfession(selectedProfession);
    }
    for (const v of learned) {
        const button = $(`profession-select-${v.id}`);
        if (!button)
            continue;
        setText(button.querySelector("[data-profession-rank]"), v.rank_name);
        setText($("profession-" + v.id), professionProgress(v));
        const meter = button.querySelector("progress");
        meter.max = v.rank_progress_need;
        meter.value = v.rank_progress_xp;
        meter.setAttribute("aria-label", `${v.name} · ${professionProgress(v)}`);
    }
    const v = selectedProfession ? ownProfession(selectedProfession) : undefined;
    $("professionCurrent").hidden = !v || professionRoute === "discover";
    if (v) {
        setText($("professionFullRank"), v.rank_name);
        setText($("professionFullXp"), `${v.total_xp} XP tích luỹ · ${professionProgress(v)}`);
    }
    setProfessionRoute();
}
let craftPending = false;
function refreshCraft() {
    if (panel !== "craft")
        return;
    const p = state.player, pois = loadedLocalPois(42);
    const gate = (id, type, recipe) => {
        const b = $(id), reason = craftBlock(state, pois, type, recipe);
        b.disabled = craftPending || !!reason;
        b.title = reason;
        const row = b.closest(".sc-craft-row");
        if (row)
            row.dataset.ready = String(!reason);
        const status = $(`${id}-reason`);
        if (status) {
            // A station/dismount reason is already visible in the section header.
            const common = reason.startsWith("Đến gần ") || reason === groundActionBlock(state);
            setText(status, reason ? (common ? "" : reason) : "Có thể thực hiện.");
            status.hidden = !!reason && common;
        }
    };
    setText($("craftStones"), String(p.spirit_stones));
    for (const id of ["herb", "ore"]) {
        const count = p.inventory[id] || 0;
        setText($("craft-" + id), String(count));
        $(`craft-material-${id}`).dataset.enough = String(count >= 2);
        setText($("gather-count-" + id), String(count));
    }
    const nearResource = nearestPoi();
    const target = nearbyTarget();
    for (const id of ["herb", "ore"]) {
        const matched = nearResource?.kind === id;
        const cooldown = matched ? (state.resource_timers[nearResource.id] || 0) : 0;
        const isTarget = target?.kind === "poi" && target.object.kind === id;
        setText($("gather-status-" + id), groundActionBlock(state) || (cooldown > 0 ? `Điểm thu thập đang hồi · ${Math.ceil(cooldown)}s.` : isTarget ? "Đang ở gần điểm thu thập. Đóng bảng để tương tác." : "Tìm điểm tài nguyên và tiến đến gần để thu thập."));
    }
    for (const id of Object.keys(weaponCatalog)) {
        const rank = ownedRank(id), btn = $("craft-" + id);
        const label = rank >= 3 ? "Tối đa" : rank === 0 ? "Chế tạo" : "Nâng phẩm";
        setText(btn, label);
        setText($(`craft-name-${id}`), weaponName(id));
        setText($(`craft-rank-${id}`), rank >= 3 ? "Phẩm 3 · tối đa" : rank === 0 ? "Chưa sở hữu · 2 Linh Thiết" : `Phẩm ${rank} → ${rank + 1} · 2 Linh Thiết`);
        setAttr(btn, "aria-label", rank >= 3 ? `${weaponName(id)} · đã đạt phẩm 3` : rank === 0 ? `Chế tạo ${weaponName(id)} · 2 quặng` : `Nâng phẩm ${weaponName(id)} ${rank} → ${rank + 1} · 2 quặng`);
        gate("craft-" + id, "craft", id);
    }
    gate("craftPill", "craft", "pill");
    gate("sellHerb", "trade", "sell_herb");
    gate("buyPill", "trade", "buy_pill");
    const near = (kind) => pois.some(poi => poi.kind === kind && Math.hypot(poi.x - p.x, poi.y - p.y) <= 42);
    const why = groundActionBlock(state);
    for (const [kind, id, label] of [["apothecary", "craftPillReason", "Bách Thảo Đường"], ["blacksmith", "craftForgeReason", "Luyện Khí Phường"], ["trader", "craftTradeReason", "Thương nhân"]]) {
        const el = $(id);
        const close = near(kind);
        setText(el, why || (close ? "Đang ở gần" : `Đến gần ${label}`));
        el.dataset.near = String(close && !why);
    }
    refreshProfessionNavigation();
}
async function craftAction(cmd) {
    if (craftPending || panel !== "craft")
        return;
    const commandId = String(cmd.recipe ?? cmd.action ?? "");
    const buttonId = cmd.type === "trade" ? (commandId === "sell_herb" ? "sellHerb" : "buyPill") : commandId === "pill" ? "craftPill" : "craft-" + commandId;
    const row = $(buttonId)?.closest(".sc-craft-row");
    // Keep the live status within the action's own section, not at the far end.
    if (row)
        row.after($("craftStatus"));
    const reason = craftBlock(state, loadedLocalPois(42), cmd.type, commandId);
    if (reason) {
        setText($("craftStatus"), reason);
        return;
    }
    craftPending = true;
    refreshCraft();
    setText($("craftStatus"), "Đang xử lý...");
    const ok = await send(cmd);
    craftPending = false;
    if (panel === "craft") {
        refreshCraft();
        setText($("craftStatus"), ok
            ? state.last_message || "Đã thực hiện."
            : "Không thực hiện được. Xem thông báo game.");
    }
}
function initCraft() {
    professionRoute = "owned";
    professionSource = null;
    professionStructure = "";
    selectedProfession = state.professions?.[0]?.id ?? null;
    const artFallbacks = { herbalism: "prop-herb.png", mining: "prop-ore.png", alchemy: "building-village-herb-proportional.png", smithing: "building-village-forge-proportional.png", commerce: "building-village-tea-proportional.png" };
    const art = (id, heading) => `<div class="sc-station-art"><img loading="lazy" src="assets/ui/panel-profession-${id}.png" data-profession-art="${id}" alt=""><h4>${heading}</h4></div>`;
    $("panelBody").innerHTML =
        `<div class="sc-stack sc-ref-professions">
      <div id="professionOwned">
        <div class="sc-ref-heading"><h3>Nghề đã học</h3></div>
        <p id="professionEmpty" class="sc-guide profession-empty">Chưa học nghề nào.</p>
        <div id="professionList" class="sc-ref-list" role="group" aria-label="Nghề đã học"></div>
        <button type="button" id="professionDiscoverBtn" class="sc-button sc-action-wide">Tìm người dạy nghề</button>
      </div>
      <div id="professionDiscovery" hidden>
        <button type="button" id="professionBack" class="sc-button">‹ Nghề đã học</button>
        <div class="sc-ref-heading"><h3>Tìm người dạy nghề</h3></div>
        <p id="professionDiscoveryEmpty" class="sc-guide" hidden>Không còn nghề nào tại nguồn này.</p>
        <div id="professionLessonList"></div>
        <button type="button" id="professionQuestBtn" class="sc-button" hidden>Nhiệm vụ NPC</button>
      </div>
      <div id="professionService" hidden>
        <button type="button" id="professionServiceBack" class="sc-button">‹ Nghề đã học</button>
        <p id="professionServiceNote" class="sc-guide">Có thể học nghề tại đây.</p>
        <div id="professionServiceLessons"></div>
      </div>
      <div id="professionCurrent" class="profession-current" hidden><b id="professionFullRank"></b><small id="professionFullXp"></small></div>
      <div id="professionDetails" class="sc-ref-details">
        ${["herbalism", "mining"].map((id, i) => {
            const key = i === 0 ? "herb" : "ore", name = i === 0 ? "Thanh Linh Thảo" : "Linh Thiết Khoáng";
            return `<section id="profession-detail-${id}" class="sc-profession-detail" aria-label="${professionLabels[id]}" hidden>
          ${art(id, i === 0 ? "Điểm hái dược" : "Điểm khai khoáng")}
          <div class="sc-requirement"><canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="${key}" aria-hidden="true"></canvas><b>${name}</b><span>Trong túi <strong id="gather-count-${key}"></strong></span></div>
          <p id="gather-status-${key}" class="sc-guide sc-location"></p>
          <p class="sc-guide">Tiến đến tài nguyên trên bản đồ, nhấn F hoặc nút tương tác. Mỗi lượt thu thập thành công tăng 1 XP nghề; điểm tài nguyên cần hồi lại.</p>
        </section>`;
        }).join("")}
        <section id="profession-detail-alchemy" class="sc-profession-detail" aria-label="Luyện đan" hidden>
          ${art("alchemy", "Bách Thảo Đường")}
          <div class="sc-craft-row sc-recipe-feature">
            <div class="sc-recipe-title"><canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="pill" aria-hidden="true"></canvas><b>Hồi Xuân Đan</b></div>
            <div class="sc-requirement" id="craft-material-herb"><canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="herb" aria-hidden="true"></canvas><span>Thanh Linh Thảo</span><b><span id="craft-herb"></span> / 2</b></div>
            <button type="button" class="sc-button sc-action-wide" id="craftPill" aria-label="Hồi Xuân Đan · 2 dược liệu">Luyện đan</button>
            <small class="sc-action-reason" id="craftPill-reason"></small>
          </div>
          <p id="craftPillReason" class="sc-proximity sc-location"></p>
        </section>
        <section id="profession-detail-smithing" class="sc-profession-detail" aria-label="Luyện khí" hidden>
          ${art("smithing", "Luyện Khí Phường")}
          <div class="sc-requirement" id="craft-material-ore"><canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="ore" aria-hidden="true"></canvas><span>Linh Thiết</span><b><span id="craft-ore"></span> / 2</b></div>
          ${Object.entries(weaponCatalog).map(([id, w]) => `<div class="sc-craft-row">
            <canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="${w.icon ?? ""}" aria-hidden="true"></canvas>
            <div class="sc-craft-main"><b id="craft-name-${id}"></b><small id="craft-rank-${id}"></small><small class="sc-action-reason" id="craft-${id}-reason"></small></div>
            <button type="button" class="sc-button" id="craft-${id}" data-recipe="${id}"></button>
          </div>`).join("")}
          <p id="craftForgeReason" class="sc-proximity sc-location"></p>
          <p class="sc-guide">Thành phẩm vào túi, không tự đổi trang bị.</p>
        </section>
        <section id="profession-detail-commerce" class="sc-profession-detail" aria-label="Giao dịch" hidden>
          ${art("commerce", "Thương nhân")}
          <div class="sc-requirement"><canvas class="sc-icon" width="24" height="24" data-icon="stone" aria-hidden="true"></canvas><span>Linh thạch</span><b id="craftStones"></b></div>
          <div class="sc-craft-row">
            <canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="herb" aria-hidden="true"></canvas>
            <div class="sc-craft-main"><b>Thanh Linh Thảo</b><small>1 cây · +3 linh thạch</small><small class="sc-action-reason" id="sellHerb-reason"></small></div>
            <button type="button" class="sc-button" id="sellHerb" aria-label="Bán 1 linh thảo · +3 linh thạch">Bán</button>
          </div>
          <div class="sc-craft-row">
            <canvas class="sc-icon sc-icon-md" width="32" height="32" data-icon="pill" aria-hidden="true"></canvas>
            <div class="sc-craft-main"><b>Hồi Xuân Đan</b><small>1 viên · −5 linh thạch</small><small class="sc-action-reason" id="buyPill-reason"></small></div>
            <button type="button" class="sc-button" id="buyPill" aria-label="Mua 1 Hồi Xuân Đan · −5 linh thạch">Mua</button>
          </div>
          <p id="craftTradeReason" class="sc-proximity sc-location"></p>
        </section>
        <p id="craftStatus" class="sc-notice" role="status" aria-live="polite"></p>
      </div>
    </div>`;
    for (const image of $("panelBody").querySelectorAll("[data-profession-art]")) {
        const kind = image.dataset.professionArt;
        const fallback = () => { image.onerror = null; image.src = "assets/" + artFallbacks[kind]; };
        image.onerror = fallback;
        if (image.complete && !image.naturalWidth)
            fallback();
    }
    $("professionDiscoverBtn").onclick = () => showProfessionDiscovery();
    $("professionBack").onclick = resetProfessionRoute;
    $("professionServiceBack").onclick = resetProfessionRoute;
    icons($("panelBody"));
    $("craftPill").onclick = () => void craftAction({ type: "craft", recipe: "pill" });
    for (const b of $("panelBody").querySelectorAll("button[data-recipe]"))
        b.onclick = () => void craftAction({ type: "craft", recipe: b.dataset.recipe });
    $("sellHerb").onclick = () => void craftAction({ type: "trade", action: "sell_herb" });
    $("buyPill").onclick = () => void craftAction({ type: "trade", action: "buy_pill" });
    refreshCraft();
}
let guideNpc = "";
let questStructure = "";
let pendingQuest = "";
function refreshJournal() {
    const logs = $("logs");
    if (!logs)
        return;
    const last = state.logs.at(-1)?.id ?? 0;
    if (last === logId)
        return;
    logId = last;
    const wasAtBottom = logs.scrollHeight - logs.clientHeight - logs.scrollTop < 24, priorScroll = logs.scrollTop;
    logs.replaceChildren();
    for (const l of state.logs.slice(-12)) {
        const li = document.createElement("li");
        li.className = l.kind === "item" ? "log-item" : l.kind;
        li.textContent = l.text;
        logs.append(li);
    }
    if (!state.logs.length) {
        const li = document.createElement("li");
        li.textContent = "Chưa có hoạt động.";
        logs.append(li);
    }
    logs.scrollTop = wasAtBottom ? logs.scrollHeight : priorScroll;
}
function showGuideSection(section) {
    const controls = $("guideControls");
    if (!controls)
        return;
    for (const [key, id] of [["tasks", "guideTasks"], ["journal", "guideJournal"], ["controls", "guideControls"]]) {
        $(id).hidden = key !== section;
        setAttr($(id + "Btn"), "aria-pressed", String(key === section));
    }
    if (section === "tasks")
        refreshGuideTasks();
    if (section === "journal")
        refreshJournal();
}
function showGuideTasks(tasks) { showGuideSection(tasks ? "tasks" : "controls"); }
function refreshGuideTasks() {
    const list = $("guideQuestList");
    if (!list || $("guideTasks").hidden)
        return;
    const quests = [...(state.npc_quests ?? [])];
    const statusOrder = { accepted: 0, available: 1, completed: 2 };
    quests.sort((a, b) => Number(b.npc_id === guideNpc) - Number(a.npc_id === guideNpc) ||
        statusOrder[a.status] - statusOrder[b.status]);
    const structure = JSON.stringify(quests.map(q => [q.id, q.status]));
    if (questStructure !== structure) {
        questStructure = structure;
        list.replaceChildren();
        for (const quest of quests) {
            const card = document.createElement("li");
            card.className = "guide-quest";
            card.dataset.quest = quest.id;
            const head = document.createElement("div");
            head.className = "guide-quest-head";
            const heading = document.createElement("h4");
            heading.textContent = quest.title;
            const status = document.createElement("b");
            status.className = "guide-quest-status";
            status.textContent = {
                available: "Có thể nhận",
                accepted: "Đang làm",
                completed: "Hoàn thành",
            }[quest.status];
            head.append(heading, status);
            const giver = document.createElement("p");
            giver.className = "guide-quest-giver";
            giver.textContent = `NPC: ${quest.npc_name}`;
            const description = document.createElement("p");
            description.textContent = quest.description;
            const terms = document.createElement("p");
            terms.className = "guide-quest-terms";
            const progress = document.createElement("span");
            progress.dataset.questProgress = "";
            const reward = document.createElement("span");
            reward.textContent = `${quest.status === "completed" ? "Đã nhận" : "Thưởng"}: ${quest.reward_stones} linh thạch`;
            terms.append(progress, reward);
            card.append(head, giver, description, terms);
            if (quest.status !== "completed") {
                const hint = document.createElement("p");
                hint.dataset.questHint = "";
                const action = document.createElement("button");
                action.type = "button";
                const accepting = quest.status === "available";
                action.textContent = accepting ? "Nhận nhiệm vụ" : "Giao vật phẩm";
                action.setAttribute("aria-label", `${action.textContent}: ${quest.title}`);
                action.onclick = async () => {
                    if (pendingQuest || action.disabled)
                        return;
                    pendingQuest = quest.id;
                    refreshGuideTasks();
                    try {
                        if (await send({
                            type: accepting ? "accept_quest" : "turn_in_quest",
                            quest_id: quest.id,
                        })) {
                            showToast(state.last_message);
                            const notice = $("guideQuestAnnouncement");
                            if (notice)
                                setText(notice, state.last_message);
                        }
                    }
                    finally {
                        pendingQuest = "";
                        refreshGuideTasks();
                    }
                };
                card.append(hint, action);
            }
            list.append(card);
        }
        $("guideQuestEmpty").hidden = quests.length > 0;
    }
    const cards = Array.from(list.querySelectorAll("[data-quest]"));
    for (let i = 0; i < quests.length; i++) {
        const q = quests[i], card = cards[i];
        if (!card)
            continue;
        const item = catalogInfo(q.required_item).name;
        setText(card.querySelector("[data-quest-progress]"), q.status === "completed"
            ? `Đã giao ${q.required_count} ${item}`
            : `${item}: ${Math.min(q.inventory_count, q.required_count)}/${q.required_count}`);
        const action = card.querySelector("button");
        const hint = card.querySelector("[data-quest-hint]");
        if (!action || !hint)
            continue;
        action.disabled = !!pendingQuest || !!groundActionBlock(state) ||
            !(q.status === "available" ? q.can_accept : q.can_turn_in);
        setText(hint, groundActionBlock(state)
            || (q.status === "accepted" && q.inventory_count < q.required_count
                ? "Chưa đủ vật phẩm để giao."
                : (q.status === "available" ? q.can_accept : q.can_turn_in)
                    ? ""
                    : `Đến gần ${q.npc_name} để ${q.status === "available" ? "nhận" : "trả"} nhiệm vụ.`));
        hint.hidden = !hint.textContent;
    }
}
function initGuide() {
    $("panelBody").innerHTML = `
    <div class="panel-route"><button id="guideBackBtn" type="button" class="appearance-back">‹ Cài đặt</button><h3>Hành trình</h3></div>
    <div class="guide-tabs" role="group" aria-label="Hành trình">
      <button id="guideTasksBtn" type="button" aria-controls="guideTasks" aria-pressed="true">Nhiệm vụ</button>
      <button id="guideJournalBtn" type="button" aria-controls="guideJournal" aria-pressed="false">Nhật ký</button>
      <button id="guideControlsBtn" type="button" aria-controls="guideControls" aria-pressed="false">Điều khiển</button>
    </div>
    <div id="guideTasks" class="section">
      <p>Nhận và trả nhiệm vụ tùy ý khi ở gần NPC.</p>
      <p id="guideQuestEmpty">Hiện chưa có nhiệm vụ NPC.</p>
      <ul id="guideQuestList" class="guide-task-list"></ul>
      <p id="guideQuestAnnouncement" class="sr-only" role="status"></p>
    </div>
    <div id="guideJournal" class="section" hidden>
      <h3>Hoạt động gần đây</h3>
      <ul id="logs" class="journey-log" aria-label="Hoạt động gần đây"></ul>
    </div>
    <div id="guideControls" hidden>
      <div class="section">
        <h3>Máy tính</h3>
        <p>WASD: di chuyển · Giữ Shift + WASD: chạy (tốn thể lực) · Chuột trái: đánh thường · Chuột phải/Q/E/R/X: chiêu đã học · Space: lướt ngay · V: ngự/xuống · F: thao tác gần · T: vận công · 1: dùng Hồi Xuân Đan.</p>
        <p>Space bấm xuống lướt ngay một lần theo WASD hoặc hướng đang nhìn; không cần nhả phím, giữ không tự lướt lại. Nút Lướt cảm ứng vẫn dùng chạm/giữ/chạm hai lần. B: Hành trang · C: Tu luyện · K: Kỹ năng · J: Nghề nghiệp · M: Đại bản đồ · H: Điều khiển · L: Nhật ký.</p>
      </div>
      <div class="section">
        <h3>Điện thoại</h3>
        <p>Chạm và kéo joystick trong góc trái dưới để di chuyển. Chạm gợi ý khi đến gần mục tiêu để thao tác. Chạm chiêu để tự chọn địch, giữ kéo để ngắm, kéo vào dấu × để hủy. Chạm địch hợp lệ để khóa. Chạm Lướt để né ngắn (chờ nhận lần chạm thứ hai tối đa khoảng 0,18 giây); giữ tối đa 0,75 giây rồi nhả để đi xa hơn; chạm nhanh hai lần để dịch chuyển một lần. Chiêu đã học tự vào các ô trống. Ngự là nút riêng; chọn phương tiện tại Nhân vật · Trang bị → Quản lý ngự hành.</p>
        <p>Hạ ngự trước khi chiến đấu, thao tác hoặc vận công. Dùng vật phẩm nhanh ở thanh bên phải. Vào Chân dung → Cài đặt để lưu, hoặc nút cạnh bản đồ nhỏ để bật/thoát toàn màn hình.</p>
      </div>
      <div class="section">
        <h3>Tu luyện và khám phá</h3>
        <p>Vận công hấp thu linh khí, không tăng tu vi từ giết quái. Thu thảo dược/quặng, luyện đan và luyện khí tại các nơi tương ứng. Đi theo đường nối ngoại cảnh; cửa và cầu thang có thao tác riêng.</p>
      </div>
    </div>`;
    questStructure = "";
    logId = -1;
    $("guideBackBtn").onclick = () => openPanel("settings");
    $("guideControlsBtn").onclick = () => showGuideSection("controls");
    $("guideTasksBtn").onclick = () => showGuideSection("tasks");
    $("guideJournalBtn").onclick = () => showGuideSection("journal");
    showGuideSection("tasks");
}
const avatarBtn = $("avatarBtn");
const characterTabs = $("characterTabs");
const tabButtons = Array.from(characterTabs.querySelectorAll("[data-character-tab]"));
let lastCharacterTab = "cult";
let manualSavePending = false;
async function saveCharacter() {
    if (manualSavePending)
        return;
    manualSavePending = true;
    const button = $("saveBtn");
    if (button)
        button.disabled = true;
    const ok = await send({ type: "save" });
    manualSavePending = false;
    const current = $("saveBtn");
    if (current)
        current.disabled = false;
    const status = $("manualSaveStatus");
    if (current === button && status)
        setText(status, ok ? "Đã lưu nhân vật." : "Chưa lưu được. Thử lại sau.");
    if (ok)
        showToast("Đã lưu nhân vật.");
}
let fullscreenPending = false;
function refreshFullscreenSetting(message = "") {
    const button = $("fullscreenBtn"), status = $("fullscreenStatus"), quick = $("hudFullscreenBtn");
    const active = !!document.fullscreenElement;
    const supported = active ? typeof document.exitFullscreen === "function" :
        document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function";
    const label = active ? "Thoát toàn màn hình" : "Toàn màn hình";
    const detail = message || (!supported ? "Trình duyệt này không hỗ trợ toàn màn hình. Bạn vẫn có thể xoay điện thoại bình thường." : active ? "Đang sử dụng toàn màn hình; xoay máy để đổi bố cục." : "Xoay điện thoại theo ý muốn; không khóa hướng màn hình.");
    if (button) {
        button.disabled = !supported || fullscreenPending;
        setText(button, label);
        setAttr(button, "aria-pressed", String(active));
    }
    if (status)
        setText(status, detail);
    if (quick) {
        // Keep a visible explanation target even when browser API is unavailable.
        // It never claims to be fullscreen or invokes a fake fallback.
        quick.dataset.unavailable = String(!supported);
        setAttr(quick, "aria-pressed", String(active));
        setAttr(quick, "aria-busy", String(fullscreenPending));
        setAttr(quick, "aria-label", supported ? label : label + " · Không khả dụng; chạm để xem lý do");
        setAttr(quick, "title", supported ? label : detail);
    }
}
async function toggleFullscreen() {
    // Browser permission requires this call directly from the player's click.
    if (fullscreenPending)
        return;
    const active = !!document.fullscreenElement;
    const supported = active ? typeof document.exitFullscreen === "function" : document.fullscreenEnabled && typeof document.documentElement.requestFullscreen === "function";
    if (!supported) {
        const message = active ? "Không thể thoát bằng nút này. Dùng điều khiển của trình duyệt." : "Trình duyệt này không hỗ trợ toàn màn hình. Bạn vẫn có thể xoay điện thoại bình thường.";
        refreshFullscreenSetting(message);
        showToast(message);
        return;
    }
    fullscreenPending = true;
    refreshFullscreenSetting();
    let message = "";
    try {
        if (active)
            await document.exitFullscreen();
        else
            await document.documentElement.requestFullscreen();
    }
    catch {
        message = "Trình duyệt không cho đổi toàn màn hình. Bạn vẫn có thể xoay điện thoại.";
    }
    finally {
        fullscreenPending = false;
        refreshFullscreenSetting(message);
        if (message)
            showToast(message);
    }
}
$("hudFullscreenBtn").onclick = toggleFullscreen;
refreshFullscreenSetting();
document.addEventListener("fullscreenchange", () => { refreshFullscreenSetting(); if (ready)
    cancelViewportInput(); });
let appearanceDraft = "", appearanceExpected = "", appearancePreviewReady = false, appearancePending = false, appearanceEpoch = 0, appearancePreviewError = "";
function refreshAppearanceAction() {
    const apply = $("appearanceApplyBtn"), status = $("appearanceStatus");
    if (!apply || !status || panel !== "appearance")
        return;
    const reason = state.appearance_reason || "", same = appearanceDraft === state.player.appearance.preset_id;
    apply.disabled = appearancePending || !appearancePreviewReady || same || !!reason;
    for (const e of $("panelBody").querySelectorAll("[data-appearance-id],.appearance-filters select"))
        e.disabled = appearancePending;
    setText(apply, appearancePending ? "Đang lưu…" : same ? "Đang mặc" : "Áp dụng");
    setText(status, appearancePreviewError || reason || (appearancePending ? "Đang lưu lựa chọn…" : !appearancePreviewReady ? "Đang tải bộ ảnh…" : same ? "Diện mạo đang sử dụng." : "Xem thử, chưa thay đổi nhân vật."));
}
async function chooseAppearance(preset) {
    const epoch = ++appearanceEpoch;
    appearanceDraft = preset.id;
    appearancePreviewReady = false;
    appearancePreviewError = "";
    const body = $("panelBody");
    for (const button of body.querySelectorAll("[data-appearance-id]"))
        setAttr(button, "aria-pressed", String(button.dataset.appearanceId === preset.id));
    setText($("appearanceName"), preset.name);
    setText($("appearanceDetails"), appearanceSex[preset.sex] + " · " + appearanceAge[preset.age_style] + " · " + preset.hair_name + " · " + preset.outfit_name);
    const canvas = $("appearancePreview"), context = canvas.getContext("2d");
    delete canvas.dataset.appearance;
    context.clearRect(0, 0, canvas.width, canvas.height);
    refreshAppearanceAction();
    try {
        const images = await appearances.load(preset, state.player.appearance.preset_id);
        if (epoch !== appearanceEpoch || panel !== "appearance")
            return;
        context.imageSmoothingEnabled = false;
        context.drawImage(images.portrait, 0, 0, 96, 112);
        context.drawImage(images.walk, preset.art.idle_column * 32, 0, 32, 40, 108, 17, 64, 80);
        canvas.dataset.appearance = preset.id;
        appearancePreviewReady = true;
    }
    catch (e) {
        if (epoch !== appearanceEpoch || panel !== "appearance")
            return;
        appearancePreviewError = "Không tải đủ ảnh bộ này. Chưa thay đổi nhân vật.";
    }
    refreshAppearanceAction();
}
function initAppearance() {
    appearanceDraft = state.player.appearance.preset_id;
    appearanceExpected = appearanceDraft;
    appearancePreviewReady = false;
    appearancePreviewError = "";
    const body = $("panelBody");
    body.innerHTML = `<div class="section appearance-section">
  <div class="panel-route"><button id="appearanceBackBtn" type="button" class="appearance-back">‹ Cài đặt</button><h3>Diện mạo</h3></div>
  <div class="appearance-preview"><canvas id="appearancePreview" width="184" height="112" aria-label="Ảnh chân dung và tạo hình pixel xem thử"></canvas><div><b id="appearanceName"></b><p id="appearanceDetails"></p></div></div>
  <div class="appearance-filters"><label>Nam / nữ<select id="appearanceSex"><option value="">Tất cả</option></select></label><label>Tuổi diện mạo<select id="appearanceAge"><option value="">Tất cả</option></select></label><label>Kiểu tóc<select id="appearanceHair"><option value="">Tất cả</option></select></label><label>Y phục<select id="appearanceOutfit"><option value="">Tất cả</option></select></label></div>
  <div id="appearanceChoices" class="appearance-choices" role="group" aria-label="Đồng bộ tóc và y phục"></div>
  <p class="appearance-note">Tạo hình ngoại hình, không đổi cảnh giới, thuộc tính hay nghề. Chỉ chọn tổ hợp tóc và y phục có đủ các động tác.</p>
  <p id="appearanceStatus" role="status" class="ui-settings-status"></p>
  <button id="appearanceApplyBtn" type="button" disabled>Áp dụng</button>
 </div>`;
    $("appearanceBackBtn").onclick = () => { appearanceEpoch++; openPanel("settings"); };
    const catalog = state.appearance_catalog, sex = $("appearanceSex"), age = $("appearanceAge"), hair = $("appearanceHair"), outfit = $("appearanceOutfit");
    for (const v of new Set(catalog.map(p => p.sex)))
        sex.add(new Option(appearanceSex[v], v));
    const fillFilter = (select, values) => {
        const old = select.value;
        select.replaceChildren(new Option("Tất cả", ""));
        for (const [key, label] of values)
            select.add(new Option(label, key));
        if (values.has(old))
            select.value = old;
    };
    const renderChoices = () => {
        let rows = catalog.filter(p => !sex.value || p.sex === sex.value);
        fillFilter(age, new Map(rows.map(p => [p.age_style, appearanceAge[p.age_style]])));
        rows = rows.filter(p => !age.value || p.age_style === age.value);
        fillFilter(hair, new Map(rows.map(p => [p.hair_id, p.hair_name])));
        rows = rows.filter(p => !hair.value || p.hair_id === hair.value);
        fillFilter(outfit, new Map(rows.map(p => [p.outfit_id, p.outfit_name])));
        rows = rows.filter(p => !outfit.value || p.outfit_id === outfit.value);
        const list = $("appearanceChoices");
        list.replaceChildren();
        for (const p of rows) {
            const b = document.createElement("button");
            b.type = "button";
            b.dataset.appearanceId = p.id;
            const label = document.createElement("b"), detail = document.createElement("small");
            label.textContent = p.name;
            detail.textContent = p.hair_name + " · " + p.outfit_name;
            b.append(label, detail);
            setAttr(b, "aria-pressed", String(p.id === appearanceDraft));
            b.onclick = () => void chooseAppearance(p);
            list.append(b);
        }
        const selected = rows.find(p => p.id === appearanceDraft) || rows[0];
        if (selected)
            void chooseAppearance(selected);
    };
    sex.onchange = renderChoices;
    age.onchange = renderChoices;
    hair.onchange = renderChoices;
    outfit.onchange = renderChoices;
    renderChoices();
    $("appearanceApplyBtn").onclick = async () => {
        if (appearancePending || !appearancePreviewReady || state.appearance_reason || appearanceDraft === state.player.appearance.preset_id)
            return;
        const chosen = appearanceDraft;
        appearancePending = true;
        refreshAppearanceAction();
        const ok = await send({ type: "set_appearance", preset_id: chosen, expected_preset_id: appearanceExpected });
        appearancePending = false;
        if (panel !== "appearance")
            return;
        if (ok && state.player.appearance.preset_id === chosen) {
            appearanceExpected = chosen;
            showToast("Đã lưu diện mạo.");
        }
        else {
            appearanceExpected = state.player.appearance.preset_id;
            appearancePreviewError = state.appearance_reason || "Chưa đổi được diện mạo. Vui lòng thử lại.";
        }
        refreshAppearanceAction();
    };
}
function initSettings() {
    const portrait = confirmedPreset()?.art.portrait ?? "ui/thuy-mac/demo/menu-settings.png";
    $("panelBody").innerHTML = `
    <section class="section settings-group settings-nav">
      <h3 class="sr-only">Nhân vật</h3>
      <div class="ui-setting settings-link">
        <button id="openJourneyBtn" type="button" class="settings-route-button" aria-label="Mở hành trình"><img src="assets/ui/icon-scroll.png" alt=""><span>Hành trình</span><span class="settings-chevron" aria-hidden="true">›</span></button>
      </div>
      <div class="ui-setting settings-link">
        <button id="openAppearanceBtn" type="button" class="settings-route-button" aria-label="Mở diện mạo"><img src="assets/${portrait}" alt=""><span>Diện mạo</span><span class="settings-chevron" aria-hidden="true">›</span></button>
      </div>
    </section>
    <section class="section settings-group settings-switches">
      <h3>Hiển thị</h3>
      <div class="ui-setting">
        <div class="settings-row-text"><b id="settingsPositionLabel">Tọa độ bản đồ</b><p>Vị trí X/Y/Z trên minimap.</p></div>
        <button type="button" data-ui-setting="showMinimapCoordinates" aria-labelledby="settingsPositionLabel" aria-controls="pos"></button>
      </div>
      <div class="ui-setting">
        <div class="settings-row-text"><b id="settingsPlayerNameLabel">Tên nhân vật</b><p>Tên trên đầu nhân vật trong cảnh.</p></div>
        <button type="button" data-ui-setting="playerName" aria-labelledby="settingsPlayerNameLabel"></button>
      </div>
      <div class="ui-setting">
        <div class="settings-row-text"><b id="settingsLabelsLabel">Tên NPC và địa điểm</b><p>Gợi ý tương tác luôn hiển thị.</p></div>
        <button type="button" data-ui-setting="worldLabels" aria-labelledby="settingsLabelsLabel"></button>
      </div>
    </section>
    <section class="section settings-group settings-switches">
      <h3>Điều khiển</h3>
      <div class="ui-setting">
        <div class="settings-row-text"><b id="controlModeLabel">Bố cục điều khiển</b><p id="controlModeStatus" role="status"></p></div>
        <select id="settingsControlMode" data-control-preference aria-labelledby="controlModeLabel">
          <option value="auto">Tự động</option><option value="keyboard">PC</option><option value="touch">Cảm ứng</option>
        </select>
      </div>
      <div class="ui-setting">
        <div class="settings-row-text"><b id="quickCastLabel">Thi triển nhanh (PC)</b><p>Bật: dùng ngay. Tắt: giữ phím ngắm rồi thả.</p></div>
        <button type="button" data-ui-setting="quickCast" aria-labelledby="quickCastLabel"></button>
      </div>
      <div class="ui-setting">
        <div class="settings-row-text"><b id="autoAimLabel">Tự chọn địch (PC)</b><p>Chỉ dùng với thi triển nhanh bằng phím.</p></div>
        <button type="button" data-ui-setting="keyboardAutoAim" aria-labelledby="autoAimLabel"></button>
      </div>
      <p id="uiSettingsStatus" class="ui-settings-status" role="status">Tùy chọn chỉ áp dụng trên trình duyệt này.</p>
    </section>
    <section class="section settings-group settings-screen">
      <div class="ui-setting settings-fullscreen">
        <button id="fullscreenBtn" type="button">Toàn màn hình</button>
        <p id="fullscreenStatus" role="status"></p>
      </div>
    </section>
    <section class="section settings-group settings-save">
      <h3>Lưu tiến độ</h3>
      <button id="saveBtn" type="button" aria-label="Lưu nhân vật ngay">Lưu ngay</button>
      <p>Tiến độ được tự động lưu khi chơi.</p>
      <p id="manualSaveStatus" class="ui-settings-status" role="status"></p>
    </section>`;
    bindControlPreference("settingsControlMode");
    $("openAppearanceBtn").onclick = () => openPanel("appearance");
    $("openJourneyBtn").onclick = () => { guideNpc = ""; openPanel("guide"); };
    $("fullscreenBtn").onclick = toggleFullscreen;
    refreshFullscreenSetting();
    const save = $("saveBtn");
    save.disabled = manualSavePending;
    save.onclick = saveCharacter;
    for (const button of $("panelBody").querySelectorAll("[data-ui-setting]")) {
        const key = button.dataset.uiSetting;
        const showSetting = () => {
            setAttr(button, "aria-pressed", String(uiSettings[key]));
            setText(button, uiSettings[key] ? "Bật" : "Tắt");
        };
        showSetting();
        button.onclick = () => {
            uiSettings[key] = !uiSettings[key];
            if (key === "showMinimapCoordinates")
                $("pos").hidden = !uiSettings[key];
            showSetting();
            try {
                localStorage.setItem(uiSettingsKey, JSON.stringify(uiSettings));
                setText($("uiSettingsStatus"), "Tùy chọn chỉ áp dụng trên trình duyệt này.");
            }
            catch {
                setText($("uiSettingsStatus"), "Đã áp dụng cho phiên này; trình duyệt không cho lưu khi tải lại.");
            }
        };
    }
}
function openPanel(which, options = {}) {
    if (!ready || zoneLoading)
        return;
    if (panel === which && !options.refresh) {
        if (options.toggle)
            closePanel();
        return;
    }
    if (inventoryDetailOpen && inventoryDetailOwner === "bag" && panel === "inventory")
        closeInventoryDetail(false);
    if (panel === "appearance" && which !== "appearance")
        appearanceEpoch++;
    cancelDashCharge();
    cancelCombatAim();
    if (!panel) {
        keys.clear();
        resetJoystick(undefined, false);
        inputQueued = false;
        void send({ type: "input", dx: 0, dy: 0, sprint: false }, true);
    }
    if (options.trigger) {
        panelReturnFocus = options.trigger;
    }
    else if (!panel) {
        const previousFocus = document.activeElement;
        panelReturnFocus =
            previousFocus instanceof HTMLElement &&
                previousFocus !== document.body &&
                !$("panel").contains(previousFocus)
                ? previousFocus
                : cv;
    }
    if (which !== "guide" && which !== "appearance")
        lastCharacterTab = which;
    panel = which;
    $("panel").dataset.panel = which;
    $("view").dataset.openPanel = which;
    $("panel").hidden = false;
    initSharedGear();
    $("panel").scrollTop = 0;
    $("panelBody").scrollTop = 0;
    characterTabs.hidden = false;
    setAttr(avatarBtn, "aria-expanded", "true");
    const activeTab = tabButtons.find((tab) => tab.dataset.characterTab === ((which === "guide" || which === "appearance") ? "settings" : which));
    for (const tab of tabButtons) {
        setAttr(tab, "aria-selected", String(tab === activeTab));
        tab.tabIndex = tab === activeTab ? 0 : -1;
    }
    const body = $("panelBody");
    if (activeTab) {
        setAttr(body, "role", "tabpanel");
        setAttr(body, "aria-labelledby", which === "guide" || which === "appearance" ? "panelTitle" : activeTab.id);
        body.tabIndex = 0;
    }
    else {
        body.removeAttribute("role");
        body.removeAttribute("aria-labelledby");
        body.removeAttribute("tabindex");
    }
    const p = state.player;
    if (which === "inventory") {
        $("panelTitle").textContent = "Hành trang";
        initInventory();
    }
    else if (which === "cult") {
        $("panelTitle").textContent = "Tu luyện";
        body.innerHTML = `<section class="section cultivation-overview">
      <div class="cultivation-profile">
        <div class="cultivation-info-heading">
          <div class="cultivation-realm-heading"><small>Cảnh giới</small><h3 id="cultRealm" aria-label="Cảnh giới hiện tại: ${state.realm_name}">${state.realm_name}</h3></div>
          <span id="cultivationState" class="cultivation-state" data-active="false"></span>
        </div>
        <dl class="cultivation-facts">
          <div><dt>Thiên phú</dt><dd id="cultAptitude">${p.aptitude}</dd></div>
          <div><dt>Linh căn</dt><dd id="cultRoots">${p.roots.join(" · ")}</dd></div>
          <div><dt>Công pháp</dt><dd id="cultMethod">Thanh Khê Dẫn Khí Quyết <small class="cult-default-method">Mặc định</small></dd></div>
        </dl>
      </div>
      <div class="cultivation-progress">
        <div class="row cultivation-progress-label"><b>Tu vi</b><span id="pCultText"></span></div>
        <div id="cultProgressMeter" class="meter cultmeter" role="progressbar" aria-label="Tiến độ tu vi" aria-valuemin="0"><i id="pCult"></i></div>
      </div>
      <div class="cultivation-actions">
        <button id="medBtn" type="button" aria-label="Bắt đầu vận công (T)"><span id="medButtonLabel">Vận công</span><kbd aria-hidden="true">T</kbd></button>
        <button id="breakBtn" type="button" aria-label="Đột phá cảnh giới">Đột phá</button>
      </div>
      <p id="cultActionReason"></p>
    </section>
    <section class="section cultivation-help"><h3>Nguyên lý</h3>
      <p>Hấp thu linh khí để tăng tu vi, không phải giết quái.</p>
      <p>Vận công tại Linh Khê Đài (Thanh Khê Thôn) hoặc Tĩnh Mộc Đài (Ngoại Vực) để tu luyện nhanh hơn. Di chuyển hoặc bị tấn công sẽ ngừng vận công.</p>
    </section>`;
        initPotential();
        $("medBtn").onclick = () => void send({ type: "meditate", active: !state.player.meditating });
        $("breakBtn").onclick = async () => {
            if ((await send({ type: "breakthrough" })) && panel === "cult")
                openPanel("cult", { refresh: true });
        };
    }
    else if (which === "skill") {
        $("panelTitle").textContent = "Kỹ năng";
        initSkills();
    }
    else if (which === "craft") {
        $("panelTitle").textContent = "Nghề nghiệp";
        initCraft();
    }
    else if (which === "settings") {
        $("panelTitle").textContent = "Cài đặt";
        initSettings();
    }
    else if (which === "appearance") {
        $("panelTitle").textContent = "Diện mạo";
        initAppearance();
    }
    else if (which === "guide") {
        $("panelTitle").textContent = "Hành trình";
        initGuide();
    }
    layoutSharedGear();
    icons(body);
    hud();
    (which === "guide" ? $("guideTasksBtn") : which === "appearance" ? $("appearanceBackBtn") : activeTab || $("closePanel")).focus({ preventScroll: true });
}
function closePanel() {
    if (inventoryDetailOpen)
        closeInventoryDetail(false);
    storageDropArmed = null;
    gearSignature = "";
    if (panel === "appearance")
        appearanceEpoch++;
    const wasOpen = !!panel;
    panel = "";
    $("panel").hidden = true;
    delete $("panel").dataset.panel;
    delete $("view").dataset.openPanel;
    layoutSharedGear();
    characterTabs.hidden = true;
    setAttr(avatarBtn, "aria-expanded", "false");
    if (wasOpen && !zoneLoading)
        (panelReturnFocus?.isConnected && panelReturnFocus.getClientRects().length ? panelReturnFocus : cv).focus({
            preventScroll: true,
        });
    panelReturnFocus = null;
    if (ready && !zoneLoading)
        hud();
}
window.addEventListener("keydown", (e) => {
    if (worldMapDialog.open) {
        mapCloseKey(e);
        return;
    }
    if (!ready || zoneLoading)
        return;
    const target = e.target;
    let k = e.key.toLowerCase();
    if (k === "escape" && (dashGesture.active || awaitingSecondDash())) {
        e.preventDefault();
        cancelDashCharge();
        return;
    }
    if (k === "escape" && aimActive()) {
        e.preventDefault();
        cancelCombatAim();
        return;
    }
    if (k === "escape" && panel && inventoryDetailOpen) {
        e.preventDefault();
        closeInventoryDetail(true);
        return;
    }
    if (k === "escape" && gearDrawerVisible()) {
        e.preventDefault();
        setGearDrawerOpen(false);
        return;
    }
    if (k === "escape" && panel) {
        e.preventDefault();
        closePanel();
        return;
    }
    if (target?.matches("input,textarea,select,[contenteditable=true]"))
        return;
    if (["m", "h", "l"].includes(k) && (e.ctrlKey || e.altKey || e.metaKey))
        return;
    if (k === " " && !panel && (!target?.closest("button") || target.closest(".skill"))) {
        e.preventDefault();
        pressKeyboardDash(e.repeat);
        return;
    }
    if ((k === " " || k === "enter") && target?.closest("button"))
        return;
    if ([
        "w",
        "a",
        "s",
        "d",
        " ",
        "q",
        "e",
        "r",
        "x",
        "f",
        "b",
        "c",
        "m",
        "h",
        "l",
        "k",
        "j",
        "t",
        "1",
        "v",
        "escape",
    ].includes(k))
        e.preventDefault();
    if (k === "shift") {
        if (!panel && !touchMode() && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat && !keys.has("shift")) {
            keys.add("shift");
            void sendInput();
        }
        return;
    }
    if (["w", "a", "s", "d"].includes(k)) {
        const had = keys.has(k);
        if (e.repeat && !had)
            return;
        keys.add(k);
        if (!panel && target !== cv)
            cv.focus({ preventScroll: true });
        if (!had)
            void sendInput();
        return;
    }
    if (e.repeat)
        return;
    switch (k) {
        case " ":
            break; // Space commits on the initial keydown above.
        case "q":
        case "e":
        case "r":
        case "x":
            if (isCastSlot(k) && !uiSettings.quickCast && !touchMode()) {
                if (!aimActive() && validCastSlot(k)) {
                    keyboardAim = { slot: k, key: k, owner: state.world_id };
                    syncAimUi();
                }
            }
            else
                useSkill(k, undefined, "keyboard");
            break;
        case "f":
            interact();
            break;
        case "b":
            openPanel("inventory", { toggle: true });
            break;
        case "c":
            openPanel("cult", { toggle: true });
            break;
        case "k":
            openPanel("skill", { toggle: true });
            break;
        case "j":
            openPanel("craft", { toggle: true });
            break;
        case "t":
            void send({ type: "meditate", active: !state.player.meditating });
            break;
        case "v":
            useSkill("mount");
            break;
        case "1":
            useSkill("pill");
            break;
        case "h":
        case "l":
            guideNpc = "";
            if (panel !== "guide")
                openPanel("guide");
            showGuideSection(k === "h" ? "controls" : "journal");
            $(k === "h" ? "guideControlsBtn" : "guideJournalBtn")?.focus({ preventScroll: true });
            break;
        case "m":
            openMap();
            break;
        case "escape":
            closePanel();
            break;
    }
});
window.addEventListener("keyup", (e) => {
    const k = e.key.toLowerCase();
    if (k === " " && keyboardDashHeld) {
        e.preventDefault();
        keyboardDashHeld = false;
    }
    if (keyboardAim?.key === k) {
        const chosen = keyboardAim;
        keyboardAim = null;
        syncAimUi();
        if (chosen.owner === state.world_id && !worldMapDialog.open && !zoneLoading)
            useSkill(chosen.slot, aimedPointer());
    }
    if (k === "shift" && e.shiftKey)
        return; // the other physical Shift is still down
    if (keys.delete(k))
        void sendInput();
});
window.addEventListener("blur", () => cancelViewportInput());
document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        cancelViewportInput();
    }
});
function readMouse(e) {
    const r = cv.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) * viewW / r.width;
    mouse.y = (e.clientY - r.top) * viewH / r.height;
    mouseKnown = true;
}
cv.addEventListener("pointermove", e => {
    if (!ready || zoneLoading || worldMapDialog.open || e.pointerType === "touch" || joystick.pointer === e.pointerId)
        return;
    readMouse(e);
});
cv.addEventListener("pointerdown", e => {
    if (!ready || zoneLoading || worldMapDialog.open)
        return;
    if (touchMode() && (e.pointerType !== "mouse" || e.button === 0)) {
        // Preserve the existing (possibly elevation-aware) target transform, but
        // never change aim/lock just because a blank movement contact starts.
        const before = { ...mouse }, known = mouseKnown;
        readMouse(e);
        const local = aimTarget(), target = targetAtPointer(local), quarter = inMovementQuarter({ x: e.clientX, y: e.clientY }, cv.getBoundingClientRect());
        if (!target && quarter) {
            if (beginJoystick(e, cv) || joystick.pointer !== null) {
                mouse = before;
                mouseKnown = known;
                return;
            }
        }
        if (aimActive() || dashGesture.active || panel || !state.player.alive) {
            mouse = before;
            mouseKnown = known;
            return;
        }
        cv.focus();
        e.preventDefault();
        setTouchAim(camX + mouse.x - shownX, logicalY(camX + mouse.x, camY + mouse.y) - shownY);
        selectTargetLock(local);
        return;
    }
    if (aimActive() || dashGesture.active)
        return;
    cv.focus();
    readMouse(e);
    const local = aimTarget();
    if (e.pointerType === "touch" || touchMode()) {
        e.preventDefault();
        setTouchAim(camX + mouse.x - shownX, logicalY(camX + mouse.x, camY + mouse.y) - shownY);
        selectTargetLock(local);
        return; // mobile field tap selects; normal attack is a separate belt button
    }
    if (e.button === 0 && e.shiftKey) {
        e.preventDefault();
        selectTargetLock(local);
        return;
    }
    if (e.button === 0)
        useSkill("strike");
    else if (e.button === 2) {
        e.preventDefault();
        useSkill("kick");
    }
});
cv.addEventListener("contextmenu", e => e.preventDefault());
for (const el of skillButtons) {
    const slot = el.dataset.skill ?? "strike";
    if (slot === "dodge") {
        el.addEventListener("pointerdown", e => {
            if (e.pointerType === "mouse" && e.button !== 0)
                return;
            e.preventDefault();
            e.stopPropagation();
            startDash({ kind: "pointer", id: e.pointerId }, el);
        });
        el.addEventListener("pointerup", e => {
            if (dashGesture.active?.source.kind !== "pointer" || dashGesture.active.source.id !== e.pointerId)
                return;
            e.preventDefault();
            e.stopPropagation();
            releaseDash({ kind: "pointer", id: e.pointerId });
        });
        const cancel = (e) => {
            const a = dashGesture.active;
            if (a?.source.kind === "pointer" && a.source.id === e.pointerId && a.phase === "held")
                cancelDashCharge();
        };
        el.addEventListener("pointercancel", cancel);
        el.addEventListener("lostpointercapture", cancel);
        el.addEventListener("click", e => {
            e.preventDefault();
            const pointer = e.pointerType, fromTouch = e.sourceCapabilities?.firesTouchEvents;
            if (e.detail === 0 && !pointer && !fromTouch && !dashGesture.active)
                tapDash();
        });
        continue;
    }
    if (!isCastSlot(slot)) {
        let pressedEpoch = -1;
        el.addEventListener("pointerdown", () => { pressedEpoch = viewportInputEpoch; });
        el.addEventListener("pointercancel", () => { pressedEpoch = -1; });
        el.onclick = e => {
            const pointer = e.pointerType;
            const fromTouch = e.sourceCapabilities?.firesTouchEvents;
            const keyboard = e.detail === 0 && !pointer && !fromTouch;
            if (!keyboard && pressedEpoch !== viewportInputEpoch)
                return;
            pressedEpoch = -1;
            useSkill(slot);
        };
        continue;
    }
    el.addEventListener("pointerdown", e => {
        if (!ready || zoneLoading || worldMapDialog.open || !state.player.alive ||
            (e.pointerType === "mouse" && e.button !== 0) || aimActive() || dashGesture.active)
            return;
        e.preventDefault();
        // Locked skills still open their real learning page on a tap.
        if (!castGesture.start(e.pointerId, slot, state.world_id, e.clientX, e.clientY, e.pointerType !== "mouse" || touchMode()))
            return;
        gestureElement = el;
        try {
            el.setPointerCapture(e.pointerId);
        }
        catch {
            cancelCombatAim();
            return;
        }
        syncAimUi();
    });
    el.addEventListener("pointermove", e => {
        if (castGesture.move(e.pointerId, e.clientX, e.clientY))
            e.preventDefault();
    });
    el.addEventListener("pointerup", e => {
        if (castGesture.active?.pointer !== e.pointerId)
            return;
        e.preventDefault();
        const [sx, sy] = dragScale();
        const result = castGesture.release(e.pointerId, e.clientX, e.clientY, state.world_id, aimCancel.hidden ? undefined : aimCancel.getBoundingClientRect(), sx, sy);
        gestureElement = null;
        if (el.hasPointerCapture(e.pointerId))
            el.releasePointerCapture(e.pointerId);
        syncAimUi();
        if (!result?.aim || result.owner !== state.world_id)
            return;
        if (result.tap)
            useSkill(slot, undefined, result.touch ? "auto" : "pointer");
        else
            useSkill(slot, result.aim);
    });
    const cancel = (e) => {
        if (castGesture.active?.pointer !== e.pointerId)
            return;
        const active = castGesture.cancel(e.pointerId);
        gestureElement = null;
        if (active && el.hasPointerCapture(e.pointerId))
            el.releasePointerCapture(e.pointerId);
        syncAimUi();
    };
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("lostpointercapture", cancel);
    // Pointer release already committed. Click detail=0 is keyboard or
    // assistive-technology activation, not a synthesized pointer double-cast.
    el.addEventListener("click", e => {
        const pointerType = e.pointerType;
        const fromTouch = e.sourceCapabilities?.firesTouchEvents;
        if (e.detail !== 0 || pointerType || fromTouch || aimActive())
            return;
        useSkill(slot, undefined, touchMode() ? "auto" : "keyboard");
    });
}
const joyBase = $("joystick");
const joyKnob = $("joystickKnob");
const mobileControls = $("mobileControls");
let joystickCapture = null;
function joystickObstacles() {
    // Only actual visible interactive/overlay elements, not the transparent
    // wheel container or an artificial full-screen hit layer.
    return Array.from(document.querySelectorAll(".skill,#context,#quickItems,#aimCancel,.map-sidebar,.char,#hudFullscreenBtn"))
        .filter(el => !el.closest("[hidden]") && getComputedStyle(el).visibility !== "hidden" && getComputedStyle(el).display !== "none")
        .map(el => el.getBoundingClientRect()).filter(r => r.width > 0 && r.height > 0);
}
function beginJoystick(e, capture) {
    if (!ready || zoneLoading || !touchMode() || worldMapDialog.open || panel || !state.player.alive || joystick.pointer !== null || (e.pointerType === "mouse" && e.button !== 0))
        return false;
    const dash = dashGesture.active;
    if (dash?.source.kind === "pointer" && dash.source.id === e.pointerId || castGesture.active?.pointer === e.pointerId)
        return false;
    const base = joyBase.getBoundingClientRect(), style = getComputedStyle(mobileControls);
    const center = joystick.begin(e.pointerId, { x: e.clientX, y: e.clientY }, cv.getBoundingClientRect(), Math.min(base.width, base.height), { left: parseFloat(style.left) || 0, bottom: parseFloat(style.bottom) || 0 }, joystickObstacles());
    if (!center)
        return false;
    try {
        capture.setPointerCapture(e.pointerId);
    }
    catch {
        joystick.reset(e.pointerId);
        return false;
    }
    joystickCapture = capture;
    joyBase.style.setProperty("--joy-x", `${center.x - (base.left + base.width / 2)}px`);
    joyBase.style.setProperty("--joy-y", `${center.y - (base.top + base.height / 2)}px`);
    joyBase.classList.add("engaged");
    joyBase.dataset.pointer = String(e.pointerId);
    e.preventDefault();
    e.stopPropagation();
    // Neutral at first contact even if visual centre had to be clamped.
    void sendInput();
    return true;
}
function updateJoystick(e) {
    const v = joystick.move(e.pointerId, { x: e.clientX, y: e.clientY });
    if (!v)
        return;
    e.preventDefault();
    joyKnob.style.setProperty("--jx", `${v.knobX}px`);
    joyKnob.style.setProperty("--jy", `${v.knobY}px`);
    if (v.dx || v.dy)
        setTouchAim(v.dx, v.dy);
    void sendInput();
}
function resetJoystick(pointer, notify = true) {
    const id = joystick.pointer, capture = joystickCapture;
    if (!joystick.reset(pointer))
        return;
    joystickCapture = null;
    joyKnob.style.setProperty("--jx", "0px");
    joyKnob.style.setProperty("--jy", "0px");
    joyBase.style.removeProperty("--joy-x");
    joyBase.style.removeProperty("--joy-y");
    joyBase.classList.remove("engaged");
    delete joyBase.dataset.pointer;
    if (id !== null && capture?.hasPointerCapture(id))
        capture.releasePointerCapture(id);
    if (notify)
        void sendInput();
}
let viewportInputEpoch = 0;
function cancelViewportInput() {
    viewportInputEpoch++;
    keyboardDashHeld = false;
    cancelDashCharge();
    cancelCombatAim();
    for (const contact of quickContacts)
        contact.cancel();
    mouseKnown = false;
    const moving = keys.size > 0 || joystick.pointer !== null || !!joystick.dx || !!joystick.dy || !!state?.sprint?.active;
    keys.clear();
    resetJoystick(undefined, moving);
}
const viewportChanged = () => { if (ready) {
    cancelViewportInput();
    requestAnimationFrame(layoutSharedGear);
} };
window.addEventListener("resize", viewportChanged, { passive: true });
window.addEventListener("orientationchange", viewportChanged, { passive: true });
screen.orientation?.addEventListener("change", viewportChanged);
window.visualViewport?.addEventListener("resize", viewportChanged, { passive: true });
joyBase.addEventListener("pointerdown", e => { beginJoystick(e, joyBase); });
for (const owner of [cv, joyBase]) {
    owner.addEventListener("pointermove", updateJoystick);
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"])
        owner.addEventListener(ev, e => resetJoystick(e.pointerId));
}
$("context").onclick = () => {
    // A live target can move/expire between HUD render and a tap. Never execute
    // a different action merely because its target became nearest meanwhile.
    const button = $("context"), target = nearbyTarget();
    if (!target || button.hidden || target.kind !== button.dataset.targetKind || String(target.object.id) !== button.dataset.targetId) {
        if (ready && !zoneLoading)
            hud();
        return;
    }
    void interact();
};
// Keep keyboard/assistive activation focus on the minimap, but return
// pointer-driven map navigation to the playfield. Otherwise the next Space
// is consumed by the focused minimap and reopens it instead of dashing.
mini.onclick = e => openMap(e.detail === 0 ? mini : cv);
mini.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        e.stopPropagation();
        if (!e.repeat)
            openMap(mini);
    }
});
// Pointer browsing returns to the playfield on close so Space is the game
// dash again. Keyboard users keep the expected accessible return focus.
avatarBtn.onclick = e => {
    const pointer = e.detail !== 0;
    if (panel) {
        closePanel();
        if (pointer)
            cv.focus({ preventScroll: true });
    }
    else
        openPanel(lastCharacterTab, { trigger: pointer ? cv : avatarBtn });
};
function selectCharacterTab(tab) {
    openPanel(tab.dataset.characterTab);
}
for (const tab of tabButtons)
    tab.onclick = () => selectCharacterTab(tab);
characterTabs.addEventListener("keydown", (e) => {
    const active = tabButtons.indexOf(e.target);
    if (active < 0)
        return;
    const count = tabButtons.length;
    const positions = {
        Home: 0,
        End: count - 1,
        ArrowRight: (active + 1) % count,
        ArrowLeft: (active + count - 1) % count,
    };
    const index = positions[e.key] ?? -1;
    if (index < 0)
        return;
    e.preventDefault();
    selectCharacterTab(tabButtons[index]);
});
$("pos").hidden = !uiSettings.showMinimapCoordinates;
$("closePanel").onclick = e => {
    closePanel();
    if (e.detail !== 0)
        cv.focus({ preventScroll: true });
};
$("respawn").onclick = () => void send({ type: "respawn" });
async function boot() {
    // Canvas labels redraw every frame; load the actual Vietnamese face
    // without blocking startup or touching engine state if fonts fail.
    if (document.fonts)
        void document.fonts.load('700 10px "1W Viet Sans"').catch(() => { });
    try {
        const s = await getJson("/api/state");
        await setState(s);
        ready = true;
        icons();
        resize();
        hud();
        new ResizeObserver(resize).observe(cv);
        // Measure the full-bleed map card; absolute text overlays cannot change its size.
        // The panel is an independent overlay; resizing it must not resize cv.
        const mapCard = document.querySelector(".map-sidebar .mini");
        const view = $("view");
        const alignCharacterPanel = () => {
            view.style.setProperty("--character-panel-top", (mapCard.getBoundingClientRect().bottom - view.getBoundingClientRect().top) + "px");
            requestAnimationFrame(layoutSharedGear);
        };
        const mapLayout = new ResizeObserver(alignCharacterPanel);
        mapLayout.observe(mapCard);
        mapLayout.observe(view);
        alignCharacterPanel();
        refreshPortrait();
        cv.focus();
        requestAnimationFrame(render);
    }
    catch (e) {
        // The hosted bridge leaves the original save untouched on initialization
        // failure. Show that persistent reason instead of pretending a new character
        // loaded or asking the player to reset the browser.
        if (e instanceof Error && e.name === "SaveMigrationError") {
            const overlay = $("zoneLoading");
            setText(overlay, e.message);
            overlay.hidden = false;
            const status = $("serverStatus");
            if (status)
                setText(status, e.message);
            console.error(e);
            return;
        }
        $("zoneLoading").hidden = true;
        const status = $("serverStatus");
        if (status)
            setText(status, "Không thể mở máy chủ");
        showToast("Chạy server Rust rồi tải lại.");
        console.error(e);
    }
}
void boot();
