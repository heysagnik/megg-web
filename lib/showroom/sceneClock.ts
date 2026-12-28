
/**
 * The 3D wall renders on demand: frames are drawn only while something is moving
 * and for a short tail after, then the GPU rests.
 */

let handler: ((ms: number) => void) | null = null;

type WaitingFrame = {
  resolve: () => void;
  timeout: ReturnType<typeof setTimeout>;
};

let waiting: WaitingFrame[] = [];

export const sceneClock = {
  /** Keep rendering for at least `ms`. */
  wake(ms = 1600) {
    handler?.(ms);
  },

  setHandler(fn: ((ms: number) => void) | null) {
    handler = fn;
  },

  /** Resolves once the scene draws a frame, with an 800ms fallback. */
  rendered(): Promise<void> {
    return new Promise((resolve) => {
      let entry: WaitingFrame;

      entry = {
        resolve,
        timeout: setTimeout(() => {
          waiting = waiting.filter((item) => item !== entry);
          resolve();
        }, 800),
      };

      waiting.push(entry);
      handler?.(500);
    });
  },

  /** Called by the scene after each frame. */
  frameDone() {
    if (!waiting.length) return;

    const entries = waiting;
    waiting = [];

    entries.forEach(({ resolve, timeout }) => {
      clearTimeout(timeout);
      resolve();
    });
  },
};
