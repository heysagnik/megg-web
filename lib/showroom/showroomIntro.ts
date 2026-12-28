/**
 * Entrance animation of the footwear showroom ("the lights come on, then the shelves are
 * revealed row by row"). Every timing is here: adjust these numbers, nothing else.
 * Seconds unless noted; positions are measured from the start of the entrance.
 */
import type { CSSProperties } from "react";

export const INTRO = {
  /** cubic-bezier(0.22, 1, 0.36, 1) for every movement */
  ease: [0.22, 1, 0.36, 1] as const,
  /** longest wait for the shoe photos before the entrance starts anyway (ms) */
  preloadMaxMs: 1500,
  /** then it starts at the browser's first idle moment (page start-up work done), waiting at most this long (ms) */
  idleMaxMs: 400,

  arc: {
    /** the golden line draws from both bottom ends up to the centre */
    start: 0,
    duration: 1.4,
    /** its glow fades in just behind the line */
    glowLag: 0.15,
  },

  heading: {
    eyebrowAt: 0.3, // "SHOE SHOWROOM"
    titleAt: 0.5, // "Explore Footwear"
    subtitleAt: 0.8, // "Discover the perfect pair…"
    duration: 0.8,
    risePx: 20,
    blurPx: 6,
    /** "SHOE SHOWROOM" letter-spacing settles from this to its normal value */
    eyebrowSpacingFrom: "0.8em",
  },

  rows: {
    /** start of row 1, 2, 3 (laptop wall; phones use them for the rows on screen at load) */
    startAt: [1.5, 2.3, 3.1],
    /** for rows past the listed ones */
    gap: 0.8,
    /** phones/tablets: a row scrolled into view later starts at least this long after the previous one */
    scrollGap: 0.12,
  },

  item: {
    /** items in a row appear from the centre outward, this far apart */
    stagger: 0.08,
    /** glass shelf: fades in and widens */
    shelfDuration: 0.5,
    shelfScaleFrom: 0.6,
    /** shoe: starts after the shelf, fades in and lowers onto it */
    shoeDelay: 0.15,
    shoeDuration: 0.6,
    shoeDropPx: 30,
    /** label: fades in and rises */
    labelDelay: 0.3,
    labelDuration: 0.4,
    labelRisePx: 8,
  },

  /** after the entrance: the arc's glow breathes very softly */
  pulse: { min: 0.85, periodS: 5 },
  /** hover on the laptop wall: the shoe lifts this many pixels */
  hoverLiftPx: 8,
  /** prefers-reduced-motion: everything simply fades in together */
  reducedFade: 0.3,
} as const;

/** CSS variables the stylesheet reads (the arc's breathing after the entrance). */
export const introStyle = {
  "--sr-pulse-min": INTRO.pulse.min,
  "--sr-pulse-period": `${INTRO.pulse.periodS}s`,
} as CSSProperties;

/* ------------------------------------------------------------------ */

/** When row `row` (0-based) starts, given the rows on the timeline. */
export function rowStart(row: number): number {
  const at = INTRO.rows.startAt;
  return row < at.length ? at[row] : at[at.length - 1] + (row - at.length + 1) * INTRO.rows.gap;
}

/** How many stagger steps item `column` of a row of `count` waits: 0 for the centre, then outward. */
export function centreOutStep(column: number, count: number): number {
  const distance = (c: number) => Math.abs(c - (count - 1) / 2);
  const steps = [...new Set(Array.from({ length: count }, (_, c) => distance(c)))].sort((a, b) => a - b);
  return steps.indexOf(distance(column));
}

/**
 * Entrance progress of each shelf on the 3D wall (0 = hidden, 1 = in place), already eased.
 * The GSAP timeline writes these; the scene reads them every frame. They rest at 1, so anything
 * drawn outside the entrance (or when it's skipped) is simply in place.
 */
export const wallIntro = {
  items: Array.from({ length: 16 }, () => ({ shelf: 1, shoe: 1, label: 1 })),
  /** false with prefers-reduced-motion: fade only, no movement */
  motion: true,
  hideAll(motion: boolean) {
    this.motion = motion;
    this.items.forEach((it) => {
      it.shelf = 0;
      it.shoe = 0;
      it.label = 0;
    });
  },
  showAll() {
    this.items.forEach((it) => {
      it.shelf = 1;
      it.shoe = 1;
      it.label = 1;
    });
  },
};

/** World units per screen pixel at distance `dist` from a perspective camera (for pixel-sized moves). */
export function worldPerPixel(fovDeg: number, dist: number, viewportHeightPx: number): number {
  return (2 * dist * Math.tan((fovDeg * Math.PI) / 360)) / Math.max(1, viewportHeightPx);
}
