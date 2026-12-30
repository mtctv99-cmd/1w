// The browser renders and sends intent. Rust owns movement, combat, inventory and cultivation.
type Building = {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  w: number;
  h: number;
};
type Poi = {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  description: string;
  target_world?: string | null;
  target_spawn?: [number, number] | null;
};
type Decor = { id: string; kind: string; x: number; y: number; radius: number };
type World = {
  id: string;
  name: string;
  width: number;
  height: number;
  tile_size: number;
  spawn: number[];
  river: { x: number; width: number; bridges: number[][] };
  buildings: Building[];
  paths: { x: number; y: number; w: number; h: number; kind: string }[];
  trees: number[][];
  props: Decor[];
  pois: Poi[];
  mobs: any[];
};
type Player = {
  name: string;
  x: number;
  y: number;
  facing: string;
  hp: number;
  qi: number;
  stamina: number;
  cultivation: number;
  realm: number;
  sword_xp: number;
  roots: string[];
  aptitude: string;
  spirit_stones: number;
  inventory: Record<string, number>;
  sword_rank: number;
  equipped_weapon: string;
  weapons: Record<string, number>;
  weapon_xp: Record<string, number>;
  skill_mastery: Record<string, number>;
  learned_skills: string[];
  profession_xp: Record<string, number>;
  meditating: boolean;
  alive: boolean;
};
type Mob = {
  id: string;
  name: string;
  kind: string;
  x: number;
  y: number;
  hp: number;
  max_hp: number;
  respawn: number;
};
type Fx = {
  id: number;
  kind: string;
  x: number;
  y: number;
  tx: number;
  ty: number;
  damage: number;
  ttl: number;
};
type Npc = {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  facing: string;
  activity: string;
  moving: boolean;
  energy: number;
};
type NpcQuest = {
  id: string;
  npc_id: string;
  npc_name: string;
  world_id: string;
  title: string;
  description: string;
  status: "available" | "accepted" | "completed";
  required_item: "herb" | "ore";
  required_count: number;
  inventory_count: number;
  reward_stones: number;
  can_accept: boolean;
  can_turn_in: boolean;
};
type State = {
  world_id: string;
  player: Player;
  mobs: Mob[];
  npcs?: Npc[];
  npc_quests?: NpcQuest[];
  world_hour?: number;
  world_day?: number;
  effects: Fx[];
  logs: { id: number; text: string; kind: string }[];
  cooldowns: Record<string, number>;
  resource_timers: Record<string, number>;
  realm_name: string;
  breakthrough_need: number;
  skill_rank: number;
  time: number;
  last_message: string;
};
type Cmd = Record<string, unknown> & { type: string };
type CharacterTab = "cult" | "inventory" | "skill" | "craft" | "settings";
type PanelKind = CharacterTab | "guide";
const uiSettingsKey = "1w-ui-settings-v1";
const uiDefaults = {
  minimapPosition: true,
  worldLabels: true,
  journalOnStart: false,
};
type UiSetting = keyof typeof uiDefaults;
function loadUiSettings(): typeof uiDefaults {
  const settings = { ...uiDefaults };
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(uiSettingsKey) || "null");
    if (raw && typeof raw === "object") {
      for (const key of Object.keys(settings) as UiSetting[]) {
        const value = (raw as Partial<Record<UiSetting, unknown>>)[key];
        if (typeof value === "boolean") settings[key] = value;
      }
    }
  } catch {
    // The game also runs with storage unavailable.
  }
  return settings;
}
const uiSettings = loadUiSettings();
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const cv = $<HTMLCanvasElement>("game"),
  ctx = cv.getContext("2d")!;
const mini = $<HTMLCanvasElement>("mini"),
  mc = mini.getContext("2d")!;
const portrait = $<HTMLCanvasElement>("portrait"),
  pc = portrait.getContext("2d")!;
const bg = document.createElement("canvas"),
  bc = bg.getContext("2d")!;
const miniBase = document.createElement("canvas"),
  mbc = miniBase.getContext("2d")!;
const portraitArt = new Image();
portraitArt.src = "assets/ui/thuy-mac/demo/portrait-van-du.png";
const sprite = new Image();
sprite.src = "assets/swordsman.png";
const artAssets: Record<string, HTMLImageElement> = {};
for (const n of [
  "building-tea",
  "building-herb",
  "building-forge",
  "building-home_a",
  "building-home_b",
  "building-shrine",
  "prop-tree",
  "prop-pine",
  "prop-cherry",
  "prop-bamboo",
  "prop-rock",
  "prop-well",
  "prop-lantern",
  "prop-dummy",
  "prop-gate",
  "prop-herb",
  "prop-ore",
  "prop-altar",
  "mob-boar",
  "fx-linh-chan",
  "fx-phong-nhan",
  "fx-sword-swing",
  "npc-sprites",
]) {
  const im = new Image();
  im.src = `assets/${n}.png`;
  artAssets[n] = im;
  if (n.startsWith("fx-")) im.addEventListener("load", () => icons(document));
}
function asset(
  c: CanvasRenderingContext2D,
  id: string,
  x: number,
  y: number,
): boolean {
  const im = artAssets[id];
  if (!im?.complete || !im.naturalWidth) return false;
  const w = im.naturalWidth,
    h = im.naturalHeight;
  c.drawImage(im, Math.round(x - w / 2), Math.round(y - h + 1));
  return true;
}
let world: World,
  state: State,
  ready = false,
  zoneLoading = false,
  zoneEpoch = 0,
  connected = false,
  shownX = 0,
  shownY = 0,
  camX = 0,
  camY = 0,
  viewW = 560,
  viewH = 320,
  pxScale = 2,
  now = 0,
  lastFrame = 0,
  lastUI = 0,
  mouse = { x: 0, y: 0 },
  panel: PanelKind | "" = "",
  toastTimer = 0,
  latestTime = -1;
const keys = new Set<string>();
let inputBusy = false,
  inputQueued = false;
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const dist = (a: number, b: number, c: number, d: number) =>
  Math.hypot(a - c, b - d);
const palette = {
  dark: "#273939",
  grass: "#739d56",
  wood: "#5a4731",
  stone: "#b3aa8b",
  roof: "#334b58",
};
const fill = (
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
) => {
  c.fillStyle = col;
  c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
};
function poly(c: CanvasRenderingContext2D, p: number[][], col: string) {
  c.fillStyle = col;
  c.beginPath();
  for (let i = 0; i < p.length; i++) {
    if (i) c.lineTo(Math.round(p[i][0]), Math.round(p[i][1]));
    else c.moveTo(Math.round(p[i][0]), Math.round(p[i][1]));
  }
  c.closePath();
  c.fill();
}
function line(c: CanvasRenderingContext2D, p: number[][], col: string, w = 1) {
  c.strokeStyle = col;
  c.lineWidth = w;
  c.beginPath();
  p.forEach((v, i) =>
    i
      ? c.lineTo(Math.round(v[0]), Math.round(v[1]))
      : c.moveTo(Math.round(v[0]), Math.round(v[1])),
  );
  c.stroke();
}
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
let rr = rng(1003);
const rnd = (a: number, b: number) => Math.floor(rr() * (b - a + 1)) + a;
function stonePath(
  c: CanvasRenderingContext2D,
  b: { x: number; y: number; w: number; h: number; kind: string },
) {
  fill(
    c,
    b.x - 2,
    b.y - 2,
    b.w + 4,
    b.h + 4,
    b.kind === "dirt" ? "#8e8051" : "#576650",
  );
  fill(c, b.x, b.y, b.w, b.h, b.kind === "dirt" ? "#b9a375" : "#b3b39a");
  for (let yy = b.y; yy < b.y + b.h; yy += 8) {
    let off = ((yy - b.y) / 8) % 2 ? 7 : 0;
    for (let xx = b.x - off; xx < b.x + b.w; xx += 14) {
      let x = Math.max(b.x, xx),
        w = Math.min(b.x + b.w, xx + 13) - x;
      if (w > 0)
        fill(
          c,
          x,
          yy + 1,
          w,
          Math.min(7, b.y + b.h - yy - 1),
          b.kind === "dirt"
            ? ["#b5a173", "#bfac80", "#c2ac78"][rnd(0, 2)]
            : ["#c5c0a5", "#bdb69b", "#b2b5a4", "#c9c3ae"][rnd(0, 3)],
        );
    }
  }
}
// The village uses live terrain layers, not an assembled screenshot.
// Alpha scenery is clipped to authored ground/river geometry; Rust still
// owns all collision and the actual bridge openings.
const townTerrainFiles = {
  grass: "grass",
  earth: "dirt",
  stone: "cobble",
  water: "water",
  rock: "rock",
  bank: "riverbank",
  falls: "waterfall",
} as const;
type TownTerrainKey = keyof typeof townTerrainFiles;
const townTerrain = {} as Record<TownTerrainKey, HTMLImageElement>;
const townTerrainLoaded = Promise.all(
  (Object.entries(townTerrainFiles) as [TownTerrainKey, string][]).map(
    ([key, name]) =>
      new Promise<void>((resolve) => {
        const art = new Image();
        townTerrain[key] = art;
        art.addEventListener("load", () => resolve(), { once: true });
        art.addEventListener("error", () => resolve(), { once: true });
        art.src = `assets/terrain/${name}.png`;
      }),
  ),
);
const townTexturesReady = () =>
  Object.values(townTerrain).every((im) => im.complete && im.naturalWidth > 0);
