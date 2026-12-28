"use client";

/**
 * Plays the showroom entrance (timings: lib/showroom/showroomIntro.ts):
 *   - the arc and heading, and the phone/tablet grid (DOM): Web Animations, which the browser
 *     runs on its compositor thread, so they stay smooth even while the page is busy starting up
 *   - the laptop 3D wall's shelves, shoes and labels: a GSAP timeline easing 0→1 values that the
 *     scene reads every frame (it redraws every frame during the entrance anyway)
 *
 * Parts are marked with `data-sr-anim` and hidden by showroomIntro.css while their root says
 * `data-sr-intro="pending"`, so nothing flashes before the entrance starts. When a part has
 * finished it gets `data-sr-shown` and its animation is removed (back to the page's own CSS).
 */
import { useState } from "react";
import gsap from "gsap";
import { CustomEase } from "gsap/CustomEase";
import { centreOutStep, INTRO, rowStart, wallIntro } from "@/lib/showroom/showroomIntro";
import { prefersReducedMotion } from "./useShowroomAnimation";
import { ARC_LENGTH } from "../ShowroomGlow";

export { introStyle } from "@/lib/showroom/showroomIntro";

const EASING = `cubic-bezier(${INTRO.ease.join(", ")})`;

/** INTRO.ease as a GSAP ease (3D wall), made on first use: in the browser only, never while server-rendering. */
let gsapEase: string | null = null;
function wallEase() {
  if (!gsapEase) {
    gsap.registerPlugin(CustomEase);
    const [a, b, c, d] = INTRO.ease;
    CustomEase.create("srIntro", `M0,0 C${a},${b} ${c},${d} 1,1`);
    gsapEase = "srIntro";
  }
  return gsapEase;
}

export type IntroState = "pending" | "done";

/** "pending" until the entrance has played: it plays every time a showroom is opened, unless `skip`. */
export function useIntroState(skip: boolean) {
  return useState<IntroState>(skip ? "done" : "pending");
}

/** Run `fn` at the browser's next idle moment (at most INTRO.idleMaxMs from now); returns a cancel. */
function whenIdle(fn: () => void): () => void {
  if (typeof requestIdleCallback === "function") {
    const id = requestIdleCallback(fn, { timeout: INTRO.idleMaxMs });
    return () => cancelIdleCallback(id);
  }
  const id = setTimeout(fn, 50); // Safari: no idle callback
  return () => clearTimeout(id);
}

type Part = HTMLElement | SVGElement;
const parts = (root: ParentNode, name: string) => Array.from(root.querySelectorAll<Part>(`[data-sr-anim="${name}"]`));

/**
 * One playing entrance. Animations hold their first frame during their delay and their last one
 * when done. Finished parts are handed back to the page in batches (the heading, then each row),
 * so the page restyles a few times rather than once per part. `stop()` (unmount, or React running
 * the effect twice in development) cancels everything without handing anything back.
 */
class Run {
  private anims: Animation[] = [];
  private pending: Promise<unknown>[] = [];
  private batch: { els: Part[]; anims: Animation[] } | null = null;
  stopped = false;

  constructor(root: ParentNode) {
    root.querySelectorAll("[data-sr-shown]").forEach((el) => el.removeAttribute("data-sr-shown"));
  }

  /** Group the plays made inside `fn`: they are handed back together once all have finished. */
  together(fn: () => void) {
    const batch = { els: [] as Part[], anims: [] as Animation[] };
    this.batch = batch;
    fn();
    this.batch = null;
    if (!batch.anims.length) return;
    this.pending.push(
      Promise.all(batch.anims.map((a) => a.finished)).then(
        () => {
          if (this.stopped) return;
          batch.els.forEach((el) => el.setAttribute("data-sr-shown", "")); // no longer hidden by the stylesheet…
          batch.anims.forEach((a) => a.cancel()); // …so dropping the animations leaves everything exactly in place
        },
        () => undefined, // cancelled
      ),
    );
  }

  play(els: Part[], frames: Keyframe[], delay: number, duration: number, easing = EASING) {
    if (!els.length || !this.batch) return;
    const group = els.map((el) =>
      el.animate(frames, { delay: delay * 1000, duration: duration * 1000, easing, fill: "both" }),
    );
    this.anims.push(...group);
    this.batch.els.push(...els);
    this.batch.anims.push(...group);
  }

  /** Resolves when everything started so far (and anything started before it resolves) has finished. */
  async settled(): Promise<void> {
    let n = -1;
    while (n !== this.pending.length) {
      n = this.pending.length;
      await Promise.all(this.pending);
    }
  }

  stop() {
    this.stopped = true;
    this.anims.forEach((a) => a.cancel());
  }
}

