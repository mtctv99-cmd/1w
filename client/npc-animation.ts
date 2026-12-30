/** Presentation only. Rust owns position, activity, routes and interaction. */
export type AgeGroup = "infant" | "child" | "youth" | "adult" | "elder";
export type NpcMotion = {
  speed: number;
  moving: boolean;
  activity: string;
  role: string;
  talking: boolean;
  appearanceId?: string;
  ageGroup?: AgeGroup;
  task?: string;
  job?: string;
  carried?: boolean;
  carrying?: boolean;
};
type Direction = "down" | "left" | "right" | "up";
const directions = ["down", "left", "right", "up"] as const;
const actions = [
  "idle", "walk", "run", "jump", "work", "work_gather", "work_guard",
  "work_smith", "work_trade", "work_farm", "work_cook", "work_labor",
  "rest", "talk", "cultivate", "sleep", "attack", "play", "learn",
  "eating", "feeding", "carried", "carry_idle", "carry_walk", "carry",
  "work_harvest", "work_transport", "deliver",
] as const;
type Action = typeof actions[number];
type Clip = { frames: number[]; fps: number; loop: boolean };
type Variant = {
  image: HTMLImageElement;
  imageUrl: string;
  renderScale: number;
  carryOffsets: Partial<Record<Direction, [number, number]>>;
  clips: Partial<Record<Action, Partial<Record<Direction, Clip>>>>;
};
type Pack = {
  width: number;
  height: number;
  columns: number;
  anchor: [number, number];
  variants: Map<string, Variant>;
  aliases: Map<string, string>;
};
type JsonObject = Record<string, unknown>;
const object = (x: unknown): x is JsonObject =>
  !!x && typeof x === "object" && !Array.isArray(x);
const integer = (x: unknown, lo: number, hi: number): x is number =>
  typeof x === "number" && Number.isInteger(x) && x >= lo && x <= hi;

/** Measure authority displacement, not AI intent or render interpolation speed. */
export function measuredNpcSpeed(
  a: { x: number; y: number; time: number },
  b: { x: number; y: number; time: number },
): number {
  const dt = b.time - a.time;
  const distance = Math.hypot(b.x - a.x, b.y - a.y);
  // Snapshot arrival after a warp/reset/long suspension is not a run animation.
  if (!Number.isFinite(dt) || dt <= 0 || dt > 2 || distance > 100) return 0;
  const speed = distance / dt;
  return Number.isFinite(speed) && speed <= 100 ? speed : 0;
}

/** Priority is actual rendered displacement, then an accepted talk event, then current AI activity. */
export function npcActionCandidates(motion: NpcMotion): Action[] {
  // A dependent infant never inherits a walking/work animation from the
  // carrier. Draw only the dedicated carried action in the carrier's layer.
  if (motion.ageGroup === "infant") return motion.carried ? ["carried"] : [];
  if (motion.carrying) {
    // Rust emits feeding only once the caregiver arrived. The final
    // interpolation tail can move on screen without being a new walk.
    if (motion.task === "feeding") return ["feeding", "carry_idle", "carry", "idle"];
    if (motion.moving) return ["carry_walk", "walk", "idle"];
    return ["carry_idle", "carry", "idle"];
  }
  if (motion.moving)
    return motion.speed >= 48 && motion.ageGroup !== "elder"
      ? ["run", "walk", "idle"] : ["walk", "idle"];
  if (motion.talking) return ["talk", "idle"];
  // These names describe real Rust jobs/tasks. If unique artwork is missing,
  // use idle rather than showing a different occupation.
  switch (motion.task) {
    case "playing": return ["play", "idle"];
    case "learning": return ["learn", "idle"];
    case "tending_crop": return ["work_farm", "idle"];
    case "harvesting": return ["work_harvest", "work_farm", "idle"];
    case "cooking_meal": return ["work_cook", "idle"];
    case "eating": return ["eating", "idle"];
    case "feeding": return ["feeding", "idle"];
    case "guarding": return ["work_guard", "idle"];
    case "tending_herbs":
    case "harvesting_herbs": return ["work_gather", "work", "idle"];
    case "delivering_herbs":
    case "preparing_remedy": return ["idle"]; // no authored remedy-making clip
    case "taking_remedy": return ["rest", "idle"];
    case "cultivating": return ["cultivate", "idle"];
    case "resting": return ["rest", "idle"];
    case "transporting_crop": return ["work_transport", "idle"];
    case "delivering_meals": return ["deliver", "idle"];
    case "sleeping": return ["sleep", "rest", "idle"];
    case "traveling":
    case "waiting_food":
    case "waiting_market": return ["idle"];
  }
  if (motion.ageGroup === "child") return ["idle"];
  if (motion.ageGroup === "elder" && motion.activity !== "sleeping" &&
      motion.activity !== "resting" && motion.activity !== "cultivating") return ["idle"];
  if (motion.activity === "working") {
    switch (motion.job) {
      case "farmer": return ["work_farm", "idle"];
      case "cook": return ["work_cook", "idle"];
      case "smith": case "blacksmith": return ["work_smith", "idle"];
      case "merchant": return ["work_trade", "idle"];
      case "apprentice": return ["learn", "idle"];
    }
  }
  switch (motion.activity) {
    case "guarding": return ["work_guard", "idle"];
    case "working": return ["work_trade", "work", "idle"];
    case "tending_herbs": return ["work_gather", "work", "idle"];
    case "sleeping": return ["sleep", "rest", "idle"];
    case "resting": return ["rest", "idle"];
    case "cultivating": return ["cultivate", "idle"];
    default: return ["idle"];
  }
}