townTerrainLoaded.then(() => {
  if (world?.id === "thanh_khe_thon" && ready && !zoneLoading && townTexturesReady()) {
    drawGround();
    rebuildMiniBase();
  }
});
function terrainPattern(c: CanvasRenderingContext2D, key: TownTerrainKey, size = 64) {
  const im = townTerrain[key];
  const pattern = c.createPattern(im, "repeat");
  if (pattern) pattern.setTransform(new DOMMatrix().scale(size / im.naturalWidth, size / im.naturalHeight));
  return pattern;
}
function terrainFoot(
  c: CanvasRenderingContext2D,
  key: TownTerrainKey,
  x: number,
  y: number,
  w: number,
  mirror = false,
) {
  const im = townTerrain[key];
  const h = Math.round(w * im.naturalHeight / im.naturalWidth);
  c.save();
  c.translate(Math.round(x), Math.round(y));
  if (mirror) c.scale(-1, 1);
  c.drawImage(im, -Math.round(w / 2), -h, w, h);
  c.restore();
}
type GroundArea = World["paths"][number];
function groundMask(c: CanvasRenderingContext2D, r: GroundArea, salt: number, pad = 0) {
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
    if (r > l) c.rect(l, top + row, r - l, Math.min(4, h - row));
  }
}
function texturedGround(
  c: CanvasRenderingContext2D,
  texture: CanvasPattern | null,
  areas: GroundArea[],
  pad = 0,
) {
  if (!texture || !areas.length) return;
  c.save();
  c.beginPath();
  areas.forEach((area, i) => groundMask(c, area, i * 11, pad));
  c.clip();
  c.fillStyle = texture;
  c.fillRect(0, 0, world.width, world.height);
  c.restore();
}
function drawTexturedTown() {
  const grass = terrainPattern(bc, "grass");
  const earth = terrainPattern(bc, "earth", 48);
  const stone = terrainPattern(bc, "stone");
  const water = terrainPattern(bc, "water");
  if (!grass || !earth || !stone || !water) return;
  bc.fillStyle = grass;
  bc.fillRect(0, 0, world.width, world.height);
  const paved = world.paths.filter((p) => p.kind !== "dirt");
  const dirt = world.paths.filter((p) => p.kind === "dirt");
  texturedGround(bc, earth, paved, 4);
  texturedGround(bc, earth, dirt);
  texturedGround(bc, stone, paved);

  const { x, width, bridges } = world.river;
  // Shore overlays stay close to the true river footprint. Draw over
  // land/paths first, then restore the exact open surface at both bridges.
  if (width > 0) {
    bc.fillStyle = water;
    bc.fillRect(x, 0, width, world.height);
    bc.save();
    bc.beginPath();
    bc.rect(x - 5, 0, width + 10, world.height);
    bc.clip();
    const step = 34;
    for (let y = -8; y <= world.height + step; y += step) {
      if (bridges.some(([lo, hi]) => y > lo - 8 && y - 52 < hi + 9)) continue;
      const offset = Math.floor(y / step) % 3;
      terrainFoot(bc, "bank", x + offset, y, 26, true);
      terrainFoot(bc, "bank", x + width - offset, y + 8, 26);
    }

    // The waterfall and its rock ledges are placed inside the collision
    // river at the north head, away from both crossing lanes.
    const middle = x + width / 2;
    for (const [dx, y, w, mirror] of [
      [-37, 111, 42, 0], [31, 125, 48, 1], [-32, 154, 46, 0],
      [35, 172, 46, 1], [-33, 190, 37, 1], [28, 219, 33, 0],
    ] as const) terrainFoot(bc, "rock", middle + dx, y, w, mirror === 1);
    terrainFoot(bc, "falls", middle, 169, Math.min(width - 6, 79));
    bc.restore();
  }
  for (const [start, end] of bridges) {
    // The tile surface marks precisely the authoritative bridge lane.
    const bridge = { x: x - 9, y: start, w: width + 18, h: end - start, kind: "stone" };
    texturedGround(bc, earth, [bridge], 3);
    texturedGround(bc, stone, [bridge]);
    // Generated stone abutments on each outer corner, not inside the route.
    for (const cx of [x - 4, x + width + 4]) {
      terrainFoot(bc, "rock", cx, start + 3, 19, cx > x);
      terrainFoot(bc, "rock", cx, end + 7, 19, cx < x);
    }
  }
}
function drawTownWaterMotion(c: CanvasRenderingContext2D, t: number) {
  const { x, width, bridges } = world.river;
  if (width < 26 || !visibleBounds(x, 0, width, world.height, 0)) return;
  const im = townTerrain.water;
  const left = x + 12, flowWidth = Math.max(6, width - 24);
  c.save();
  c.globalAlpha = 0.32;
  for (let row = Math.max(0, Math.floor(camY / 22)); row * 22 < camY + viewH; row++) {
    const y = row * 22 + (Math.floor(t / 140 + row * 5) % 18);
    if (y < 169 || y > world.height - 6 || bridges.some(([lo, hi]) => y >= lo - 6 && y <= hi + 6)) continue;
    const xx = left + ((row * 7 + Math.floor(t / 490)) % (flowWidth - 8));
    // Replay small true ripples sampled from the generated stream tile.
    const tx = (row * 9) % Math.max(1, im.naturalWidth - 14);
    const ty = (row * 13 + Math.floor(t / 210)) % Math.max(1, im.naturalHeight - 5);
    c.drawImage(im, tx, ty, 14, 5, xx, y, 12, 4);
  }
  c.restore();
}
function drawGround() {
  const town = world.id === "thanh_khe_thon";
  if (town && townTexturesReady()) {
    bg.width = world.width;
    bg.height = world.height;
    bc.imageSmoothingEnabled = false;
    drawTexturedTown();
    return;
  }
  // The same world always keeps the same terrain detail when revisited.
  rr = rng(
    town
      ? 1003
      : Array.from(world.id).reduce(
          (hash, ch) => Math.imul(hash, 31) + ch.charCodeAt(0),
          1003,
        ),
  );
  bg.width = world.width;
  bg.height = world.height;
  bc.imageSmoothingEnabled = false;
  fill(bc, 0, 0, bg.width, bg.height, "#72984f");
  for (let y = 0; y < world.height; y += 16)
    for (let x = 0; x < world.width; x += 16) {
      let region = town
        ? x > 790 || y > 590 || x < 90
        : x < 48 ||
          x > world.width - 80 ||
          y < 80 ||
          y > world.height - 80 ||
          (Math.floor(x / 96) + Math.floor(y / 112)) % 4 === 0;
      fill(
        bc,
        x,
        y,
        16,
        16,
        region
          ? ["#527b45", "#557e46", "#598149", "#5d844b"][rnd(0, 3)]
          : ["#789e56", "#7b9f58", "#7ca059", "#80a35b"][rnd(0, 3)],
      );
      if (rr() < 0.75) {
        let xx = x + rnd(2, 12),
          yy = y + rnd(3, 12);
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
    for (let y = 3; y < world.height; y += 9) {
      for (let j = 0; j < 2; j++) {
        const a = x + rnd(10, width - 18);
        fill(
          bc,
          a,
          y + rnd(0, 5),
          rnd(3, 12),
          1,
          ["#65b1b6", "#61a3ae", "#619ca8"][rnd(0, 2)],
        );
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
  for (const p of world.paths) stonePath(bc, p);
  for (const b of bridges) {
    fill(bc, x - 7, b[0] - 2, width + 14, b[1] - b[0] + 4, "#4b4c42");
    fill(bc, x - 5, b[0], width + 10, b[1] - b[0], "#b38a56");
    for (let xx = x - 5; xx < x + width + 5; xx += 7) {
      fill(
        bc,
        xx,
        b[0] + 2,
        6,
        b[1] - b[0] - 4,
        xx % 2 ? "#b89561" : "#c3a273",
      );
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
  for (let k = 0; k < 160; k++) {
    let xx = town ? rnd(194, 785) : rnd(24, world.width - 26),
      yy = town ? rnd(55, 660) : rnd(24, world.height - 26);
    if (
      (width > 0 && xx >= x - 10 && xx <= x + width + 10) ||
      world.paths.some(
        (p) =>
          xx > p.x - 4 &&
          xx < p.x + p.w + 4 &&
          yy > p.y - 4 &&
          yy < p.y + p.h + 4,
      ) ||
      world.buildings.some(
        (b) =>
          xx > b.x - 3 &&
          xx < b.x + b.w + 3 &&
          yy > b.y - 3 &&
          yy < b.y + b.h + 3,
      )
    )
      continue;
    fill(
      bc,
      xx,
      yy,
      2,
      2,
      ["#d6c17b", "#d8b28c", "#9dbb72", "#b8c18a"][rnd(0, 3)],
    );
    fill(bc, xx + 1, yy + 2, 1, 2, "#406c3f");
  }
  // Martial courtyard and original altar plinth are town landmarks.
  if (town) {
    fill(bc, 699, 305, 84, 58, "#8e8f6c");
    for (let y = 307; y < 361; y += 9)
      for (let x = 701; x < 781; x += 12)
        fill(bc, x, y, 11, 8, ["#c1bda1", "#b8b79b", "#c9c2a5"][rnd(0, 2)]);
    line(
      bc,
      [
        [705, 311],
        [778, 311],
        [778, 355],
        [705, 355],
        [705, 311],
      ],
      "#777c5d",
      1,
    );
    fill(bc, 493, 467, 54, 35, "#8a927b");
    fill(bc, 497, 471, 46, 27, "#b2b59a");
    line(
      bc,
      [
        [500, 475],
        [540, 475],
        [540, 493],
        [500, 493],
        [500, 475],
      ],
      "#83bca3",
      2,
    );
    for (let j = 0; j < 4; j++) fill(bc, 500 + j * 11, 485, 3, 3, "#dde4b1");
  }
}
function tree(c: CanvasRenderingContext2D, x: number, y: number, seed: number) {
  if (
    asset(
      c,
      `prop-${seed % 13 === 0 ? "cherry" : seed % 9 === 0 ? "bamboo" : seed % 5 === 0 ? "pine" : "tree"}`,
      x,
      y + 9,
    )
  )
    return;
  const a = seed % 4,
    pink = seed % 13 === 0;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  poly(
    c,
    [
      [-16, 8],
      [-9, 14],
      [15, 14],
      [23, 8],
      [13, 3],
      [-13, 3],
    ],
    "#3d5d3b",
  );
  fill(c, -2, -3, 5, 18, "#614b35");
  fill(c, 2, 1, 2, 13, "#9b7950");
  const dark = pink
      ? "#9f6e77"
      : ["#385a3e", "#38623d", "#426d3f", "#3c6a46"][a],
    mid = pink ? "#cc8792" : ["#517c46", "#538a48", "#5b914e", "#487f48"][a],
    light = pink ? "#efb9ae" : ["#88ac5f", "#8aaf5d", "#91ae61", "#71a25d"][a];
  poly(
    c,
    [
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
    ],
    dark,
  );
  poly(
    c,
    [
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
    ],
    mid,
  );
  poly(
    c,
    [
      [-11, -15],
      [-5, -22],
      [3, -21],
      [7, -17],
      [2, -14],
      [-3, -10],
      [-9, -10],
    ],
    light,
  );
  fill(c, 6, -8, 5, 4, light);
  fill(c, -13, -7, 5, 3, light);
  fill(c, -1, -4, 5, 2, mid);
  c.restore();
}
function house(c: CanvasRenderingContext2D, b: Building) {
  const { x, y, w, h } = b;
  const reuseHome: Record<string, string> = {
    home_c: "home_a",
    home_f: "home_a",
    home_d: "home_b",
    home_e: "home_b",
  };
  let name = b.kind === "home" ? reuseHome[b.id] || b.id : b.kind;
  if (
    artAssets[`building-${name}`]?.complete &&
    artAssets[`building-${name}`].naturalWidth
  ) {
    const im = artAssets[`building-${name}`];
    const dw = w + 4,
      dh = Math.round((im.naturalHeight * dw) / im.naturalWidth);
    c.drawImage(im, Math.round(x - 2), Math.round(y + h - dh + 2), dw, dh);
    return;
  }
  let rh = b.kind === "shrine" ? 30 : 34,
    wallY = y + rh - 3,
    wallH = h - rh + 3;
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
    fill(
      c,
      xx + 2,
      wallY + 9,
      9,
      10,
      b.kind === "forge" ? "#f7b664" : "#e8bd73",
    );
    fill(c, xx + 5, wallY + 8, 2, 12, "#795c3d");
    fill(c, xx + 1, wallY + 13, 11, 2, "#795c3d");
  }
  let roof =
    b.kind === "shrine"
      ? "#785747"
      : b.kind === "forge"
        ? "#4b555a"
        : "#394f60";
  let hi = b.kind === "shrine" ? "#a17454" : "#64818c";
  poly(
    c,
    [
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
    ],
    "#293e44",
  );
  poly(
    c,
    [
      [x - 4, y + rh - 2],
      [x + 10, y + rh - 12],
      [x + 18, y + 5],
      [x + w - 18, y + 5],
      [x + w - 10, y + rh - 12],
      [x + w + 4, y + rh - 2],
    ],
    roof,
  );
  for (let yy = y + 7; yy < y + rh - 3; yy += 6) {
    let left = x + Math.max(1, 18 - (yy - y) * 0.55),
      right = x + w - Math.max(1, 18 - (yy - y) * 0.55);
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
    const signs: Record<string, string> = {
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
function npc(c: CanvasRenderingContext2D, p: Poi) {
  const role =
    p.kind === "apothecary"
      ? "herbalist"
      : p.kind === "blacksmith"
        ? "guard"
        : "villager";
  drawNpcFrame(c, p.x, p.y, role, "down", false);
}
function drawMob(c: CanvasRenderingContext2D, m: Mob) {
  if (m.hp <= 0) return;
  const x = Math.round(m.x),
    y = Math.round(m.y);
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
  } else if (m.kind === "boar") {
    c.save();
    if (
      state.player.x > x &&
      dist(state.player.x, state.player.y, x, y) < 104
    ) {
      c.translate(x, 0);
      c.scale(-1, 1);
      asset(c, "mob-boar", 0, y + 2);
    } else {
      asset(c, "mob-boar", x, y + 2);
    }
    c.restore();
  }
  if (m.hp < m.max_hp) {
    fill(c, x - 13, y - 33, 26, 3, "#283b30");
    fill(c, x - 12, y - 32, (24 * m.hp) / m.max_hp, 1, "#d07a66");
  }
}
function drawChar(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  p: Player,
  moving: boolean,
) {
  const xx = Math.round(x),
    yy = Math.round(y);
  poly(
    c,
    [
      [xx - 10, yy - 1],
      [xx - 13, yy + 2],
      [xx - 8, yy + 5],
      [xx + 9, yy + 5],
      [xx + 13, yy + 2],
      [xx + 10, yy - 1],
    ],
    "#49644a",
  );
  let row: Record<string, number> = { down: 0, left: 1, right: 2, up: 3 },
    frame = moving ? [0, 1, 2, 1][Math.floor(now / 105) % 4] : 1;
  if (sprite.complete && sprite.naturalWidth)
    c.drawImage(
      sprite,
      frame * 32,
      (row[p.facing] || 0) * 40,
      32,
      40,
      xx - 16,
      yy - 38,
      32,
      40,
    );
  else
    npc(c, {
      id: "player",
      name: p.name,
      kind: "apothecary",
      x: xx,
      y: yy,
      description: "",
    });
  if (p.meditating) {
    c.save();
    c.globalAlpha = 0.55 + 0.15 * Math.sin(now / 200);
    drawFxFrame(c, "fx-linh-chan", 1, xx, yy - 5, 0, 42);
    c.restore();
  }
}
const npcShown = new Map<string, { x: number; y: number }>();
function drawNpcFrame(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  role: string,
  facing: string,
  moving: boolean,
) {
  const art = artAssets["npc-sprites"];
  if (!art?.complete || !art.naturalWidth) return;
  const cols: Record<string, number> = { down: 0, left: 1, right: 2, up: 3 };
  const row = role === "herbalist" ? 1 : role === "guard" ? 2 : 0;
  // Four real directional poses; tiny vertical motion indicates walking
  // without pretending there is a generated multiframe gait cycle.
  const bob = moving ? Math.floor(now / 130) % 2 : 0;
  c.drawImage(
    art,
    (cols[facing] ?? 0) * 32,
    row * 40,
    32,
    40,
    Math.round(x) - 16,
    Math.round(y) - 39 - bob,
    32,
    40,
  );
}
function drawLivingNpc(
  c: CanvasRenderingContext2D,
  n: Npc,
  pos: { x: number; y: number },
) {
  drawNpcFrame(c, pos.x, pos.y, n.role, n.facing, n.moving);
}
function npcPosition(n: Npc, dt: number) {
  let pos = npcShown.get(n.id);
  if (!pos || dist(pos.x, pos.y, n.x, n.y) > 100) {
    pos = { x: n.x, y: n.y };
    npcShown.set(n.id, pos);
  } else {
    const blend = 1 - Math.pow(0.00008, dt);
    pos.x += (n.x - pos.x) * blend;
    pos.y += (n.y - pos.y) * blend;
  }
  return pos;
}
function label(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  t: string,
  color = "#f1e8c8",
  size = 10,
) {
  c.font = `bold ${size}px sans-serif`;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.lineWidth = 2;
  c.strokeStyle = "#243a2f";
  c.strokeText(t, Math.round(x), Math.round(y));
  c.fillStyle = color;
  c.fillText(t, Math.round(x), Math.round(y));
}
function drawFxFrame(
  c: CanvasRenderingContext2D,
  id: string,
  frame: number,
  x: number,
  y: number,
  angle: number,
  size: number,
) {
  const art = artAssets[id];
  if (!art?.complete || !art.naturalWidth) return;
  const tile = art.naturalHeight;
  c.save();
  c.translate(Math.round(x), Math.round(y));
  c.rotate(angle);
  c.drawImage(
    art,
    clamp(Math.floor(frame), 0, 3) * tile,
    0,
    tile,
    tile,
    -size / 2,
    -size / 2,
    size,
    size,
  );
  c.restore();
}
// A Rust snapshot supplies the remaining lifetime. Advance the sword cel
// locally between snapshots so the blade does not hold until the next poll.
const swingSampleStart = new WeakMap<Fx, number>();
function effect(c: CanvasRenderingContext2D, e: Fx) {
  const dx = e.tx - e.x,
    dy = e.ty - e.y,
    range = Math.hypot(dx, dy),
    angle = Math.atan2(dy, dx);
  c.save();
  if (e.kind === "damage" || e.kind === "hurt") {
    c.globalAlpha = clamp(e.ttl / 0.25, 0, 1);
    label(
      c,
      e.tx,
      e.ty - 32 - (0.65 - e.ttl) * 25,
      Math.round(e.damage).toString(),
      e.kind === "hurt" ? "#f5a291" : "#fff0a6",
      12,
    );
  } else if (e.kind === "burst") {
    const progress = 1 - clamp(e.ttl / 0.5, 0, 1),
      frame = Math.min(3, Math.floor(progress * 4));
    drawFxFrame(
      c,
      "fx-linh-chan",
      frame,
      e.x,
      e.y - 10,
      0,
      Math.max(24, 2 * range),
    );
  } else if (e.kind === "guard") {
    // This real guard belongs to the player and follows their rendered position.
    c.globalAlpha = 0.72;
    drawFxFrame(
      c,
      "fx-linh-chan",
      1 + (Math.floor(now / 220) % 2),
      shownX,
      shownY - 12,
      0,
      61,
    );
  } else if (e.kind === "breakthrough") {
    const progress = 1 - clamp(e.ttl / 2, 0, 1),
      frame = Math.min(3, Math.floor(progress * 4));
    drawFxFrame(c, "fx-linh-chan", frame, e.x, e.y - 10, 0, 96);
  } else if (e.kind === "strike") {
    let sampleStart = swingSampleStart.get(e);
    if (sampleStart === undefined) {
      sampleStart = now;
      swingSampleStart.set(e, sampleStart);
    }
    const ttl = e.ttl - (now - sampleStart) / 1000;
    if (ttl > 0) {
      const phase = 1 - clamp(ttl / 0.22, 0, 1);
      const frame = phase < 0.2 ? 0 : phase < 0.42 ? 1 : phase < 0.73 ? 2 : 3;
      const size = range * 1.26;
      // Each cel shares a wrist pivot at (8,32) in a 64px cell. This offset
      // keeps that pivot at the attack origin while the atlas rotates.
      const offset = size * 0.375;
      c.globalAlpha = clamp(ttl / 0.048, 0, 1);
      drawFxFrame(
        c,
        "fx-sword-swing",
        frame,
        e.x + Math.cos(angle) * offset,
        e.y - 10 + Math.sin(angle) * offset,
        angle,
        size,
      );
    }
  } else if (
    [
      "wind",
      "slash",
      "blade_slash",
      "fan_wave",
      "seal_strike",
      "dodge",
      "gather",
    ].includes(e.kind)
  ) {
    // Reuse the generated directional strip rather than drawing fake energy
    // art. Coordinates, travel direction and lifetime are from Rust only.
    const total =
      e.kind === "wind"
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
    const progress = 1 - clamp(e.ttl / total, 0, 1),
      frame = Math.min(3, Math.floor(progress * 4));
    const travel =
      e.kind === "blade_slash" && range < 60
        ? Math.min(0.85, 0.25 + progress * 0.65)
        : progress;
    const size =
      e.kind === "blade_slash"
        ? Math.max(46, Math.min(96, range * 1.2))
        : e.kind === "fan_wave"
          ? 75
          : e.kind === "seal_strike"
            ? 46
            : e.kind === "gather" || e.kind === "dodge"
              ? 32
              : 80;
    if (e.kind === "dodge" || e.kind === "gather") c.globalAlpha = 0.68;
    drawFxFrame(
      c,
      "fx-phong-nhan",
      frame,
      e.x + dx * travel,
      e.y + dy * travel - 9,
      angle,
      size,
    );
  }
  c.restore();
}
function resize() {
  let r = cv.getBoundingClientRect();
  const town = world?.id === "thanh_khe_thon";
  pxScale = r.width >= 1100 ? (town ? 1.8 : 2.3) : r.width >= 700 ? (town ? 1.7 : 2) : 1.5;
  if (world) pxScale = Math.max(pxScale, r.width / world.width, r.height / world.height);
  viewW = Math.max(240, Math.floor(r.width / pxScale));
  viewH = Math.max(170, Math.floor(r.height / pxScale));
  cv.width = viewW;
  cv.height = viewH;
  ctx.imageSmoothingEnabled = false;
}
function centerWorldCamera() {
  // Wide town composition keeps the western shore in sight from the well;
  // narrow touch viewports and the exterior retain centered tracking.
  const panorama = world.id === "thanh_khe_thon" && viewW >= 510;
  const xFocus = panorama ? clamp(450, viewW * .565, viewW * .77) : viewW * .5;
  camX = clamp(shownX - xFocus, 0, Math.max(0, world.width - viewW));
  camY = clamp(shownY - viewH * (panorama ? .60 : .5), 0, Math.max(0, world.height - viewH));
}
function visiblePoint(x: number, y: number, pad = 100) {
  return (
    x >= camX - pad &&
    x <= camX + viewW + pad &&
    y >= camY - pad &&
    y <= camY + viewH + pad
  );
}
function visibleBounds(x: number, y: number, w: number, h: number, pad = 100) {
  return (
    x + w >= camX - pad &&
    x <= camX + viewW + pad &&
    y + h >= camY - pad &&
    y <= camY + viewH + pad
  );
}
let fpsStart = 0,
  fpsFrames = 0,
  lastFps = 0;
function reportFps(t: number) {
  if (!fpsStart) fpsStart = t;
  fpsFrames++;
  if (t - fpsStart < 1000) return;
  lastFps = Math.round((fpsFrames * 1000) / (t - fpsStart));
  fpsFrames = 0;
  fpsStart = t;
  cv.dataset.fps = String(lastFps);
  const fpsEl = $("fps");
  if (fpsEl) setText(fpsEl, `${lastFps} FPS`);
  const pos = $("pos");
  if (pos)
    setAttr(pos, "title", `${cv.dataset.worldClock || ""} · ${lastFps} FPS`);
}
function render(t: number) {
  now = t;
  reportFps(t);
  let dt = Math.min(0.06, (t - lastFrame) / 1000 || 0.016);
  lastFrame = t;
  if (ready && !zoneLoading && state) {
    let dx = state.player.x - shownX,
      dy = state.player.y - shownY;
    let prevX = shownX,
      prevY = shownY;
    if (Math.hypot(dx, dy) > 100) {
      shownX = state.player.x;
      shownY = state.player.y;
    } else {
      let blend = 1 - Math.pow(0.00008, dt);
      shownX += dx * blend;
      shownY += dy * blend;
    }
    const moving = Math.hypot(shownX - prevX, shownY - prevY) > 0.12;
    centerWorldCamera();
    ctx.fillStyle = "#496b44";
    ctx.fillRect(0, 0, viewW, viewH);
    ctx.save();
    const sx = Math.round(camX),
      sy = Math.round(camY);
    ctx.translate(-sx, -sy);
    const sw = Math.max(0, Math.min(viewW, bg.width - sx)),
      sh = Math.max(0, Math.min(viewH, bg.height - sy));
    if (sw && sh) ctx.drawImage(bg, sx, sy, sw, sh, sx, sy, sw, sh);
    const rx = world.river.x;
    if (world.id === "thanh_khe_thon" && townTexturesReady()) drawTownWaterMotion(ctx, t);
    else for (
      let yy = Math.floor(camY / 19) * 19;
      world.river.width > 24 &&
      rx + world.river.width >= camX &&
      rx <= camX + viewW &&
      yy < camY + viewH;
      yy += 19
    ) {
      if (world.river.bridges.some((b) => yy >= b[0] - 4 && yy <= b[1] + 4))
        continue;
      const xx =
        rx +
        12 +
        ((yy * 7 + Math.floor(t / 220)) % Math.floor(world.river.width - 22));
      fill(ctx, xx, yy + (Math.floor(t / 330) % 5), 9, 1, "#84c3c2");
    }
    // Render actors and world sprites in feet-Y order.
    let layers: { y: number; fn: () => void }[] = [];
    world.buildings.forEach((b) => {
      if (visibleBounds(b.x, b.y, b.w, b.h))
        layers.push({ y: b.y + b.h, fn: () => house(ctx, b) });
    });
    world.trees.forEach((p, i) => {
      if (visiblePoint(p[0], p[1] + 9))
        layers.push({ y: p[1] + 9, fn: () => tree(ctx, p[0], p[1], i) });
    });
    world.props.forEach((p) => {
      if (visiblePoint(p.x, p.y))
        layers.push({
          y: p.y,
          fn: () => asset(ctx, `prop-${p.kind}`, p.x, p.y),
        });
    });
    world.pois.forEach((p) => {
      if (!visiblePoint(p.x, p.y)) return;
      layers.push({
        y: p.y,
        fn: () => {
          switch (p.kind) {
            case "herb":
            case "ore": {
              ctx.save();
              // Keep the real harvest location visible but dim it while regenerating.
              if (state.resource_timers[p.id]) ctx.globalAlpha = 0.28;
              asset(ctx, `prop-${p.kind}`, p.x, p.y + 3);
              ctx.restore();
              break;
            }
            case "altar":
              asset(ctx, "prop-altar", p.x, p.y);
              break;
            case "gate": {
              const gate = artAssets["prop-gate"];
              const half = (gate.naturalWidth || 48) / 2;
              asset(
                ctx,
                "prop-gate",
                clamp(p.x, half, world.width - half),
                p.y,
              );
              break;
            }
            default:
              npc(ctx, p);
          }
        },
      });
    });
    state.mobs.forEach((m) => {
      if (m.hp > 0 && visiblePoint(m.x, m.y))
        layers.push({ y: m.y, fn: () => drawMob(ctx, m) });
    });
    const activeNpcs = state.npcs || [];
    const npcIds = new Set(activeNpcs.map((n) => n.id));
    for (const id of npcShown.keys()) if (!npcIds.has(id)) npcShown.delete(id);
    const visibleNpcs: { npc: Npc; pos: { x: number; y: number } }[] = [];
    for (const n of activeNpcs) {
      const pos = npcPosition(n, dt);
      if (visiblePoint(pos.x, pos.y)) {
        visibleNpcs.push({ npc: n, pos });
        layers.push({ y: pos.y, fn: () => drawLivingNpc(ctx, n, pos) });
      }
    }
    layers.push({
      y: shownY,
      fn: () => drawChar(ctx, shownX, shownY, state.player, moving),
    });
    layers.sort((a, b) => a.y - b.y).forEach((l) => l.fn());
    cv.dataset.visibleSprites = String(layers.length);
    // Keep the closest context name readable instead of drawing overlapping
    // labels above every actor. The player label has highest priority.
    const labelRects: { l: number; r: number; t: number; b: number }[] = [];
    function clearLabel(
      x: number,
      y: number,
      text: string,
      color: string,
      size: number,
    ) {
      ctx.font = `bold ${size}px sans-serif`;
      const half = ctx.measureText(text).width / 2 + 3;
      const box = {
        l: x - half,
        r: x + half,
        t: y - size * 0.65,
        b: y + size * 0.65,
      };
      if (
        labelRects.some(
          (o) => box.l < o.r && box.r > o.l && box.t < o.b && box.b > o.t,
        )
      )
        return;
      labelRects.push(box);
      label(ctx, x, y, text, color, size);
    }
    clearLabel(shownX, shownY - 43, state.player.name, "#f4e5a6", 10);
    if (uiSettings.worldLabels) {
      for (const p of world.pois) {
        const d = dist(shownX, shownY, p.x, p.y);
        if (
          visiblePoint(p.x, p.y, 40) &&
          d < 105 &&
          ((p.kind !== "herb" && p.kind !== "ore") || d < 48)
        )
          clearLabel(
            p.kind === "gate" ? clamp(p.x, 74, world.width - 74) : p.x,
            p.y -
              (p.kind === "gate"
                ? (artAssets["prop-gate"].naturalHeight || 48) + 6
                : 35),
            p.name,
            p.kind === "altar" ? "#b3ecd5" : "#f3e6c5",
            9,
          );
      }
    }
    for (const m of state.mobs) {
      if (
        m.hp > 0 &&
        visiblePoint(m.x, m.y, 40) &&
        dist(shownX, shownY, m.x, m.y) < 145
      )
        clearLabel(
          m.x,
          m.y - 37,
          m.name,
          m.kind === "boar" ? "#e7b89a" : "#e6d4aa",
          9,
        );
    }
    for (const { npc: n, pos } of visibleNpcs)
      if (uiSettings.worldLabels && dist(shownX, shownY, pos.x, pos.y) < 120) {
        clearLabel(
          pos.x,
          pos.y - 43,
          `${n.name} · ${roleName(n)}`,
          "#d6e9bb",
          9,
        );
      }
    state.effects.forEach((e) => {
      if (
        visibleBounds(
          Math.min(e.x, e.tx),
          Math.min(e.y, e.ty),
          Math.abs(e.tx - e.x),
          Math.abs(e.ty - e.y),
          180,
        )
      )
        effect(ctx, e);
    });
    ctx.restore();
    if (t - lastUI > 100) {
      lastUI = t;
      hud();
      drawMini();
    }
  }
  requestAnimationFrame(render);
}
function rebuildMiniBase() {
  miniBase.width = mini.width;
  miniBase.height = mini.height;
  mbc.imageSmoothingEnabled = false;
  mbc.drawImage(bg, 0, 0, mini.width, mini.height);
  for (const b of world.buildings)
    fill(
      mbc,
      (b.x / world.width) * mini.width,
      (b.y / world.height) * mini.height,
      (b.w / world.width) * mini.width,
      (b.h / world.height) * mini.height,
      "#374b48",
    );
  for (const p of world.pois)
    if (
      ["altar", "apothecary", "blacksmith", "trader", "gate"].includes(p.kind)
    )
      fill(
        mbc,
        (p.x / world.width) * mini.width - 1,
        (p.y / world.height) * mini.height - 1,
        3,
        3,
        p.kind === "gate" ? "#98e2c7" : "#d9c780",
      );
}
function drawMini() {
  if (!ready || zoneLoading) return;
  mc.imageSmoothingEnabled = false;
  mc.drawImage(miniBase, 0, 0);
  for (const n of state.npcs || [])
    fill(
      mc,
      (n.x / world.width) * mini.width - 1,
      (n.y / world.height) * mini.height - 1,
      2,
      2,
      "#d6e9bb",
    );
  fill(
    mc,
    (shownX / world.width) * mini.width - 2,
    (shownY / world.height) * mini.height - 2,
    4,
    4,
    "#faf0b3",
  );
  mc.strokeStyle = "#e2d2a9";
  mc.lineWidth = 0.8;
  mc.strokeRect(
    (camX / world.width) * mini.width,
    (camY / world.height) * mini.height,
    (viewW / world.width) * mini.width,
    (viewH / world.height) * mini.height,
  );
}
// UI imagery is generated pixel art; the canvas only places the image.
const uiIconImages: Record<string, HTMLImageElement> = {};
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
function drawIcon(c: CanvasRenderingContext2D, type: string) {
  const w = c.canvas.width,
    h = c.canvas.height;
  c.clearRect(0, 0, w, h);
  c.imageSmoothingEnabled = false;
  if (type === "linh-chan" || type === "phong-nhan") {
    const art = artAssets[`fx-${type}`];
    if (art?.complete && art.naturalWidth) {
      const tile = art.naturalHeight,
        sz = Math.min(w - 2, h - 2);
      c.drawImage(
        art,
        tile * 2,
        0,
        tile,
        tile,
        Math.round((w - sz) / 2),
        Math.round((h - sz) / 2),
        sz,
        sz,
      );
    }
    return;
  }
  const art = uiIconImages[type];
  if (!art?.complete || !art.naturalWidth) return;
  const k = Math.min((w - 2) / art.naturalWidth, (h - 2) / art.naturalHeight),
    iw = Math.round(art.naturalWidth * k),
    ih = Math.round(art.naturalHeight * k);
  c.drawImage(art, Math.round((w - iw) / 2), Math.round((h - ih) / 2), iw, ih);
}
function icons(root: ParentNode = document) {
  root.querySelectorAll<HTMLCanvasElement>("canvas[data-icon]").forEach((c) => {
    drawIcon(c.getContext("2d")!, c.dataset.icon || "");
  });
}
type WeaponInfo = {
  name: string;
  icon?: string;
  description: string;
  ordinary: string;
  technique: string;
};
const weaponCatalog: Record<string, WeaponInfo> = {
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
type BagCategory = "equipment" | "material" | "consumable" | "other";
const itemCatalog: Record<
  string,
  {
    name: string;
    icon: string;
    description: string;
    category: Exclude<BagCategory, "equipment">;
    usable?: boolean;
  }
> = {
  herb: {
    category: "material",
    name: "Thanh Linh Thảo",
    icon: "herb",
    description:
      "Linh dược tự nhiên, dùng để luyện Hồi Xuân Đan hoặc bán tại Trà Quán.",
  },
  ore: {
    category: "material",
    name: "Linh Thiết Khoáng",
    icon: "ore",
    description:
      "Quặng linh thiết dùng chế tạo hoặc nâng phẩm vũ khí tại Luyện Khí Phường.",
  },
  pill: {
    category: "consumable",
    name: "Hồi Xuân Đan",
    icon: "pill",
    description:
      "Hồi tối đa 40 sinh lực và 25 linh lực. Mỗi lần dùng tiêu hao một viên.",
    usable: true,
  },
};
const professionLabels: Record<string, string> = {
  herbalism: "Hái dược",
  mining: "Khai khoáng",
  alchemy: "Luyện đan",
  smithing: "Luyện khí",
  commerce: "Giao thương",
};
const weaponName = (id: string) =>
  weaponCatalog[id]?.name || id || "Chưa trang bị";
const ownedRank = (id: string) => state.player.weapons?.[id] || 0;
const learned = (id: string) =>
  ["strike", "dodge", "pill"].includes(id) ||
  (state.player.learned_skills || []).includes(id);
const skillInfo = () => {
  const w = weaponCatalog[state.player.equipped_weapon] || weaponCatalog.sword;
  return {
    strike: {
      name: w.ordinary,
      key: "Chuột trái",
      icon: w.icon,
      cd: "strike",
      duration: 0.34,
      description: "Đòn thường của vũ khí đang trang bị.",
    },
    q: {
      name: w.technique,
      key: "Q",
      icon: state.player.equipped_weapon === "sword" ? "slash" : w.icon,
      cd: "slash",
      duration: 1.4,
      description: "Kỹ năng chính mang đặc tính vũ khí đang trang bị.",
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
      description:
        "Tấn công quanh bản thân trong bán kính 88; tiêu hao 22 linh lực.",
    },
    x: {
      name: "Phong Nhận",
      key: "X",
      icon: "phong-nhan",
      cd: "wind",
      duration: 3.8,
      description:
        "Phóng lưỡi gió theo hướng ngắm, tầm 155; tiêu hao 18 linh lực.",
    },
    dodge: {
      name: "Thân pháp",
      key: "Space",
      icon: "dodge",
      cd: "dodge",
      duration: 0.8,
      description: "Né theo hướng di chuyển, tiêu hao thể lực.",
    },
    pill: {
      name: "Hồi Xuân",
      key: "1",
      icon: "pill",
      cd: "none",
      duration: 1,
      description: "Dùng một viên Hồi Xuân Đan.",
    },
  } as Record<
    string,
    {
      name: string;
      key: string;
      icon?: string;
      cd: string;
      duration: number;
      description: string;
    }
  >;
};
function setText(el: HTMLElement, value: string) {
  if (el.textContent !== value) el.textContent = value;
}
function setAttr(el: HTMLElement, key: string, value: string) {
  if (el.getAttribute(key) !== value) el.setAttribute(key, value);
}
function setWidth(el: HTMLElement, value: number) {
  const v = `${Math.round(clamp(value, 0, 100) * 10) / 10}%`;
  if (el.style.width !== v) el.style.width = v;
}
function nearestPoi(): Poi | undefined {
  if (!ready || zoneLoading || !world || !state) return undefined;
  let best: Poi | undefined,
    nearest = 34;
  for (const p of world.pois) {
    const d = dist(state.player.x, state.player.y, p.x, p.y);
    if (d <= nearest) {
      best = p;
      nearest = d;
    }
  }
  return best;
}
type NearbyTarget = { kind: "poi"; object: Poi } | { kind: "npc"; object: Npc };
function nearbyTarget(): NearbyTarget | undefined {
  const poi = nearestPoi();
  if (!ready || zoneLoading || !state) return undefined;
  let nearest = poi
    ? dist(state.player.x, state.player.y, poi.x, poi.y)
    : 34.001;
  let result: NearbyTarget | undefined = poi
    ? { kind: "poi", object: poi }
    : undefined;
  for (const npc of state.npcs || []) {
    const d = dist(state.player.x, state.player.y, npc.x, npc.y);
    if (d <= 34 && d < nearest) {
      result = { kind: "npc", object: npc };
      nearest = d;
    }
  }
  return result;
}
const npcRole: Record<string, string> = {
  villager: "Dân làng",
  guard: "Hộ vệ",
  herbalist: "Hái dược",
  wanderer: "Lữ khách",
};
const roleName = (n: Npc) => npcRole[n.role] || n.role;
const activities: Record<string, string> = {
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
const npcActivity = (n: Npc) => activities[n.activity] || n.activity;
function setMeter(id: string, v: number, max: number, t: string) {
  setWidth($(id), (v / max) * 100);
  setText($(id + "Text"), t);
}
let logId = -1,
  hotbarLegend = "";
const skillButtons = Array.from(
  document.querySelectorAll<HTMLButtonElement>(".skill"),
);
function updateHotbar() {
  const defs = skillInfo();
  const currentLegend = JSON.stringify([
    state.player.equipped_weapon,
    state.player.learned_skills,
  ]);
  if (currentLegend !== hotbarLegend) {
    hotbarLegend = currentLegend;
    for (const el of skillButtons) {
      const id = el.dataset.skill || "strike",
        def = defs[id],
        active = learned(id);
      el.classList.toggle("locked", !active);
      setAttr(
        el,
        "aria-label",
        active
          ? `${def.name} · ${def.key}`
          : `${def.name} · Chưa học, mở bảng kỹ năng`,
      );
      el.title = active ? def.description : "Chưa học. Mở bảng kỹ năng để học.";
      const canvas = el.querySelector<HTMLCanvasElement>("canvas[data-icon]")!;
      canvas.dataset.icon = def.icon || "";
      canvas.hidden = !def.icon;
      if (def.icon) drawIcon(canvas.getContext("2d")!, def.icon);
      if (id !== "pill")
        setText(el.querySelector<HTMLElement>("span")!, def.name);
      const lock = el.querySelector<HTMLElement>(".skill-lock");
      if (lock) lock.hidden = active;
    }
  }
  for (const el of skillButtons) {
    const def = defs[el.dataset.skill || "strike"];
    const rem = state.cooldowns[def.cd] || 0;
    const cd = el.querySelector<HTMLElement>(".cd")!;
    const h = `${Math.round(clamp((rem / def.duration) * 100, 0, 100) * 10) / 10}%`;
    if (cd.style.height !== h) cd.style.height = h;
    setText(cd, rem > 0.2 ? rem.toFixed(1) : "");
  }
}
function hud() {
  const p = state.player;
  setText($("playerName"), p.name);
  setText($("realm"), state.realm_name);
  setMeter("hp", p.hp, 100, `${Math.ceil(p.hp)}/100`);
  setMeter("qi", p.qi, 100, `${Math.floor(p.qi)}/100`);
  setMeter("stamina", p.stamina, 100, `${Math.floor(p.stamina)}/100`);
  setWidth($("cult"), (p.cultivation / state.breakthrough_need) * 100);
  setText(
    $("cultText"),
    `${Math.floor(p.cultivation)}/${state.breakthrough_need}`,
  );
  setText(
    $("cultState"),
    p.meditating
      ? "Đang vận công · hấp thu linh khí"
      : p.cultivation >= state.breakthrough_need
        ? "Đã đủ tu vi · Có thể đột phá"
        : "Chưa vận công",
  );
  setText($("pillCount"), String(p.inventory.pill || 0));
  setText($("pos"), `X ${Math.round(p.x)} · Y ${Math.round(p.y)}`);
  if (state.world_hour !== undefined && state.world_day !== undefined) {
    const min = Math.floor(state.world_hour * 60) % 1440;
    const clock = `Ngày ${state.world_day} · ${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
    setAttr($("zoneMini"), "title", `${world.name} · ${clock}`);
    cv.dataset.worldClock = clock;
    const clockEl = $("worldClock");
    if (clockEl) setText(clockEl, clock);
  }
  const nearby = nearbyTarget(),
    target = nearby?.object;
  $("context").hidden = !target;
  const interactText =
    nearby?.kind === "npc"
      ? "Trò chuyện"
      : nearby?.kind === "poi" &&
          nearby.object.kind === "gate" &&
          nearby.object.target_world
        ? "Qua cổng"
        : "Tương tác";
  setText($("mobileInteract"), interactText);
  setAttr(
    $("mobileInteract"),
    "aria-label",
    target ? `${interactText}: ${target.name}` : interactText,
  );
  if (nearby?.kind === "npc") {
    setText(
      $("contextName"),
      `${nearby.object.name} · ${roleName(nearby.object)}`,
    );
    setText($("contextDesc"), npcActivity(nearby.object));
  } else if (nearby?.kind === "poi") {
    const poi = nearby.object,
      remaining = state.resource_timers[poi.id];
    setText($("contextName"), poi.name);
    setText(
      $("contextDesc"),
      remaining > 0
        ? `Tài nguyên đang hồi phục · ${Math.ceil(remaining)}s`
        : poi.description,
    );
  }
  $("death").hidden = p.alive;
  const last = state.logs.at(-1)?.id || 0;
  if (last !== logId) {
    logId = last;
    const logs = $("logs");
    logs.replaceChildren();
    for (const l of state.logs.slice(-12)) {
      const li = document.createElement("li");
      li.className = l.kind === "item" ? "log-item" : l.kind;
      li.textContent = l.text;
      logs.append(li);
    }
    logs.scrollTop = logs.scrollHeight;
  }
  updateHotbar();
  if (panel === "cult") {
    setWidth($("pCult"), (p.cultivation / state.breakthrough_need) * 100);
    setText(
      $("pCultText"),
      `${p.cultivation.toFixed(1)} / ${state.breakthrough_need}`,
    );
    setText(
      $("medBtn"),
      p.meditating ? "Ngừng vận công (T)" : "Bắt đầu vận công (T)",
    );
    $<HTMLButtonElement>("breakBtn").disabled =
      p.cultivation + 0.001 < state.breakthrough_need || p.realm >= 2;
  }
  if (panel === "skill") refreshSkills();
  if (panel === "inventory") refreshInventory();
  if (panel === "craft") refreshCraft();
  if (panel === "guide") refreshGuideTasks();
}
function showToast(text: string) {
  const t = $("toast");
  t.textContent = text;
  t.style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => (t.style.opacity = "0"), 2300);
}
function updateWorldLabels() {
  const crumb = $("zoneCrumb");
  if (crumb) setText(crumb, world.name);
  setText($("zoneBadge"), world.name);
  $("zoneMini").textContent = world.name;
  $("zoneMini").title = world.name;
  mini.setAttribute("aria-label", `Mở đại bản đồ · ${world.name}`);
  document.title = `1W Alpha 0.5.0 · ${world.name}`;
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
function markDisconnected(silent: boolean) {
  connected = false;
  const status = $("serverStatus");
  if (status) {
    setText(status, "Mất kết nối thử lại");
    status.classList.remove("ok");
  }
  if (!silent) showToast("Không kết nối được máy chủ.");
}
async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(path, { cache: "no-store" });
  if (!r.ok) throw new Error(`HTTP ${r.status}: ${path}`);
  return (await r.json()) as T;
}
function beginZoneLoad() {
  zoneLoading = true;
  zoneEpoch++;
  $("zoneLoading").hidden = false;
  $("context").hidden = true;
  closePanel();
  keys.clear();
  inputQueued = false;
  prevVec = "";
  resetJoystick(undefined, false);
  mouse = { x: 0, y: 0 };
  touchAim.dx = 0;
  touchAim.dy = 1;
}
// The API has independent world/state endpoints. Pair by ID before drawing any
// destination actors/coordinates. A concurrent native client changing zones
// during the read is handled by rereading state, not by guessing the map.
async function matchingWorld(s: State): Promise<{ w: World; s: State }> {
  for (let attempt = 0; attempt < 4; attempt++) {
    if (!s.world_id) throw new Error("State lacks world_id");
    const w = await getJson<World>("/api/world");
    if (w.id === s.world_id) return { w, s };
    s = await getJson<State>("/api/state");
  }
  throw new Error("Could not match current world and state");
}
let zoneRetryTimer = 0;
function scheduleZoneRecovery() {
  if (!zoneLoading || zoneRetryTimer) return;
  zoneRetryTimer = window.setTimeout(async () => {
    zoneRetryTimer = 0;
    if (!zoneLoading) return;
    try {
      await setState(await getJson<State>("/api/state"));
    } catch (err) {
      console.error(err);
      scheduleZoneRecovery();
    }
  }, 1000);
}
async function setState(s: State) {
  if (s.time < latestTime && connected && !zoneLoading) return;
  if (!world || world.id !== s.world_id || zoneLoading) {
    const previous = world?.id;
    if (!zoneLoading) beginZoneLoad();
    // While this awaits, rendering and new commands are paused; there is
    // never an intermediate frame using new world coordinates on the old map.
    const match = await matchingWorld(s);
    world = match.w;
    s = match.s;
    state = s;
    latestTime = s.time;
    shownX = s.player.x;
    shownY = s.player.y;
    resize();
    centerWorldCamera();
    npcShown.clear();
    drawGround();
    rebuildMiniBase();
    updateWorldLabels();
    zoneLoading = false;
    $("zoneLoading").hidden = true;
    if (ready) {
      hud();
      drawMini();
      if (previous !== world.id) showToast(`Đã đến ${world.name}`);
    }
  } else {
    latestTime = s.time;
    state = s;
  }
  markConnected();
}
// Serializing commands also keeps an old-zone movement or skill from racing
// an interact packet. Commands queued for a previous zone are discarded.
let commandTail: Promise<void> = Promise.resolve();
function send(cmd: Cmd, silent = false): Promise<boolean> {
  if (!ready || zoneLoading) return Promise.resolve(false);
  const epoch = zoneEpoch;
  const next = commandTail.then(async () => {
    if (epoch !== zoneEpoch || zoneLoading) return false;
    // A map view only allows zero movement commands (also used to poll state).
    if (
      worldMapDialog.open &&
      (cmd.type !== "input" || cmd.dx !== 0 || cmd.dy !== 0)
    )
      return false;
    try {
      const r = await fetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cmd),
      });
      const j = await r.json();
      if (j.state) await setState(j.state);
      if (!j.ok && !silent) showToast(j.error || "Hành động chưa hợp lệ.");
      return !!j.ok;
    } catch (e) {
      markDisconnected(silent);
      if (zoneLoading) scheduleZoneRecovery();
      return false;
    }
  });
  commandTail = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}
// Keep the joystick touch-only; a narrow desktop browser still uses keyboard.
const touchMedia = window.matchMedia("(hover: none) and (pointer: coarse)");
const localTouchPreview =
  ["127.0.0.1", "localhost"].includes(location.hostname) &&
  new URLSearchParams(location.search).get("preview") === "touch";
function detectTouchControls() {
  const touch =
    localTouchPreview ||
    touchMedia.matches ||
    /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  document.documentElement.dataset.control = touch ? "touch" : "keyboard";
  cv.setAttribute(
    "aria-label",
    `Game ${world?.name || "Nhân Giới"}, dùng ${touch ? "joystick" : "WASD"} để di chuyển`,
  );
}
detectTouchControls();
touchMedia.addEventListener("change", detectTouchControls);
const joystick = { dx: 0, dy: 0, pointer: null as number | null };
const touchAim = { dx: 0, dy: 1 };
function setTouchAim(dx: number, dy: number) {
  const length = Math.hypot(dx, dy);
  if (length > 0.001) {
    touchAim.dx = dx / length;
    touchAim.dy = dy / length;
  }
}
const inputVector = () =>
  worldMapDialog.open
    ? { dx: 0, dy: 0 }
    : {
        dx: (keys.has("d") ? 1 : 0) - (keys.has("a") ? 1 : 0) + joystick.dx,
        dy: (keys.has("s") ? 1 : 0) - (keys.has("w") ? 1 : 0) + joystick.dy,
      };
async function sendInput() {
  if (!ready || zoneLoading) return;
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
  if (!ready || zoneLoading) return;
  const v = inputVector();
  const k = `${v.dx},${v.dy}`;
  if (k !== "0,0" || k !== prevVec || !inputBusy) {
    if (!inputBusy) void sendInput();
  }
  prevVec = k;
}, 85);
function aimTarget() {
  if (document.documentElement.dataset.control === "touch")
    return { x: shownX + touchAim.dx * 90, y: shownY + touchAim.dy * 90 };
  if (!mouse.x && !mouse.y) return { x: shownX + 40, y: shownY };
  return { x: camX + mouse.x, y: camY + mouse.y };
}
function useSkill(s: string) {
  if (!ready || zoneLoading) return;
  if (!learned(s)) {
    if (panel !== "skill") openPanel("skill");
    const learnBtn = $<HTMLButtonElement>(`learn-${s}`);
    if (learnBtn && !learnBtn.hidden) learnBtn.focus();
    return;
  }
  const a = aimTarget();
  if (s === "strike") void send({ type: "strike", ...a });
  else if (["q", "e", "r", "x"].includes(s))
    void send({ type: "skill", slot: s, ...a });
  else if (s === "dodge") void send({ type: "dodge", ...inputVector() });
  else if (s === "pill") void send({ type: "use_item", item: "pill" });
}
async function interact() {
  if (!ready || zoneLoading) return;
  const nearby = nearbyTarget();
  if (!nearby) {
    showToast("Đến gần NPC hoặc tài nguyên để tương tác.");
    return;
  }
  if (nearby.kind === "npc") {
    const npcId = nearby.object.id;
    if (await send({ type: "talk_npc", npc_id: npcId })) {
      showToast(state.last_message);
      if ((state.npc_quests ?? []).some(quest => quest.npc_id === npcId && quest.status !== "completed")) {
        guideNpc = npcId;
        if (panel !== "guide") openPanel("guide");
        showGuideTasks(true);
      }
    }
    return;
  }
  const p = nearby.object;
  if (
    ["apothecary", "blacksmith", "trader"].includes(p.kind) &&
    panel !== "craft"
  )
    openPanel("craft");
  await send({ type: "interact" });
}
const worldMapDialog = $<HTMLDialogElement>("worldMapDialog");
const worldMapFrame = $<HTMLIFrameElement>("worldMapFrame");
let worldMapReturnFocus: HTMLElement | null = null;

function setMapExpanded(open: boolean) {
  $("mapBtn").setAttribute("aria-expanded", String(open));
  mini.setAttribute("aria-expanded", String(open));
}
function openMap(trigger?: HTMLElement) {
  if (worldMapDialog.open) {
    worldMapDialog.close();
    return;
  }
  if (!ready || zoneLoading) return;
  worldMapReturnFocus = trigger ?? (document.activeElement as HTMLElement);
  keys.clear();
  resetJoystick(undefined, false);
  inputQueued = false;
  worldMapDialog.showModal();
  // Queue a stop after any movement already sent to the real game engine.
  void send({ type: "input", dx: 0, dy: 0 }, true);
  setMapExpanded(true);
  $("worldMapClose").focus();
  // Reuse the same frame so zoom and selection survive closing/reopening.
  if (!worldMapFrame.hasAttribute("src"))
    worldMapFrame.src = "./world-map.html";
}
function mapCloseKey(e: KeyboardEvent) {
  const k = e.key.toLowerCase();
  const target = e.target as Element | null;
  const editing =
    typeof target?.closest === "function" &&
    target.closest("input,textarea,select,[contenteditable]");
  if (
    k !== "escape" &&
    (k !== "m" || editing || e.repeat || e.ctrlKey || e.altKey || e.metaKey)
  )
    return;
  e.preventDefault();
  if (worldMapDialog.open) worldMapDialog.close();
}
$("worldMapClose").onclick = () => worldMapDialog.close();
worldMapDialog.addEventListener("close", () => {
  if (worldMapDialog.open) return;
  setMapExpanded(false);
  const target = worldMapReturnFocus;
  worldMapReturnFocus = null;
  (target?.isConnected && target !== document.body ? target : cv).focus();
});
// Events inside an iframe do not bubble to its parent; this is our own
// same-origin atlas, so listen in the frame without changing its runtime data.
worldMapFrame.addEventListener("load", () => {
  const atlas = worldMapFrame.contentDocument;
  if (!atlas?.getElementById("map")) return;
  atlas.addEventListener("keydown", mapCloseKey, true);
  const nav = atlas.querySelector("header");
  if (nav) nav.style.display = "none";
  // Remove the standalone title's height reservation, keeping responsive layout.
  const atlasLayout = atlas.querySelector<HTMLElement>(".layout");
  if (atlasLayout) {
    const sizing = atlas.createElement("style");
    sizing.textContent =
      "@media (min-width:781px){.layout{height:100dvh;min-height:0}}";
    atlas.head.append(sizing);
  }
});
type BagEntry = {
  key: string;
  id: string;
  kind: "weapon" | "item";
  category: BagCategory;
  name: string;
  description: string;
  icon?: string;
  quantity: number;
  rank?: number;
};
const bagFilters = [
  ["all", "Tất cả"],
  ["equipment", "Trang bị"],
  ["material", "Nguyên liệu"],
  ["consumable", "Tiêu hao"],
] as const;
type BagFilter = (typeof bagFilters)[number][0];
let inventorySelected = "",
  inventorySignature = "",
  inventoryBusy = false,
  inventoryFilter: BagFilter = "all",
  inventoryQuery = "";
function bagSearchKey(value: string) {
  return value
    .toLocaleLowerCase("vi")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .trim();
}
function visibleInventoryEntries(entries: BagEntry[]) {
  const terms = bagSearchKey(inventoryQuery).split(/\s+/u).filter(Boolean);
  return entries.filter((entry) => {
    if (inventoryFilter !== "all" && entry.category !== inventoryFilter)
      return false;
    if (!terms.length) return true;
    const key = bagSearchKey(entry.name);
    return terms.every((term) => key.includes(term));
  });
}
let panelReturnFocus: HTMLElement | null = null;
function inventoryEntries(): BagEntry[] {
  const p = state.player;
  const weapons = Object.entries(p.weapons || {})
    .filter(([, rank]) => rank > 0)
    .map(([id, rank]) => ({
      key: `weapon:${id}`,
      id,
      kind: "weapon" as const,
      category: "equipment" as const,
      name: weaponName(id),
      description: weaponCatalog[id]?.description || "Vũ khí sở hữu.",
      icon: weaponCatalog[id]?.icon,
      quantity: 1,
      rank,
    }));
  const items = Object.entries(p.inventory)
    .filter(([, quantity]) => quantity > 0)
    .map(([id, quantity]) => ({
      key: `item:${id}`,
      id,
      kind: "item" as const,
      category: itemCatalog[id]?.category ?? "other",
      name: itemCatalog[id]?.name || id,
      description: itemCatalog[id]?.description || "Vật phẩm chưa có mô tả.",
      icon: itemCatalog[id]?.icon,
      quantity,
    }));
  return [...weapons, ...items];
}
function makeIcon(icon?: string): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = 56;
  c.height = 56;
  c.dataset.icon = icon || "";
  c.hidden = !icon;
  c.setAttribute("aria-hidden", "true");
  return c;
}
function inventoryButton(entry: BagEntry): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "item bag-slot";
  btn.dataset.invKey = entry.key;
  btn.title = entry.name;
  const badge = document.createElement("em");
  badge.textContent =
    entry.kind === "weapon" ? `P${entry.rank}` : `×${entry.quantity}`;
  const title = document.createElement("small");
  title.textContent = entry.name;
  btn.append(badge, makeIcon(entry.icon), title);
  if (entry.kind === "weapon" && state.player.equipped_weapon === entry.id) {
    const equipped = document.createElement("small");
    equipped.className = "equipped-tag";
    equipped.textContent = "Đang dùng";
    btn.append(equipped);
  }
  btn.setAttribute(
    "aria-label",
    `${entry.name}, ${entry.kind === "weapon" ? `phẩm ${entry.rank}` : `${entry.quantity} vật phẩm`}`,
  );
  btn.addEventListener("click", (ev) => {
    if (inventorySelected !== entry.key) setText($("bagStatus"), "");
    inventorySelected = entry.key;
    refreshInventoryDetails();
    if (ev.detail > 0 && matchMedia("(max-width: 600px)").matches)
      $("bagDetail").scrollIntoView({ block: "nearest" });
  });
  return btn;
}
function refreshInventoryDetails() {
  if (panel !== "inventory") return;
  const entries = inventoryEntries(),
    entry = visibleInventoryEntries(entries).find(
      (e) => e.key === inventorySelected,
    );
  for (const b of $("inventoryGrid").querySelectorAll<HTMLButtonElement>(
    "button[data-inv-key]",
  ))
    b.setAttribute(
      "aria-pressed",
      String(b.dataset.invKey === inventorySelected),
    );
  $("equippedSlot").setAttribute(
    "aria-pressed",
    String(inventorySelected === `weapon:${state.player.equipped_weapon}`),
  );
  const action = $<HTMLButtonElement>("bagAction");
  action.hidden = true;
  action.disabled = true;
  const icon = $<HTMLCanvasElement>("bagDetailIcon");
  if (!entry) {
    setText($("bagDetailName"), "Chưa chọn vật phẩm");
    setText($("bagDetailQuantity"), "");
    setText(
      $("bagDetailDescription"),
      entries.length
        ? "Thử đổi nhóm hoặc từ khóa tìm kiếm."
        : "Chưa có vật phẩm trong túi.",
    );
    icon.hidden = true;
    return;
  }
  icon.hidden = !entry.icon;
  icon.dataset.icon = entry.icon || "";
  if (entry.icon) drawIcon(icon.getContext("2d")!, entry.icon);
  setText($("bagDetailName"), entry.name);
  setText(
    $("bagDetailQuantity"),
    entry.kind === "weapon"
      ? `Phẩm ${entry.rank} / 3 · Thuần thục ${state.player.weapon_xp?.[entry.id] || 0}`
      : `Số lượng trong túi: ${entry.quantity}`,
  );
  setText($("bagDetailDescription"), entry.description);
  if (entry.kind === "weapon") {
    action.hidden = false;
    const equipped = state.player.equipped_weapon === entry.id;
    action.disabled = inventoryBusy || equipped;
    setText(action, equipped ? "Đã trang bị" : "Trang bị");
  } else if (itemCatalog[entry.id]?.usable) {
    action.hidden = false;
    action.disabled = inventoryBusy || entry.quantity < 1;
    setText(action, `Dùng 1 viên · còn ${entry.quantity}`);
  }
}
function refreshInventory(force = false) {
  if (panel !== "inventory") return;
  const p = state.player,
    owned = inventoryEntries(),
    entries = visibleInventoryEntries(owned);
  const signature = JSON.stringify([
    p.equipped_weapon,
    p.inventory,
    p.weapons,
    p.weapon_xp,
    p.spirit_stones,
    inventoryFilter,
    inventoryQuery,
  ]);
  if (!force && signature === inventorySignature) return;
  inventorySignature = signature;
  const grid = $("inventoryGrid"),
    currentFocus = document.activeElement as HTMLButtonElement | null;
  const previousKey = grid.contains(currentFocus)
    ? currentFocus?.dataset.invKey
    : null;
  if (!entries.some((e) => e.key === inventorySelected))
    inventorySelected =
      entries.find((e) => e.id === p.equipped_weapon && e.kind === "weapon")
        ?.key ||
      entries[0]?.key ||
      "";
  setText($("pStones"), String(p.spirit_stones));
  setText($("equippedName"), weaponName(p.equipped_weapon));
  setText(
    $("equippedRank"),
    p.equipped_weapon
      ? `Phẩm ${ownedRank(p.equipped_weapon)}`
      : "Ô vũ khí trống",
  );
  const eqIcon = $<HTMLCanvasElement>("equippedIcon");
  eqIcon.dataset.icon = weaponCatalog[p.equipped_weapon]?.icon || "";
  eqIcon.hidden = !eqIcon.dataset.icon;
  if (!eqIcon.hidden) drawIcon(eqIcon.getContext("2d")!, eqIcon.dataset.icon!);
  $<HTMLButtonElement>("equippedSlot").disabled = !ownedRank(p.equipped_weapon);
  for (const b of $("bagFilters").querySelectorAll<HTMLButtonElement>(
    "[data-bag-filter]",
  )) {
    b.setAttribute(
      "aria-pressed",
      String(b.dataset.bagFilter === inventoryFilter),
    );
  }
  $<HTMLButtonElement>("bagClearSearch").hidden = !inventoryQuery;
  grid.replaceChildren();
  for (const entry of entries) grid.append(inventoryButton(entry));
  if (!entries.length) {
    const empty = document.createElement("p");
    empty.className = "bag-empty";
    empty.textContent = owned.length
      ? "Không tìm thấy vật phẩm phù hợp."
      : "Túi đồ đang trống.";
    grid.append(empty);
  }
  setText(
    $("bagSlotCount"),
    inventoryFilter === "all" && !inventoryQuery.trim()
      ? `${owned.length} loại vật phẩm`
      : `Hiện ${entries.length} / ${owned.length} loại vật phẩm`,
  );
  icons(grid);
  refreshInventoryDetails();
  if (previousKey) {
    const buttons = Array.from(
      grid.querySelectorAll<HTMLButtonElement>("button[data-inv-key]"),
    );
    (
      buttons.find((b) => b.dataset.invKey === previousKey) ||
      buttons[0] ||
      $("bagSearch")
    ).focus();
  }
}
function initInventory() {
  const body = $("panelBody");
  body.innerHTML = `<div class="inventory-content">
    <div class="bag-browse">
      <div id="bagFilters" class="bag-filters" role="group" aria-label="Nhóm vật phẩm">
        ${bagFilters.map(([id, label]) => `<button type="button" data-bag-filter="${id}" aria-pressed="${id === "all"}">${label}</button>`).join("")}
      </div>
      <div class="bag-search-row">
        <small id="bagSlotCount" role="status"></small>
        <label class="sr-only" for="bagSearch">Tìm vật phẩm trong túi</label>
        <input id="bagSearch" type="search" placeholder="Tìm vật phẩm…" autocomplete="off" maxlength="80" enterkeyhint="search">
        <button type="button" id="bagClearSearch" aria-label="Xóa từ khóa" hidden>×</button>
      </div>
    </div>
    <div class="inventory-layout">
      <section class="bag-items" aria-labelledby="bagItemsHeading">
        <h3 id="bagItemsHeading" class="sr-only">Túi đồ</h3>
        <div id="inventoryGrid" class="inventory-grid" role="group" aria-label="Vật phẩm sở hữu"></div>
    <section class="bag-equipped" aria-labelledby="bagEquippedHeading">
      <h3 id="bagEquippedHeading">Đang dùng</h3>
      <button type="button" id="equippedSlot" class="equipped-slot" aria-pressed="false"><canvas id="equippedIcon" width="38" height="38" data-icon="" aria-hidden="true"></canvas><span><b id="equippedName"></b><small id="equippedRank"></small></span></button>
    </section>
      </section>
      <section id="bagDetail" class="bag-detail" aria-labelledby="bagDetailName">
        <canvas id="bagDetailIcon" width="96" height="96" aria-hidden="true"></canvas>
        <h3 id="bagDetailName"></h3><small id="bagDetailQuantity"></small>
        <p id="bagDetailDescription"></p><button type="button" id="bagAction" hidden></button>
        <p id="bagStatus" role="status" aria-live="polite"></p>
      </section>
    </div>
    <div class="bag-wallet"><img src="assets/ui/icon-stone.png" alt=""><span>Linh thạch</span><strong id="pStones"></strong></div>
  </div>`;
  inventorySignature = "";
  inventoryFilter = "all";
  inventoryQuery = "";
  const search = $<HTMLInputElement>("bagSearch");
  const setSearch = (query: string) => {
    inventoryQuery = query;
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
  for (const [id] of bagFilters) {
    $("bagFilters")
      .querySelector<HTMLButtonElement>(`[data-bag-filter="${id}"]`)!
      .addEventListener("click", () => {
        inventoryFilter = id;
        setText($("bagStatus"), "");
        refreshInventory();
      });
  }
  $("equippedSlot").addEventListener("click", () => {
    inventoryFilter = "equipment";
    search.value = "";
    inventorySelected = `weapon:${state.player.equipped_weapon}`;
    setSearch("");
  });
  $("bagAction").addEventListener("click", async () => {
    if (inventoryBusy || panel !== "inventory") return;
    const action = $<HTMLButtonElement>("bagAction");
    const restoreFocus = document.activeElement === action;
    const entry = visibleInventoryEntries(inventoryEntries()).find(
      (x) => x.key === inventorySelected,
    );
    if (!entry) return;
    let cmd: Cmd;
    if (entry.kind === "weapon" && entry.id !== state.player.equipped_weapon)
      cmd = { type: "equip_weapon", weapon: entry.id };
    else if (
      entry.kind === "item" &&
      itemCatalog[entry.id]?.usable &&
      entry.quantity > 0
    )
      cmd = { type: "use_item", item: entry.id };
    else return;
    inventoryBusy = true;
    refreshInventoryDetails();
    setText($("bagStatus"), "Đang xử lý...");
    const ok = await send(cmd);
    inventoryBusy = false;
    if (panel === "inventory") {
      refreshInventory(true);
      setText(
        $("bagStatus"),
        ok
          ? state.last_message || "Đã thực hiện."
          : "Không thực hiện được. Xem thông báo game.",
      );
      // A consumed last item removes its action. Keep keyboard focus in the bag.
      if (
        restoreFocus &&
        (action.hidden || action.disabled) &&
        (document.activeElement === document.body ||
          document.activeElement === action)
      ) {
        (
          $("inventoryGrid").querySelector<HTMLElement>(
            '[aria-pressed="true"]',
          ) || $("bagSearch")
        ).focus();
      }
    }
  });
  $("inventoryGrid").addEventListener("keydown", (e) => {
    const btns = Array.from(
      $("inventoryGrid").querySelectorAll<HTMLButtonElement>(
        "button[data-inv-key]",
      ),
    );
    const idx = btns.indexOf(e.target as HTMLButtonElement);
    if (idx < 0 || !btns.length) return;
    const col = Math.max(
      1,
      getComputedStyle($("inventoryGrid")).gridTemplateColumns.split(" ")
        .length,
    );
    const offset: Record<string, number> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -col,
      ArrowDown: col,
    };
    let target =
      e.key === "Home"
        ? 0
        : e.key === "End"
          ? btns.length - 1
          : e.key in offset
            ? clamp(idx + offset[e.key], 0, btns.length - 1)
            : -1;
    if (target < 0) return;
    e.preventDefault();
    btns[target].focus();
    btns[target].click();
  });
  refreshInventory(true);
}
let learningSkill = "";
function refreshSkills() {
  if (panel !== "skill") return;
  const p = state.player,
    defs = skillInfo();
  setText($("pWeapon"), weaponName(p.equipped_weapon));
  setText($("pWeaponXp"), String(p.weapon_xp?.[p.equipped_weapon] || 0));
  setText($("pSkillStones"), String(p.spirit_stones));
  for (const id of ["strike", "q", "e", "r", "x"]) {
    const active = learned(id);
    setText($(`skill-name-${id}`), `${defs[id].name} · ${defs[id].key}`);
    setText($(`skill-desc-${id}`), defs[id].description);
    setText(
      $(`skill-xp-${id}`),
      active ? `Thuần thục: ${p.skill_mastery?.[id] || 0}` : "Chưa học",
    );
    const button = $<HTMLButtonElement>(`learn-${id}`);
    if (button) {
      button.hidden = active;
      button.disabled = !!learningSkill || p.spirit_stones < 2;
    }
  }
}
function initSkills() {
  $("panelBody").innerHTML =
    `<div class="section"><div class="row"><span>Vũ khí</span><b id="pWeapon"></b></div><div class="row"><span>Thuần thục vũ khí</span><b id="pWeaponXp"></b></div><div class="row"><span>Linh thạch</span><b id="pSkillStones"></b></div><p>Kỹ năng học tự do, không khóa theo nghề hay vũ khí. Sức mạnh đòn thường và Q phụ thuộc vũ khí đang dùng.</p></div>
  <div id="skillList">${["strike", "q", "e", "r", "x"].map((id) => `<div class="section skill-entry"><h3 id="skill-name-${id}"></h3><p id="skill-desc-${id}"></p><p id="skill-xp-${id}"></p>${["r", "x"].includes(id) ? `<button type="button" id="learn-${id}" data-learn="${id}">Học · 2 linh thạch</button>` : ""}</div>`).join("")}</div><div class="section"><h3>Thân pháp</h3><p>Space · Né tránh bằng thể lực.</p><p id="learnStatus" role="status" aria-live="polite"></p></div>`;
  for (const btn of $("skillList").querySelectorAll<HTMLButtonElement>(
    "button[data-learn]",
  ))
    btn.onclick = async () => {
      const skill = btn.dataset.learn!;
      if (learningSkill || learned(skill)) return;
      learningSkill = skill;
      refreshSkills();
      setText($("learnStatus"), "Đang học...");
      const ok = await send({ type: "learn_skill", skill });
      learningSkill = "";
      if (panel === "skill") {
        refreshSkills();
        setText(
          $("learnStatus"),
          ok
            ? state.last_message || "Đã học kỹ năng."
            : "Không thể học. Xem thông báo game.",
        );
        if (ok) showToast(state.last_message || "Đã học kỹ năng.");
      }
    };
  refreshSkills();
}
let craftPending = false;
function refreshCraft() {
  if (panel !== "craft") return;
  const p = state.player;
  for (const id of ["herb", "ore"])
    setText($("craft-" + id), String(p.inventory[id] || 0));
  for (const id of Object.keys(weaponCatalog)) {
    const rank = ownedRank(id),
      btn = $<HTMLButtonElement>("craft-" + id);
    setText(
      btn,
      rank >= 3
        ? `${weaponName(id)} · đã đạt phẩm 3`
        : rank === 0
          ? `Chế tạo ${weaponName(id)} · 2 quặng`
          : `Nâng phẩm ${weaponName(id)} ${rank} → ${rank + 1} · 2 quặng`,
    );
    btn.disabled = craftPending || rank >= 3 || (p.inventory.ore || 0) < 2;
  }
  $<HTMLButtonElement>("craftPill").disabled =
    craftPending || (p.inventory.herb || 0) < 2;
  $<HTMLButtonElement>("sellHerb").disabled =
    craftPending || (p.inventory.herb || 0) < 1;
  $<HTMLButtonElement>("buyPill").disabled =
    craftPending || p.spirit_stones < 5;
  for (const [id, label] of Object.entries(professionLabels))
    setText($("profession-" + id), `${label}: ${p.profession_xp?.[id] || 0}`);
}
async function craftAction(cmd: Cmd) {
  if (craftPending) return;
  craftPending = true;
  refreshCraft();
  setText($("craftStatus"), "Đang xử lý...");
  const ok = await send(cmd);
  craftPending = false;
  if (panel === "craft") {
    refreshCraft();
    setText(
      $("craftStatus"),
      ok
        ? state.last_message || "Đã thực hiện."
        : "Không thực hiện được. Xem thông báo game.",
    );
  }
}
function initCraft() {
  $("panelBody").innerHTML =
    `<div class="section"><h3>Nghề nghiệp tự do</h3>${Object.keys(
      professionLabels,
    )
      .map((id) => `<p id="profession-${id}"></p>`)
      .join("")}</div>
  <div class="section"><h3>Luyện đan · Bách Thảo Đường</h3><p>Thanh Linh Thảo: <b id="craft-herb"></b></p><button id="craftPill">Hồi Xuân Đan · 2 dược liệu</button><p>Đứng cạnh đan sư để luyện đan.</p></div>
  <div class="section"><h3>Luyện khí · Luyện Khí Phường</h3><p>Linh Thiết: <b id="craft-ore"></b></p>${Object.keys(
    weaponCatalog,
  )
    .map((id) => `<button id="craft-${id}" data-recipe="${id}"></button>`)
    .join(
      "",
    )}<p>Đứng cạnh luyện khí sư để chế tạo. Vật phẩm hoàn thành được đưa vào túi; không tự đổi vũ khí đang trang bị.</p></div>
  <div class="section"><h3>Thương nhân</h3><button id="sellHerb">Bán 1 linh thảo · +3 linh thạch</button><button id="buyPill">Mua 1 Hồi Xuân Đan · −5 linh thạch</button><p>Giao dịch tại Trà Quán.</p><p id="craftStatus" role="status" aria-live="polite"></p></div>`;
  $("craftPill").onclick = () =>
    void craftAction({ type: "craft", recipe: "pill" });
  for (const b of $("panelBody").querySelectorAll<HTMLButtonElement>(
    "button[data-recipe]",
  ))
    b.onclick = () =>
      void craftAction({ type: "craft", recipe: b.dataset.recipe! });
  $("sellHerb").onclick = () =>
    void craftAction({ type: "trade", action: "sell_herb" });
  $("buyPill").onclick = () =>
    void craftAction({ type: "trade", action: "buy_pill" });
  refreshCraft();
}
let guideNpc = "";
let questStructure = "";
let pendingQuest = "";
function showGuideTasks(tasks: boolean) {
  const controls = $("guideControls");
  if (!controls) return;
  controls.hidden = tasks;
  $("guideTasks").hidden = !tasks;
  setAttr($("guideControlsBtn"), "aria-pressed", String(!tasks));
  setAttr($("guideTasksBtn"), "aria-pressed", String(tasks));
  if (tasks) refreshGuideTasks();
}
function refreshGuideTasks() {
  const list = $("guideQuestList");
  if (!list || $("guideTasks").hidden) return;
  const quests = [...(state.npc_quests ?? [])];
  const statusOrder = { accepted: 0, available: 1, completed: 2 };
  quests.sort((a, b) =>
    Number(b.npc_id === guideNpc) - Number(a.npc_id === guideNpc) ||
    statusOrder[a.status] - statusOrder[b.status],
  );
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
          if (pendingQuest || action.disabled) return;
          pendingQuest = quest.id;
          refreshGuideTasks();
          try {
            if (await send({
              type: accepting ? "accept_quest" : "turn_in_quest",
              quest_id: quest.id,
            })) {
              showToast(state.last_message);
              const notice = $("guideQuestAnnouncement");
              if (notice) setText(notice, state.last_message);
            }
          } finally {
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
  const cards = Array.from(list.querySelectorAll<HTMLElement>("[data-quest]"));
  for (let i = 0; i < quests.length; i++) {
    const q = quests[i], card = cards[i];
    if (!card) continue;
    const item = q.required_item === "herb" ? "Thanh Linh Thảo" : "Linh Thiết";
    setText(
      card.querySelector<HTMLElement>("[data-quest-progress]")!,
      q.status === "completed"
        ? `Đã giao ${q.required_count} ${item}`
        : `${item}: ${Math.min(q.inventory_count, q.required_count)}/${q.required_count}`,
    );
    const action = card.querySelector("button");
    const hint = card.querySelector<HTMLElement>("[data-quest-hint]");
    if (!action || !hint) continue;
    action.disabled = !!pendingQuest ||
      !(q.status === "available" ? q.can_accept : q.can_turn_in);
    setText(
      hint,
      !state.player.alive
        ? "Cần hồi sinh để tiếp tục."
        : q.status === "accepted" && q.inventory_count < q.required_count
          ? "Chưa đủ vật phẩm để giao."
          : (q.status === "available" ? q.can_accept : q.can_turn_in)
            ? ""
            : `Đến gần ${q.npc_name} để ${q.status === "available" ? "nhận" : "trả"} nhiệm vụ.`,
    );
    hint.hidden = !hint.textContent;
  }
}
function initGuide() {
  $("panelBody").innerHTML = `
    <div class="guide-tabs" role="group" aria-label="Nội dung trợ giúp">
      <button id="guideControlsBtn" type="button" aria-controls="guideControls" aria-pressed="true">Hướng dẫn</button>
      <button id="guideTasksBtn" type="button" aria-controls="guideTasks" aria-pressed="false">Nhiệm vụ</button>
    </div>
    <div id="guideControls">
      <div class="section">
        <h3>Điều khiển</h3>
        <p><b>Máy tính:</b> WASD di chuyển, chuột trái đánh thường, F tương tác, Space né. Q, E, R, X dùng kỹ năng; T vận công, M mở bản đồ.</p>
        <p><b>Điện thoại:</b> kéo cần di chuyển, nhấn nút tương tác hoặc kỹ năng. Chạm chân dung để mở Tu luyện và vận công; chạm minimap hoặc nút Bản đồ để xem Nhân Giới.</p>
      </div>
      <div class="section">
        <h3>Chơi theo cách của bạn</h3>
        <p><b>Tu luyện:</b> vận công để hấp thu linh khí; đánh quái không tăng tu vi. Linh Khê Đài và Tĩnh Mộc Đài giúp hấp thu nhanh hơn.</p>
        <p><b>Thu thập và chế tạo:</b> đến gần dược liệu hoặc quặng rồi tương tác. Luyện đan tại Bách Thảo Đường, luyện khí tại Luyện Khí Phường, mua bán ở Trà Quán.</p>
        <p><b>Vũ khí và kỹ năng:</b> đổi vũ khí trong Hành trang; đòn thường và Q thay đổi theo vũ khí. Mở Kỹ năng để học thêm chiêu bằng linh thạch.</p>
        <p><b>Khám phá:</b> tương tác với cổng để đi khu khác. Dùng đại bản đồ để xem địa danh và vùng đã mở.</p>
      </div>
    </div>
    <div id="guideTasks" class="section" hidden>
      <h3>Nhiệm vụ từ NPC</h3>
      <p>Nhận việc khi ở gần NPC. Hoàn thành tùy ý, không mở khóa cốt truyện.</p>
      <p id="guideQuestEmpty">Hiện chưa có nhiệm vụ NPC.</p>
      <ul id="guideQuestList" class="guide-task-list"></ul>
      <p id="guideQuestAnnouncement" class="sr-only" role="status"></p>
    </div>`;
  questStructure = "";
  $("guideControlsBtn").onclick = () => showGuideTasks(false);
  $("guideTasksBtn").onclick = () => showGuideTasks(true);
}
const avatarBtn = $("avatarBtn");
const characterTabs = $("characterTabs");
const tabButtons = Array.from(
  characterTabs.querySelectorAll<HTMLButtonElement>("[data-character-tab]"),
);
let lastCharacterTab: CharacterTab = "cult";
function setJournalOpen(open: boolean) {
  $("journal").hidden = !open;
  setAttr($("journalBtn"), "aria-expanded", String(open));
  if (open) $("logs").scrollTop = $("logs").scrollHeight;
}
function initSettings() {
  $("panelBody").innerHTML = `
    <div class="section ui-settings">
      <h3>Hiển thị</h3>
      <div class="ui-setting">
        <div><b id="settingsPositionLabel">Tọa độ minimap</b><p>Hiện X và Y bên dưới bản đồ nhỏ.</p></div>
        <button type="button" data-ui-setting="minimapPosition" aria-labelledby="settingsPositionLabel" aria-controls="pos"></button>
      </div>
      <div class="ui-setting">
        <div><b id="settingsLabelsLabel">Tên NPC và địa điểm</b><p>Hiện tên NPC và địa điểm. Gợi ý tương tác vẫn hiển thị.</p></div>
        <button type="button" data-ui-setting="worldLabels" aria-labelledby="settingsLabelsLabel"></button>
      </div>
      <div class="ui-setting">
        <div><b id="settingsJournalLabel">Mở nhật ký khi vào game</b><p>Vẫn có thể đóng hoặc mở nhật ký lúc đang chơi.</p></div>
        <button type="button" data-ui-setting="journalOnStart" aria-labelledby="settingsJournalLabel" aria-controls="journal"></button>
      </div>
      <p id="uiSettingsStatus" class="ui-settings-status" role="status">Tùy chọn chỉ áp dụng trên trình duyệt này.</p>
    </div>`;
  for (const button of $("panelBody").querySelectorAll<HTMLButtonElement>("[data-ui-setting]")) {
    const key = button.dataset.uiSetting as UiSetting;
    const showSetting = () => {
      setAttr(button, "aria-pressed", String(uiSettings[key]));
      setText(button, uiSettings[key] ? "Bật" : "Tắt");
    };
    showSetting();
    button.onclick = () => {
      uiSettings[key] = !uiSettings[key];
      if (key === "minimapPosition") $("pos").hidden = !uiSettings[key];
      if (key === "journalOnStart") setJournalOpen(uiSettings[key]);
      showSetting();
      try {
        localStorage.setItem(uiSettingsKey, JSON.stringify(uiSettings));
        setText($("uiSettingsStatus"), "Tùy chọn chỉ áp dụng trên trình duyệt này.");
      } catch {
        setText($("uiSettingsStatus"), "Đã áp dụng cho phiên này; trình duyệt không cho lưu khi tải lại.");
      }
    };
  }
}
function openPanel(
  which: PanelKind,
  options: { toggle?: boolean; refresh?: boolean; trigger?: HTMLElement } = {},
) {
  if (!ready || zoneLoading) return;
  if (panel === which && !options.refresh) {
    if (options.toggle) closePanel();
    return;
  }
  const isCharacter = which !== "guide";
  if (options.trigger) {
    panelReturnFocus = options.trigger;
  } else if (!panel || (panel === "guide") !== (which === "guide")) {
    const previousFocus = document.activeElement;
    panelReturnFocus =
      previousFocus instanceof HTMLElement &&
      previousFocus !== document.body &&
      !$("panel").contains(previousFocus)
        ? previousFocus
        : cv;
  }
  if (isCharacter) lastCharacterTab = which;
  panel = which;
  $("panel").dataset.panel = which;
  $("view").dataset.openPanel = which;
  $("panel").hidden = false;
  $("panel").scrollTop = 0;
  characterTabs.hidden = !isCharacter;
  setAttr(avatarBtn, "aria-expanded", String(isCharacter));
  setAttr($("guideBtn"), "aria-expanded", String(!isCharacter));
  const activeTab = tabButtons.find((tab) => tab.dataset.characterTab === which);
  for (const tab of tabButtons) {
    setAttr(tab, "aria-selected", String(tab === activeTab));
    tab.tabIndex = tab === activeTab ? 0 : -1;
  }
  const body = $("panelBody");
  if (activeTab) {
    setAttr(body, "role", "tabpanel");
    setAttr(body, "aria-labelledby", activeTab.id);
    body.tabIndex = 0;
  } else {
    body.removeAttribute("role");
    body.removeAttribute("aria-labelledby");
    body.removeAttribute("tabindex");
  }
  const p = state.player;
  if (which === "inventory") {
    $("panelTitle").textContent = "Hành trang";
    initInventory();
  } else if (which === "cult") {
    $("panelTitle").textContent = "Tu luyện";
    body.innerHTML = `<div class="section"><h3>${state.realm_name} · ${p.aptitude}</h3><p>Linh căn: <strong>${p.roots.join(" · ")}</strong><br>Công pháp: Thanh Khê Dẫn Khí Quyết</p><div class="row"><b>Tu vi</b><span id="pCultText"></span></div><div class="meter cultmeter"><i id="pCult"></i></div><button id="medBtn">Vận công (T)</button><button id="breakBtn">Đột phá cảnh giới</button></div><div class="section"><h3>Nguyên lý</h3><p>Tu vi đến từ hấp thu linh khí, không đến từ giết quái. Vận công cạnh Linh Khê Đài (Thanh Khê Thôn) hoặc Tĩnh Mộc Đài (Ngoại Vực) tăng tốc tu luyện. Di chuyển hoặc bị tấn công sẽ ngừng vận công.</p><p>Chỉ số được tăng tốc để kiểm thử.</p></div>`;
    $("medBtn").onclick = () =>
      void send({ type: "meditate", active: !state.player.meditating });
    $("breakBtn").onclick = async () => {
      if ((await send({ type: "breakthrough" })) && panel === "cult")
        openPanel("cult", { refresh: true });
    };
  } else if (which === "skill") {
    $("panelTitle").textContent = "Kỹ năng & công pháp";
    initSkills();
  } else if (which === "craft") {
    $("panelTitle").textContent = "Nghề nghiệp & thương mại";
    initCraft();
  } else if (which === "settings") {
    $("panelTitle").textContent = "Cài đặt";
    initSettings();
  } else if (which === "guide") {
    $("panelTitle").textContent = "Hướng dẫn & Nhiệm vụ";
    initGuide();
  }
  icons(body);
  hud();
  (activeTab || $("closePanel")).focus({ preventScroll: true });
}
function closePanel() {
  const wasOpen = !!panel;
  panel = "";
  $("panel").hidden = true;
  delete $("panel").dataset.panel;
  delete $("view").dataset.openPanel;
  characterTabs.hidden = true;
  setAttr(avatarBtn, "aria-expanded", "false");
  setAttr($("guideBtn"), "aria-expanded", "false");
  if (wasOpen && !zoneLoading)
    (panelReturnFocus?.isConnected ? panelReturnFocus : cv).focus({
      preventScroll: true,
    });
  panelReturnFocus = null;
}
window.addEventListener("keydown", (e) => {
  if (worldMapDialog.open) {
    mapCloseKey(e);
    return;
  }
  if (!ready || zoneLoading) return;
  const target = e.target as HTMLElement;
  let k = e.key.toLowerCase();
  if (k === "escape" && panel) {
    e.preventDefault();
    closePanel();
    return;
  }
  if (target?.matches("input,textarea,select,[contenteditable=true]")) return;
  if (k === "m" && (e.ctrlKey || e.altKey || e.metaKey)) return;
  if ((k === " " || k === "enter") && target?.closest("button")) return;
  if (
    [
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
      "k",
      "j",
      "t",
      "1",
      "escape",
    ].includes(k)
  )
    e.preventDefault();
  if (["w", "a", "s", "d"].includes(k)) {
    const had = keys.has(k);
    if (e.repeat && !had) return;
    keys.add(k);
    if (!had) void sendInput();
    return;
  }
  if (e.repeat) return;
  switch (k) {
    case " ":
      useSkill("dodge");
      break;
    case "q":
    case "e":
    case "r":
    case "x":
      useSkill(k);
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
    case "1":
      useSkill("pill");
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
  if (keys.delete(k)) void sendInput();
});
window.addEventListener("blur", () => {
  keys.clear();
  resetJoystick();
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    keys.clear();
    resetJoystick();
  }
});
cv.addEventListener("pointermove", (e) => {
  if (!ready || zoneLoading || worldMapDialog.open) return;
  let r = cv.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) * viewW) / r.width;
  mouse.y = ((e.clientY - r.top) * viewH) / r.height;
});
cv.addEventListener("pointerdown", (e) => {
  if (!ready || zoneLoading || worldMapDialog.open) return;
  cv.focus();
  const r = cv.getBoundingClientRect();
  mouse.x = ((e.clientX - r.left) * viewW) / r.width;
  mouse.y = ((e.clientY - r.top) * viewH) / r.height;
  if (document.documentElement.dataset.control === "touch") {
    setTouchAim(camX + mouse.x - shownX, camY + mouse.y - shownY);
  }
  if (e.button === 0) useSkill("strike");
});
cv.addEventListener("contextmenu", (e) => e.preventDefault());
for (const el of document.querySelectorAll<HTMLButtonElement>(".skill"))
  el.onclick = () => useSkill(el.dataset.skill || "strike");
const joyBase = $("joystick");
const joyKnob = $("joystickKnob");
function updateJoystick(e: PointerEvent) {
  const r = joyBase.getBoundingClientRect();
  const x = e.clientX - (r.left + r.width / 2),
    y = e.clientY - (r.top + r.height / 2);
  const max = r.width * 0.29,
    distance = Math.hypot(x, y);
  const clipped = distance > max ? max / distance : 1;
  joyKnob.style.setProperty("--jx", `${x * clipped}px`);
  joyKnob.style.setProperty("--jy", `${y * clipped}px`);
  if (distance < r.width * 0.08) {
    joystick.dx = 0;
    joystick.dy = 0;
  } else {
    joystick.dx = x / distance;
    joystick.dy = y / distance;
    setTouchAim(joystick.dx, joystick.dy);
  }
  void sendInput();
}
function resetJoystick(pointer?: number, notify = true) {
  if (pointer !== undefined && joystick.pointer !== pointer) return;
  const capture = joystick.pointer;
  joystick.pointer = null;
  joystick.dx = 0;
  joystick.dy = 0;
  joyKnob.style.setProperty("--jx", "0px");
  joyKnob.style.setProperty("--jy", "0px");
  joyBase.classList.remove("engaged");
  if (capture !== null && joyBase.hasPointerCapture(capture))
    joyBase.releasePointerCapture(capture);
  if (notify) void sendInput();
}
joyBase.addEventListener("pointerdown", (e) => {
  if (
    !ready ||
    zoneLoading ||
    worldMapDialog.open ||
    joystick.pointer !== null ||
    (e.pointerType === "mouse" && e.button !== 0)
  )
    return;
  e.preventDefault();
  joystick.pointer = e.pointerId;
  joyBase.setPointerCapture(e.pointerId);
  joyBase.classList.add("engaged");
  updateJoystick(e);
});
joyBase.addEventListener("pointermove", (e) => {
  if (joystick.pointer === e.pointerId) {
    e.preventDefault();
    updateJoystick(e);
  }
});
for (const ev of ["pointerup", "pointercancel", "lostpointercapture"] as const)
  joyBase.addEventListener(ev, (e) => resetJoystick(e.pointerId));
$("mobileInteract").onclick = () => interact();
$("mapBtn").onclick = () => openMap($("mapBtn"));
mini.onclick = () => openMap(mini);
mini.addEventListener("keydown", (e) => {
  if (e.key === "Enter" || e.key === " ") {
    e.preventDefault();
    e.stopPropagation();
    if (!e.repeat) openMap(mini);
  }
});
avatarBtn.onclick = () => {
  if (panel && panel !== "guide") closePanel();
  else openPanel(lastCharacterTab, { trigger: avatarBtn });
};
function selectCharacterTab(tab: HTMLButtonElement) {
  openPanel(tab.dataset.characterTab as CharacterTab);
}
for (const tab of tabButtons) tab.onclick = () => selectCharacterTab(tab);
characterTabs.addEventListener("keydown", (e) => {
  const active = tabButtons.indexOf(e.target as HTMLButtonElement);
  if (active < 0) return;
  const count = tabButtons.length;
  const positions: Record<string, number> = {
    Home: 0,
    End: count - 1,
    ArrowRight: (active + 1) % count,
    ArrowLeft: (active + count - 1) % count,
  };
  const index = positions[e.key] ?? -1;
  if (index < 0) return;
  e.preventDefault();
  selectCharacterTab(tabButtons[index]);
});
$("guideBtn").onclick = () => {
  guideNpc = "";
  openPanel("guide", { toggle: true, trigger: $("guideBtn") });
};
$("journalBtn").onclick = () => setJournalOpen($("journal").hidden);
$("pos").hidden = !uiSettings.minimapPosition;
setJournalOpen(uiSettings.journalOnStart);
$("closePanel").onclick = closePanel;
$("saveBtn").onclick = async () => {
  if (await send({ type: "save" })) showToast("Đã lưu nhân vật trên máy chủ.");
};
$("respawn").onclick = () => void send({ type: "respawn" });
async function boot() {
  try {
    const s = await getJson<State>("/api/state");
    await setState(s);
    ready = true;
    icons();
    resize();
    hud();
    new ResizeObserver(resize).observe(cv);
    pc.imageSmoothingEnabled = false;
    function face() {
      pc.clearRect(0, 0, portrait.width, portrait.height);
      if (portraitArt.naturalWidth) {
        pc.drawImage(portraitArt, 0, 0, portrait.width, portrait.height);
      } else if (sprite.naturalWidth) {
        pc.drawImage(sprite, 32, 0, 32, 40, 8, 12, 80, 100);
      }
    }
    sprite.addEventListener("load", face);
    portraitArt.addEventListener("load", face);
    face();
    cv.focus();
    requestAnimationFrame(render);
  } catch (e) {
    $("zoneLoading").hidden = true;
    const status = $("serverStatus");
    if (status) setText(status, "Không thể mở máy chủ");
    showToast("Chạy server Rust rồi tải lại.");
    console.error(e);
  }
}
void boot();
