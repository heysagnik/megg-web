/**
 * Tiny external store for the horizontal camera pan.
 * Lives outside React so per-frame updates never trigger re-renders:
 * the 3D camera reads it in useFrame, the DOM progress bar subscribes directly.
 */
type Listener = (progress: number) => void;

let target = 0; // desired camera x
let current = 0; // eased camera x
let limit = 0; // ± max x
let initialised = false;
const listeners = new Set<Listener>();
let dragging = false;
let lastGestureWasDrag = false;
let enabled = true;

export const panStore = {
  /** World units per screen pixel at the wall plane (set by the camera rig; used for drag). */
  worldPerPixel: 0.002,
  getTarget: () => target,
  isDragging: () => dragging,
  /** True if the pointer gesture that just ended moved far enough to count as a drag. */
  wasDrag: () => lastGestureWasDrag,
  setDragging(v: boolean) {
    dragging = v;
    if (v) lastGestureWasDrag = true;
  },
  resetGesture() {
    lastGestureWasDrag = false;
  },
  /** Disabled while a shoe is in focus. */
  isEnabled: () => enabled,
  setEnabled(v: boolean) {
    enabled = v;
  },
  getCurrent: () => current,
  getLimit: () => limit,

  setLimit(next: number) {
    limit = Math.max(0, next);
    if (!initialised && limit > 0) {
      // Open on the left end of the wall so category 01 is the first thing seen.
      target = -limit;
      initialised = true;
    }
    target = clamp(target, -limit, limit);
  },

  nudge(delta: number) {
    if (!enabled) return;
    target = clamp(target + delta, -limit, limit);
  },

  setTarget(x: number) {
    target = clamp(x, -limit, limit);
  },

  /** Called by the camera rig every frame after easing. */
  report(x: number) {
    current = x;
    const progress = limit === 0 ? 0.5 : (x + limit) / (2 * limit);
    listeners.forEach((l) => l(progress));
  },

  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}
