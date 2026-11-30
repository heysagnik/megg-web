/**
 * Showroom interaction state machine:  idle ⇄ hover  →  focused  → (back) idle
 *
 * Two kinds of state live here:
 *  - Discrete state (hovered shelf, focused shelf) — rare changes; React UI subscribes via
 *    useSyncExternalStore.
 *  - Continuous per-shelf values (shoe lift, dim) — eased every frame by the scene, never
 *    touching React.
 */
import { categories, MAX_SHELVES } from "@/lib/showroom/catalog";
import { glowStore } from "./glowStore";

const COUNT = MAX_SHELVES;

let hoveredShelf: number | null = null;
let hoveredShoe: number | null = null;
let focused: number | null = null;
const listeners = new Set<() => void>();

const liftTarget = new Float32Array(COUNT);
const dimTarget = new Float32Array(COUNT);
export const lift = new Float32Array(COUNT); // 0..1
export const dim = new Float32Array(COUNT); // 0..1
/** 0..1 — how far into focus mode the scene is (drives wall darkening). */
export const focusAmount = { current: 0, target: 0 };
/**
 * While a shoe is zoomed in and the user drags, the camera leans a little in the drag direction
 * (pixels, set by the controls; the camera eases toward it) so the move feels physical before it snaps.
 */
export const focusDrag = { x: 0, y: 0 };

function emit() {
  listeners.forEach((l) => l());
}

function syncGlow() {
  for (let i = 0; i < COUNT; i++) {
    const lit = focused !== null ? i === focused : i === hoveredShelf;
    glowStore.setTarget(i, lit ? 1 : 0);
  }
}

function syncTargets() {
  for (let i = 0; i < COUNT; i++) {
    liftTarget[i] = focused === null && hoveredShoe === i ? 1 : 0;
    dimTarget[i] = focused !== null && focused !== i ? 1 : 0;
  }
  focusAmount.target = focused === null ? 0 : 1;
  syncGlow();
}

/** Shoe hidden in the 3D scene while its flying copy is on screen (category transformation). */
export const hiddenShoe = { index: null as number | null };
/** True while the category page is open on desktop (keyboard / wheel leave the wall alone). */
export const browsing = { on: false };

/** Opens the focused shelf's products (set by the desktop showroom); a click on the zoomed shoe calls it. */
let exploreHandler: (() => void) | null = null;

export const interactionStore = {
  setExploreHandler(fn: (() => void) | null) {
    exploreHandler = fn;
  },
  explore() {
    exploreHandler?.();
  },

  get count() {
    return categories.length;
  },

  getFocused: () => focused,
  getHoveredShelf: () => hoveredShelf,

  setHoveredShelf(i: number | null) {
    if (hoveredShelf === i) return;
    hoveredShelf = i;
    syncTargets();
    emit();
  },

  setHoveredShoe(i: number | null) {
    if (hoveredShoe === i) return;
    hoveredShoe = i;
    syncTargets();
  },

  focus(i: number) {
    if (focused === i) return;
    focused = i;
    hoveredShoe = null;
    syncTargets();
    emit();
  },

  unfocus() {
    if (focused === null) return;
    focused = null;
    syncTargets();
    emit();
  },

  subscribe(l: () => void) {
    listeners.add(l);
    return () => {
      listeners.delete(l);
    };
  },

  /** Called once per frame by the scene. */
  step(dt: number) {
    const k = (rate: number) => 1 - Math.exp(-rate * dt);
    for (let i = 0; i < COUNT; i++) {
      lift[i] += (liftTarget[i] - lift[i]) * k(liftTarget[i] > lift[i] ? 12 : 7);
      dim[i] += (dimTarget[i] - dim[i]) * k(5);
    }
    focusAmount.current += (focusAmount.target - focusAmount.current) * k(4);
  },
};