/** The arc draws in, then the three heading lines rise into place. */
function playHeading(run: Run, root: ParentNode, reduced: boolean) {
  const lines = parts(root, "arc-line");
  const glow = parts(root, "arc-glow");
  const eyebrow = parts(root, "eyebrow");
  const title = parts(root, "title");
  const subtitle = parts(root, "subtitle");
  const H = INTRO.heading;

  if (reduced) {
    run.play([...lines, ...glow, ...eyebrow, ...title, ...subtitle], [{ opacity: 0 }, { opacity: 1 }], 0, INTRO.reducedFade, "linear");
    return;
  }

  const { start, duration, glowLag } = INTRO.arc;
  // each half of the line draws from its bottom end up to the centre
  run.play(
    lines,
    [
      { opacity: 1, strokeDasharray: `${ARC_LENGTH}`, strokeDashoffset: `${ARC_LENGTH}` },
      { opacity: 1, strokeDasharray: `${ARC_LENGTH}`, strokeDashoffset: "0" },
    ],
    start,
    duration,
  );
  run.play(glow, [{ opacity: 0 }, { opacity: 1 }], start + glowLag, duration);

  // fade + rise run on the compositor; the blur (which Chrome animates on the main thread) is its
  // own animation, so a busy moment can only slow the blur, never the movement
  const rise: Keyframe[] = [
    { opacity: 0, transform: `translateY(${H.risePx}px)` },
    { opacity: 1, transform: "translateY(0)" },
  ];
  const unblur: Keyframe[] = [{ filter: `blur(${H.blurPx}px)` }, { filter: "blur(0px)" }];
  for (const [els, at] of [[eyebrow, H.eyebrowAt], [title, H.titleAt], [subtitle, H.subtitleAt]] as const) {
    run.play(els, unblur, at, H.duration);
  }
  run.play(eyebrow, rise, H.eyebrowAt, H.duration);
  // the eyebrow's letter-spacing settles to its own value (read from the page, not repeated here)
  eyebrow.forEach((el) => {
    const normal = getComputedStyle(el).letterSpacing;
    run.play([el], [{ letterSpacing: H.eyebrowSpacingFrom }, { letterSpacing: normal }], H.eyebrowAt, H.duration);
  });
  run.play(title, rise, H.titleAt, H.duration);
  run.play(subtitle, rise, H.subtitleAt, H.duration);
}

/* ------------------------------------------------------------------ */
/* Laptop / desktop: the 3D wall                                       */

export interface WallSlot {
  row: number;
  column: number;
}

/**
 * The whole entrance on the 3D wall. `keepDrawing(ms)` keeps the on-demand scene drawing while
 * it plays. Returns a stop function that leaves the wall in place (without calling onDone).
 */
export function playWallIntro(opts: {
  root: ParentNode;
  slots: WallSlot[];
  rowCounts: readonly number[];
  keepDrawing: (ms: number) => void;
  onDone: () => void;
}): () => void {
  let stop: (() => void) | null = null;
  const cancel = whenIdle(() => {
    stop = startWallIntro(opts);
  });
  return () => {
    cancel();
    stop?.();
  };
}

function startWallIntro(opts: Parameters<typeof playWallIntro>[0]): () => void {
  const reduced = prefersReducedMotion();
  const I = INTRO.item;
  const ease = wallEase();
  const run = new Run(opts.root);
  wallIntro.hideAll(!reduced);
  run.together(() => playHeading(run, opts.root, reduced));

  const tl = gsap.timeline();
  opts.slots.forEach((s, i) => {
    const it = wallIntro.items[i];
    if (!it) return;
    if (reduced) {
      tl.to(it, { shelf: 1, shoe: 1, label: 1, duration: INTRO.reducedFade, ease: "none" }, 0);
      return;
    }
    const at = rowStart(s.row) + centreOutStep(s.column, opts.rowCounts[s.row] ?? 1) * I.stagger;
    tl.to(it, { shelf: 1, duration: I.shelfDuration, ease }, at)
      .to(it, { shoe: 1, duration: I.shoeDuration, ease }, at + I.shoeDelay)
      .to(it, { label: 1, duration: I.labelDuration, ease }, at + I.labelDelay);
  });
  opts.keepDrawing(tl.duration() * 1000 + 300);

  const wallDone = new Promise<void>((resolve) => tl.eventCallback("onComplete", () => resolve()));
  void Promise.all([wallDone, run.settled()]).then(() => {
    if (run.stopped) return;
    wallIntro.showAll();
    opts.keepDrawing(400);
    opts.onDone();
  });

  return () => {
    run.stop();
    tl.kill();
    wallIntro.showAll();
    opts.keepDrawing(400);
  };
}