function normalizedManifest(raw: unknown, base: URL): Pack {
  if (!object(raw) || raw.schema_version !== 1) throw new Error("Unsupported NPC animation manifest");
  const {frame_width: width, frame_height: height, columns, anchor} = raw;
  if (!integer(width, 1, 128) || !integer(height, 1, 128) ||
      !integer(columns, 1, 64) || !Array.isArray(anchor) || anchor.length !== 2 ||
      !integer(anchor[0], 0, width - 1) || !integer(anchor[1], 0, height - 1) ||
      !object(raw.variants)) throw new Error("Invalid NPC animation dimensions");
  const pack: Pack = { width, height, columns, anchor: [anchor[0], anchor[1]], variants: new Map(), aliases: new Map() };
  for (const [role, variant] of Object.entries(raw.variants)) {
    if (!object(variant) || typeof variant.file !== "string" ||
        !/^npc-[a-z0-9_-]+\.png$/.test(variant.file) || !object(variant.animations)) continue;
    const clips: Variant["clips"] = {};
    for (const action of actions) {
      const animation = variant.animations[action];
      if (!object(animation)) continue;
      for (const dir of directions) {
        const clip = animation[dir];
        if (!object(clip) || !Array.isArray(clip.frames) || !clip.frames.length ||
            clip.frames.length > 64 || !clip.frames.every((v: unknown) => integer(v, 0, 4095)) ||
            typeof clip.fps !== "number" || !Number.isFinite(clip.fps) ||
            clip.fps <= 0 || clip.fps > 30 || typeof clip.loop !== "boolean") continue;
        (clips[action] ??= {})[dir] = {
          frames: clip.frames as number[], fps: clip.fps, loop: clip.loop,
        };
      }
    }
    if (!clips.idle && !clips.carried) continue;
    const renderScale = typeof variant.render_scale === "number" &&
      variant.render_scale >= 0.25 && variant.render_scale <= 1.4
      ? variant.render_scale : 1;
    const carryOffsets: Variant["carryOffsets"] = {};
    if (object(variant.carry_offsets)) for (const dir of directions) {
      const pair = variant.carry_offsets[dir];
      if (Array.isArray(pair) && pair.length === 2 &&
          integer(pair[0], -32, 32) && integer(pair[1], -48, 16))
        carryOffsets[dir] = [pair[0], pair[1]];
    }
    const image = new Image();
    image.decoding = "async";
    const imageUrl = new URL(variant.file, base).href;
    pack.variants.set(role, { image, imageUrl, clips, renderScale, carryOffsets });
  }
  if (object(raw.appearance_aliases)) {
    for (const [from, to] of Object.entries(raw.appearance_aliases))
      if (typeof to === "string" && pack.variants.has(to)) pack.aliases.set(from, to);
  }
  return pack;
}

