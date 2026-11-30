/**
 * The 3D wall renders on demand: frames are drawn only while something is moving (pointer,
 * scroll, a camera move, a glow fading) and for a short tail after, then the GPU rests. Anything
 * outside the scene that changes what it shows calls `wake()`.
 */
let handler: ((ms: number) => void) | null = null;
let waiting: (() => void)[] = [];

export const sceneClock = {
  /** keep rendering for at least `ms` */
  wake(ms = 1600) {
    handler?.(ms);
  },
  setHandler(fn: ((ms: number) => void) | null) {
    handler = fn;
  },
  /** Resolves once the scene has drawn a frame (so the camera's matrices are current). */
  rendered(): Promise<void> {
    return new Promise((resolve) => {
      waiting.push(resolve);
      handler?.(500);
      setTimeout(resolve, 800); // never hang if the scene isn't up yet
    });
  },
  /** called by the scene after each frame */
  frameDone() {
    if (!waiting.length) return;
    const w = waiting;
    waiting = [];
    w.forEach((r) => r());
  },
};