/* ------------------------------------------------------------------ */
/* Phones / tablets: the grid                                          */

/** One grid cell's entrance, starting `delay` seconds from now. */
function playCell(run: Run, cell: ParentNode, reduced: boolean, delay: number) {
  const I = INTRO.item;
  const shelf = parts(cell, "shelf");
  const shoe = parts(cell, "shoe");
  const echo = parts(cell, "echo"); // the shoe's reflections on the glass appear with it
  const label = parts(cell, "label");
  if (reduced) {
    run.play([...shelf, ...shoe, ...echo, ...label], [{ opacity: 0 }, { opacity: 1 }], delay, INTRO.reducedFade, "linear");
    return;
  }
  run.play(shelf, [{ opacity: 0, transform: `scaleX(${I.shelfScaleFrom})` }, { opacity: 1, transform: "scaleX(1)" }], delay, I.shelfDuration);
  run.play(shoe, [{ opacity: 0, transform: `translateY(${-I.shoeDropPx}px)` }, { opacity: 1, transform: "translateY(0)" }], delay + I.shoeDelay, I.shoeDuration);
  run.play(echo, [{ opacity: 0 }, { opacity: 1 }], delay + I.shoeDelay, I.shoeDuration);
  run.play(label, [{ opacity: 0, transform: `translateY(${I.labelRisePx}px)` }, { opacity: 1, transform: "translateY(0)" }], delay + I.labelDelay, I.labelDuration);
}

/**
 * Heading and arc first; then each row of the grid, in order, once it is on screen. Rows on
 * screen at load follow the wall's schedule (row 1 at 1.5 s, …); rows scrolled to later start
 * as they appear. Returns a stop function.
 */
export function playGridIntro(opts: {
  root: ParentNode;
  scroller: Element | null;
  cells: HTMLElement[];
  columns: number;
  onDone: () => void;
}): () => void {
  let stop: (() => void) | null = null;
  const cancel = whenIdle(() => {
    stop = startGridIntro(opts);
  });
  return () => {
    cancel();
    stop?.();
  };
}

function startGridIntro(opts: Parameters<typeof playGridIntro>[0]): () => void {
  const reduced = prefersReducedMotion();
  const t0 = performance.now();
  const run = new Run(opts.root);
  run.together(() => playHeading(run, opts.root, reduced));

  const rows: HTMLElement[][] = [];
  opts.cells.forEach((cell, i) => {
    (rows[Math.floor(i / opts.columns)] ??= []).push(cell);
  });

  let next = 0; // rows start strictly in order
  let lastStart = -Infinity;
  let firstBatch = true;
  let waiting = 0; // rows scheduled but not started yet
  const timers: ReturnType<typeof setTimeout>[] = [];
  const finishIfAll = () => {
    if (next >= rows.length && waiting === 0) void run.settled().then(() => !run.stopped && opts.onDone());
  };
  const start = (upTo: number) => {
    const now = (performance.now() - t0) / 1000;
    for (; next <= upTo && next < rows.length; next++) {
      const row = rows[next];
      let at: number;
      if (reduced) at = now;
      else if (firstBatch) at = Math.max(now, rowStart(next)); // on screen at load: the wall's schedule
      else at = Math.max(now, rowStart(0), lastStart + INTRO.rows.scrollGap);
      lastStart = at;
      // a row's animations are created when it starts (until then the stylesheet keeps it hidden):
      // fewer live animations keeps every frame cheap while the arc and heading play
      const begin = () => {
        run.together(() =>
          row.forEach((cell, column) => {
            const step = reduced ? 0 : centreOutStep(column, row.length);
            playCell(run, cell, reduced, step * INTRO.item.stagger);
          }),
        );
        waiting--;
        finishIfAll();
      };
      waiting++;
      if (at - now <= 0.01) begin();
      else timers.push(setTimeout(begin, (at - now) * 1000));
    }
    if (next >= rows.length) observer?.disconnect();
    finishIfAll(); // rows that began straight away above
  };

  let observer: IntersectionObserver | null = null;
  if (reduced || typeof IntersectionObserver === "undefined") start(rows.length - 1);
  else {
    observer = new IntersectionObserver(
      (entries) => {
        let last = -1;
        entries.forEach((e) => {
          if (e.isIntersecting) last = Math.max(last, Math.floor(opts.cells.indexOf(e.target as HTMLElement) / opts.columns));
        });
        if (last >= 0) start(last);
        firstBatch = false;
      },
      { root: opts.scroller, threshold: 0.15 },
    );
    opts.cells.forEach((cell) => observer!.observe(cell));
  }

  return () => {
    observer?.disconnect();
    timers.forEach(clearTimeout);
    run.stop();
  };
}