type Playback = { key: string; frame: number; at: number };
export class NpcAnimationLibrary {
  private pack?: Pack;
  private cursors = new Map<string, Playback>();

  async load() {
    const url = new URL("assets/npc-animations/manifest.json", import.meta.url);
    try {
      const response = await fetch(url);
      if (!response.ok) return;
      this.pack = normalizedManifest(await response.json(), url);
    } catch {
      // Legacy sprite art is also shipped, so a bad or absent asset pack does not hide NPCs.
    }
  }

  get loadedVariants() {
    if (!this.pack) return 0;
    return Array.from(this.pack.variants.values()).filter(v => v.image.complete && v.image.naturalWidth > 0).length;
  }

  clear() {
    this.cursors.clear();
  }

  forget(id: string) {
    this.cursors.delete(id);
  }

  private appearance(motion: NpcMotion): Variant | undefined {
    const p = this.pack;
    if (!p) return undefined;
    if (motion.appearanceId) {
      const variant = p.variants.get(motion.appearanceId) ||
        p.variants.get(p.aliases.get(motion.appearanceId) ?? "");
      if (variant) return variant;
    }
    // Only legacy adults and youth may use existing adult role silhouettes.
    if (motion.ageGroup === "infant" || motion.ageGroup === "child" || motion.ageGroup === "elder")
      return undefined;
    return p.variants.get(motion.role);
  }

  carriedOffset(motion: NpcMotion, facing: string): [number, number] {
    const offset = this.appearance(motion)?.carryOffsets[facing as Direction];
    return offset ?? [facing === "left" ? -6 : 6, -20];
  }

  draw(
    c: CanvasRenderingContext2D,
    id: string,
    x: number,
    y: number,
    facing: string,
    motion: NpcMotion,
    now: number,
  ): Action | null {
    const p = this.pack, variant = this.appearance(motion);
    if (!p || !variant) return null;
    if (!variant.image.src) variant.image.src = variant.imageUrl;
    if (!variant.image.complete || !variant.image.naturalWidth) return null;
    const dir = directions.includes(facing as Direction) ? facing as Direction : "down";
    const {image, clips} = variant;
    if (image.naturalWidth !== p.columns * p.width || image.naturalHeight % p.height) return null;
    const rows = image.naturalHeight / p.height;
    for (const action of npcActionCandidates(motion)) {
      // Stationary authored gestures may face the camera without inventing
      // missing directional frames. Locomotion always uses exact facing.
      const clip = clips[action]?.[dir] ??
        ((!motion.moving || action === "carried" || (motion.carrying && action === "feeding")) && action !== "idle" ? clips[action]?.down : undefined);
      if (!clip || clip.frames.some(n => n >= p.columns * rows)) continue;
      // Each actor has independent phase. Keep gait phase when facing changes,
      // but restart on action transition. Idle starts offset by stable ID.
      const key = `${motion.appearanceId ?? motion.role}:${action}`;
      const previous = this.cursors.get(id);
      let phase = previous?.key === key ? previous.frame : 0;
      if (previous?.key === key) {
        const elapsed = Math.max(0, Math.min(100, now - previous.at));
        const gaitRate = (action === "walk" || action === "carry_walk") ? Math.max(.55, Math.min(1.35, motion.speed / 32))
          : action === "run" ? Math.max(.75, Math.min(1.35, motion.speed / 55)) : 1;
        phase += elapsed * clip.fps * gaitRate / 1000;
      } else if (action === "idle" && clip.loop) {
        phase = Array.from(id).reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0, 0) % clip.frames.length;
      }
      phase = clip.loop ? phase % clip.frames.length : Math.min(phase, clip.frames.length - 1);
      this.cursors.set(id, { key, frame: phase, at: now });
      const n = clip.frames[Math.floor(phase)];
      const scale = variant.renderScale;
      c.drawImage(
        image, n % p.columns * p.width, Math.floor(n / p.columns) * p.height,
        p.width, p.height,
        Math.round(x - p.anchor[0] * scale), Math.round(y - p.anchor[1] * scale),
        Math.round(p.width * scale), Math.round(p.height * scale),
      );
      return action;
    }
    return null;
  }
}
