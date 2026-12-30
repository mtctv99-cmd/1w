const keys = [
    [0, 22, 37, 65, .47, 1, 0],
    [4.75, 28, 41, 65, .44, 1, 0],
    [6, 132, 91, 69, .19, .50, .065],
    [7.75, 238, 198, 132, .025, 0, .095],
    [12, 246, 227, 177, .012, 0, .060],
    [16.5, 243, 200, 139, .04, 0, .10],
    [18, 174, 89, 61, .20, .35, .085],
    [19.75, 25, 43, 74, .42, 1, .015],
    [24, 22, 37, 65, .47, 1, 0],
];
const lerp = (a, b, t) => a + (b - a) * t;
export function lightAt(hour, indoors = false) {
    const h = typeof hour === "number" && Number.isFinite(hour)
        ? ((hour % 24) + 24) % 24 : undefined;
    if (h === undefined)
        return { phase: "unknown", color: [0, 0, 0], opacity: 0, lantern: 0, shadow: 0, slope: 0, flatten: .15 };
    const phase = h < 5 || h >= 20 ? "night" : h < 7.75 ? "dawn" : h < 17 ? "day" : "dusk";
    const hi = keys.findIndex(k => k[0] > h), a = keys[Math.max(0, hi - 1)], b = keys[hi];
    const t = (h - a[0]) / (b[0] - a[0]);
    const u = t * t * (3 - 2 * t);
    const color = [1, 2, 3].map(i => Math.round(lerp(a[i], b[i], u)));
    const opacity = lerp(a[4], b[4], u), lantern = lerp(a[5], b[5], u);
    const solar = Math.max(-1, Math.min(1, (h - 12) / 6));
    if (indoors)
        return { phase, color: [160, 111, 71], opacity: .025 + opacity * .18, lantern: 0, shadow: 0, slope: 0, flatten: .15 };
    return { phase, color, opacity, lantern, shadow: lerp(a[6], b[6], u), slope: solar * .55, flatten: .12 + Math.abs(solar) * .12 };
}
export function formatWorldClock(day, hour) {
    if (typeof day !== "number" || !Number.isFinite(day) || day < 1 || typeof hour !== "number" || !Number.isFinite(hour))
        return null;
    const min = Math.floor((((hour % 24) + 24) % 24) * 60);
    const time = `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
    return { full: `Ngày ${Math.floor(day)} · ${time}`, compact: `N${Math.floor(day)} · ${time}` };
}
/**
 * World-sized lighting is never allocated: one camera-sized overlay and
 * two reusable illumination kernels. Gradients modulate the light only;
 * lantern/object artwork is the existing generated PNG, unchanged.
 */
export class WorldLighting {
    overlay;
    falloff;
    warmth;
    silhouettes = new WeakMap();
    kernel(warm) {
        let cached = warm ? this.warmth : this.falloff;
        if (cached)
            return cached;
        cached = document.createElement("canvas");
        cached.width = cached.height = 96;
        const c = cached.getContext("2d");
        const g = c.createRadialGradient(48, 48, 0, 48, 48, 48);
        if (warm) {
            g.addColorStop(0, "rgba(255,199,111,0.26)");
            g.addColorStop(.30, "rgba(236,146,69,0.14)");
            g.addColorStop(1, "rgba(220,120,56,0)");
        }
        else {
            g.addColorStop(0, "rgba(0,0,0,.84)");
            g.addColorStop(.35, "rgba(0,0,0,.53)");
            g.addColorStop(.78, "rgba(0,0,0,.12)");
            g.addColorStop(1, "rgba(0,0,0,0)");
        }
        c.fillStyle = g;
        c.fillRect(0, 0, 96, 96);
        if (warm)
            this.warmth = cached;
        else
            this.falloff = cached;
        return cached;
    }
    shadow(c, im, x, y, width, state) {
        if (state.shadow < .012 || !im?.complete || !im.naturalWidth || !im.naturalHeight)
            return;
        let silhouette = this.silhouettes.get(im);
        if (!silhouette) {
            silhouette = document.createElement("canvas");
            silhouette.width = im.naturalWidth;
            silhouette.height = im.naturalHeight;
            const sc = silhouette.getContext("2d");
            sc.drawImage(im, 0, 0);
            sc.globalCompositeOperation = "source-in";
            sc.fillStyle = "#14251e";
            sc.fillRect(0, 0, silhouette.width, silhouette.height);
            this.silhouettes.set(im, silhouette);
        }
        const height = width * im.naturalHeight / im.naturalWidth;
        c.save();
        c.globalAlpha = state.shadow;
        // Project the real sprite alpha onto ground from its feet pivot.
        c.transform(1, 0, -state.slope, -state.flatten, Math.round(x), Math.round(y));
        c.drawImage(silhouette, -width / 2, -height, width, height);
        c.restore();
    }
    apply(c, left, top, width, height, state, lights) {
        if (state.opacity < .005)
            return;
        const [r, g, b] = state.color;
        if (!lights.length || state.lantern < .01) {
            c.save();
            c.globalAlpha = state.opacity;
            c.fillStyle = `rgb(${r},${g},${b})`;
            c.fillRect(left, top, width, height);
            c.restore();
            return;
        }
        const mask = this.overlay ??= document.createElement("canvas");
        if (mask.width !== width || mask.height !== height) {
            mask.width = width;
            mask.height = height;
        }
        const mc = mask.getContext("2d");
        mc.clearRect(0, 0, width, height);
        mc.globalCompositeOperation = "source-over";
        mc.globalAlpha = state.opacity;
        mc.fillStyle = `rgb(${r},${g},${b})`;
        mc.fillRect(0, 0, width, height);
        mc.globalCompositeOperation = "destination-out";
        mc.globalAlpha = state.lantern;
        const falloff = this.kernel(false);
        for (const p of lights)
            mc.drawImage(falloff, Math.round(p.x - left - 48), Math.round(p.y - top - 48));
        mc.globalCompositeOperation = "source-over";
        mc.globalAlpha = 1;
        c.drawImage(mask, left, top);
        c.save();
        c.globalCompositeOperation = "screen";
        c.globalAlpha = state.lantern;
        const warmth = this.kernel(true);
        for (const p of lights)
            c.drawImage(warmth, Math.round(p.x - 48), Math.round(p.y - 48));
        c.restore();
    }
}
