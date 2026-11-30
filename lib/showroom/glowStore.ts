/**
 * Per-shelf warm-white illumination, 0..1. Kept outside React for the same reason as panStore:
 * hover changes many times a second and must not re-render the scene graph.
 *
 * Phase 2: everything stays at 0 (static wall).
 * Phase 3: hover handlers call setTarget(index, 1) / setTarget(index, 0).
 * The frame loop eases `current` toward `target`; glass, edge strip and wall shader all read `current`.
 */
import { MAX_SHELVES } from "@/lib/showroom/catalog";

const COUNT = MAX_SHELVES;
const target = new Float32Array(COUNT);
const current = new Float32Array(COUNT);

export const glowStore = {
  count: COUNT,
  current,
  setTarget(index: number, value: number) {
    if (index >= 0 && index < COUNT) target[index] = value;
  },
  clearAll() {
    target.fill(0);
  },
  /** Asymmetric easing: fade in faster than fade out, like the reference. */
  step(dt: number) {
    for (let i = 0; i < COUNT; i++) {
      const rising = target[i] > current[i];
      const rate = rising ? 9 : 4;
      current[i] += (target[i] - current[i]) * (1 - Math.exp(-rate * dt));
    }
  },
};
