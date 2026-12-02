/**
 * Procedurally generated textures (shadows, glows, labels, placeholder cards).
 * Generated once on the client and cached — no extra network requests, tiny memory.
 */
import * as THREE from "three";

const cache = new Map<string, THREE.Texture>();

function make(key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void, srgb = true) {
  const hit = cache.get(key);
  if (hit) return hit;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  draw(ctx);
  const tex = new THREE.CanvasTexture(canvas);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cache.set(key, tex);
  return tex;
}

/** Soft elliptical blob — contact shadows and wall shadows. */
export function radialBlobTexture() {
  return make("blob", 256, 256, (ctx) => {
    const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, "rgba(0,0,0,1)");
    g.addColorStop(0.45, "rgba(0,0,0,0.55)");
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 256);
  }, false);
}

/** Horizontal light-spill gradient for under-shelf glow: bright at top edge, fading down. */
export function glowSpillTexture() {
  return make("glow-spill", 256, 256, (ctx) => {
    const v = ctx.createLinearGradient(0, 0, 0, 256);
    v.addColorStop(0, "rgba(255,255,255,1)");
    v.addColorStop(0.18, "rgba(255,255,255,0.55)");
    v.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 256, 256);
    // fade the left/right ends
    ctx.globalCompositeOperation = "destination-in";
    const h = ctx.createLinearGradient(0, 0, 256, 0);
    h.addColorStop(0, "rgba(0,0,0,0)");
    h.addColorStop(0.22, "rgba(0,0,0,1)");
    h.addColorStop(0.78, "rgba(0,0,0,1)");
    h.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, 256, 256);
  }, false);
}

/** Category name painted on the wall under each shelf (same face as the page heading). */
export function labelTexture(index: number, label: string, colour: string) {
  const W = 1024;
  const H = 96;
  return make(`label-${index}-${label}`, W, H, (ctx) => {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = colour;
    ctx.font = '600 76px ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(label, W / 2, H / 2);
  });
}

/**
 * Placeholder card for categories without supplied images.
 * Deliberately reads as "missing", never as a shoe.
 */
export function placeholderTexture(label: string, colour: string) {
  const W = 768;
  const H = 384;
  return make(`placeholder-${label}`, W, H, (ctx) => {
    ctx.strokeStyle = colour;
    ctx.lineWidth = 3;
    ctx.setLineDash([14, 12]);
    const r = 28;
    const x = 12, y = 12, w = W - 24, h = H - 24;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = colour;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = '600 48px "FuturaCyrillic", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(label.toUpperCase(), W / 2, H / 2 - 26);
    ctx.font = '400 32px "FuturaCyrillic", "Helvetica Neue", Arial, sans-serif';
    ctx.fillText("Reference images pending", W / 2, H / 2 + 30);
  });
}

/* ---------------- Glass slab faces ----------------
 * Thick float glass seen in the reference photo: a bright polished top edge, a see-through
 * green-grey body, a softer bottom edge, and the ends glowing green where light travels
 * through the slab's length. Painted once into small gradient textures (white = colour
 * comes from the texture; alpha carries the glass density).
 */

/** RGB triplets ("r,g,b") describing the glass for the active theme. */
export interface GlassTone {
  arris: string; // polished edges
  body: string; // see-through body tint
  end: string; // end faces (light through the slab's length)
  highlight: string;
}

const rgba = (rgb: string, a: number) => `rgba(${rgb},${a})`;

/** Front face (long side), u = along the slab, v = top→bottom. */
export function glassFrontTexture(t: GlassTone) {
  return make(`glass-front-v2-${t.arris}`, 1024, 64, (ctx) => {
    const v = ctx.createLinearGradient(0, 0, 0, 64);
    v.addColorStop(0.0, rgba(t.arris, 1)); // polished top arris
    v.addColorStop(0.06, rgba(t.arris, 0.75));
    v.addColorStop(0.16, rgba(t.body, 0.34));
    v.addColorStop(0.5, rgba(t.end, 0.3)); // body: light travelling through the glass turns it green
    v.addColorStop(0.84, rgba(t.body, 0.34));
    v.addColorStop(0.94, rgba(t.arris, 0.6));
    v.addColorStop(1.0, rgba(t.arris, 0.9)); // bottom arris
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 1024, 64);
    // corner glints where the front meets the ends
    const h = ctx.createLinearGradient(0, 0, 1024, 0);
    h.addColorStop(0, rgba(t.end, 0.6));
    h.addColorStop(0.025, rgba(t.end, 0));
    h.addColorStop(0.975, rgba(t.end, 0));
    h.addColorStop(1, rgba(t.end, 0.6));
    ctx.fillStyle = h;
    ctx.fillRect(0, 0, 1024, 64);
  });
}

/** End faces: light travelling through the length of the glass reads strongly green. */
export function glassEndTexture(t: GlassTone) {
  return make(`glass-end-${t.end}`, 128, 64, (ctx) => {
    const v = ctx.createLinearGradient(0, 0, 0, 64);
    v.addColorStop(0, rgba(t.arris, 0.95));
    v.addColorStop(0.2, rgba(t.end, 0.75));
    v.addColorStop(0.5, rgba(t.end, 0.6));
    v.addColorStop(0.8, rgba(t.end, 0.75));
    v.addColorStop(1, rgba(t.arris, 0.95));
    ctx.fillStyle = v;
    ctx.fillRect(0, 0, 128, 64);
  });
}

/** Top surface: almost clear, with bright arrises along all four edges (u = width, v = back→front). */
export function glassTopTexture(t: GlassTone) {
  return make(`glass-top-v2-${t.arris}`, 512, 256, (ctx) => {
    // glass gets more reflective at grazing angles: the far (back) half reads lighter
    const f = ctx.createLinearGradient(0, 0, 0, 256);
    f.addColorStop(0, rgba(t.body, 0.2));
    f.addColorStop(0.45, rgba(t.body, 0.09));
    f.addColorStop(1, rgba(t.body, 0.05));
    ctx.fillStyle = f;
    ctx.fillRect(0, 0, 512, 256);
    // soft reflection of the overhead light across the far part of the glass
    const band = ctx.createLinearGradient(0, 0, 0, 256);
    band.addColorStop(0.05, rgba(t.highlight, 0));
    band.addColorStop(0.18, rgba(t.highlight, 0.09));
    band.addColorStop(0.32, rgba(t.highlight, 0));
    ctx.fillStyle = band;
    ctx.fillRect(0, 0, 512, 256);
    const edge = (x: number, y: number, w: number, h: number, a: number) => {
      ctx.fillStyle = rgba(t.arris, a);
      ctx.fillRect(x, y, w, h);
    };
    edge(0, 0, 512, 5, 0.75); // back arris — the bright line seen behind the shoe in the photo
    edge(0, 251, 512, 5, 0.55); // front arris
    edge(0, 0, 4, 256, 0.6); // ends
    edge(508, 0, 4, 256, 0.6);
    // faint diagonal sheen from the overhead light
    const g = ctx.createLinearGradient(0, 0, 512, 256);
    g.addColorStop(0.35, rgba(t.highlight, 0));
    g.addColorStop(0.5, rgba(t.highlight, 0.1));
    g.addColorStop(0.65, rgba(t.highlight, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 256);
  });
}
