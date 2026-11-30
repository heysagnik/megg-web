/**
 * GSAP choreography for the phone/tablet showroom.
 *
 * The category transformation moves ONE "flyer" image between two on-screen rects (FLIP: measure
 * the first and last positions, then animate transforms only). The real images at both ends are
 * hidden while the flyer is in the air, so the shoe reads as a single physical object that
 * moves and changes size: zoomed shelf → category rail slot, and back.
 *
 * Each function returns the timeline so the caller can finish or kill it (e.g. on rapid back taps).
 */
import gsap from "gsap";

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const speed = () => (prefersReducedMotion() ? 0.01 : 1);

/** Duration of the shoe's flight between the zoomed shelf and its slot in the top strip (s). */
const FLIGHT = 1.0;

/** Showroom wall colour, and the category page's own colour. The page is tinted to the wall colour
 *  while the wall dissolves into / out of it, so dark shelves never cross-fade over white (which
 *  left a grey, ghosted double image) — then the page itself lightens to white. */
const WALL = "#262624";
const PAGE = "#ffffff";

/** Place the flyer exactly over `to`, then return the transform that makes it look like `from`. */
function flipVars(flyer: HTMLElement, from: DOMRect, to: DOMRect) {
  Object.assign(flyer.style, {
    left: `${to.left}px`,
    top: `${to.top}px`,
    width: `${to.width}px`,
    height: `${to.height}px`,
    display: "block",
  });
  return {
    x: from.left - to.left,
    y: from.top - to.top,
    scaleX: from.width / to.width,
    scaleY: from.height / to.height,
  };
}

interface Common {
  /** null for placeholder categories (no product image to fly) */
  flyer: HTMLImageElement | null;
  from: DOMRect | null;
  to: DOMRect | null;
  onComplete: () => void;
}

const hasFlight = (o: Common): o is Common & { flyer: HTMLImageElement; from: DOMRect; to: DOMRect } =>
  !!(o.flyer && o.from && o.to);

interface Transform extends Common {
  backdrop: HTMLElement;
  /** the shelf the shoe leaves (phone); null when the shelf is in the 3D scene (desktop) */
  slab: HTMLElement | null;
  heroUi: HTMLElement[];
  /** Rail items other than the selected one, ordered by distance from it (closest first) */
  railItems: { el: HTMLElement; side: -1 | 1 }[];
  activeMarker: HTMLElement | null;
  productArea: HTMLElement;
  /** The category page itself: its background colour is animated between the wall's dark grey and white */
  page?: HTMLElement | null;
  railLabels: HTMLElement[];
}

/**
 * THE category transformation (brief §5C).
 *  1. large shoe scales down          2. moves up toward the top of the screen
 *  3. the other categories enter       4. all categories settle into the horizontal row
 *  5. the selected shoe lands in its slot and stays highlighted
 *  6. the product area slides in      7. (caller) rail becomes interactive
 * Position, scale, opacity and rotation are coordinated on one timeline; reversible via
 * animateCategoryToHero.
 */
export function animateHeroToCategory(o: Transform) {
  const k = speed();
  const tl = gsap.timeline({ onComplete: o.onComplete, defaults: { overwrite: "auto" } });

  if (hasFlight(o)) {
    const hero = flipVars(o.flyer, o.from, o.to);
    // One continuous flight along a gentle arc: the shoe shrinks early, drifts sideways evenly,
    // and rises with growing speed — so it visibly travels into its slot instead of jumping.
    const T = FLIGHT * k;
    tl.set(o.flyer, { immediateRender: true, transformOrigin: "0 0", ...hero, rotation: 0 }, 0)
      .to(o.flyer, { scaleX: 1, scaleY: 1, duration: T, ease: "power2.out" }, 0.05 * k)
      .to(o.flyer, { x: 0, duration: T, ease: "sine.inOut" }, 0.05 * k)
      .to(o.flyer, { y: 0, duration: T, ease: "power2.inOut" }, 0.05 * k)
      .to(o.flyer, { rotation: -6, duration: T * 0.45, ease: "sine.out" }, 0.05 * k)
      .to(o.flyer, { rotation: 0, duration: T * 0.55, ease: "sine.inOut" }, 0.05 * k + T * 0.45);
  }

  tl.set(o.railItems.map((r) => r.el), { immediateRender: true, opacity: 0 }, 0)
    .set(o.productArea, { immediateRender: true, opacity: 0, y: 28 }, 0)
    .set(o.railLabels, { immediateRender: true, opacity: 0 }, 0);
  if (o.activeMarker) tl.set(o.activeMarker, { immediateRender: true, opacity: 0, scaleX: 0.3 }, 0);

  // Hero chrome leaves first
  tl.to(o.heroUi, { opacity: 0, y: -8, duration: 0.2 * k, ease: "power1.in" }, 0)
    .to(o.slab ?? [], { opacity: 0, scale: 0.6, y: -30, duration: 0.45 * k, ease: "power2.in" }, 0.05 * k)
    // Backdrop dissolves into the category page
    .to(o.backdrop, { opacity: 0, duration: 0.5 * k, ease: "power2.inOut" }, 0.3 * k);

  // STEP 3/4 — the other categories enter from their side, closest first
  o.railItems.forEach((r, i) => {
    tl.fromTo(
      r.el,
      { opacity: 0, x: r.side * 36, y: 18, scale: 0.6, rotation: r.side * 7 },
      { opacity: 1, x: 0, y: 0, scale: 1, rotation: 0, duration: 0.5 * k, ease: "back.out(1.5)" },
      (0.5 + i * 0.035) * k,
    );
  });
  if (o.page) {
    tl.set(o.page, { immediateRender: true, "--color-sr-wall": WALL }, 0).to(
      o.page,
      { "--color-sr-wall": PAGE, duration: 0.6 * k, ease: "power1.inOut" },
      1.0 * k, // once the shoe has landed in the strip
    );
  }
  tl.to(o.railLabels, { opacity: 1, duration: 0.3 * k, stagger: 0.015 * k }, 0.8 * k);
  if (o.activeMarker) tl.to(o.activeMarker, { opacity: 1, scaleX: 1, duration: 0.35 * k, ease: "power2.out" }, 0.95 * k);
  // STEP 6 — products slide in
  tl.to(o.productArea, { opacity: 1, y: 0, duration: 0.5 * k, ease: "power3.out" }, 0.9 * k);
  return tl;
}

/** Reverse: the rail slot grows back into the hero; other categories leave; products drop away. */
export function animateCategoryToHero(o: Transform) {
  const k = speed();
  const tl = gsap.timeline({ onComplete: o.onComplete, defaults: { overwrite: "auto" } });
  if (hasFlight(o)) {
    // here `from` = rail slot rect, `to` = hero rect — the same arc, played the other way
    const start = flipVars(o.flyer, o.from, o.to);
    const T = FLIGHT * k;
    const at = 0.2 * k;
    tl.set(o.flyer, { immediateRender: true, transformOrigin: "0 0", ...start, rotation: 0 }, 0)
      .to(o.flyer, { scaleX: 1, scaleY: 1, duration: T, ease: "power2.in" }, at)
      .to(o.flyer, { x: 0, duration: T, ease: "sine.inOut" }, at)
      .to(o.flyer, { y: 0, duration: T, ease: "power2.inOut" }, at)
      .to(o.flyer, { rotation: -6, duration: T * 0.55, ease: "sine.inOut" }, at)
      .to(o.flyer, { rotation: 0, duration: T * 0.45, ease: "sine.in" }, at + T * 0.55);
  }

  tl.set(o.backdrop, { immediateRender: true, opacity: 0 }, 0)
    .set(o.slab ?? [], { immediateRender: true, opacity: 0, scale: 0.6, y: -30 }, 0)
    .set(o.heroUi, { immediateRender: true, opacity: 0, y: -8 }, 0);

  tl.to(o.productArea, { opacity: 0, y: 28, duration: 0.3 * k, ease: "power2.in" }, 0)
    .to(o.railLabels, { opacity: 0, duration: 0.2 * k }, 0);
  if (o.activeMarker) tl.to(o.activeMarker, { opacity: 0, duration: 0.2 * k }, 0);
  [...o.railItems].reverse().forEach((r, i) => {
    tl.to(r.el, { opacity: 0, x: r.side * 36, y: 18, scale: 0.6, rotation: r.side * 7, duration: 0.35 * k, ease: "power2.in" }, (0.05 + i * 0.02) * k);
  });
  const wallIn = o.page ? 0.4 : 0.15;
  if (o.page) tl.to(o.page, { "--color-sr-wall": WALL, duration: 0.45 * k, ease: "power1.inOut" }, 0);
  tl.to(o.backdrop, { opacity: 1, duration: 0.45 * k, ease: "power2.inOut" }, wallIn * k)
    .to(o.slab ?? [], { opacity: 1, scale: 1, y: 0, duration: 0.5 * k, ease: "power3.out" }, 0.45 * k)
    .to(o.heroUi, { opacity: 1, y: 0, duration: 0.35 * k, stagger: 0.05 * k, ease: "power2.out" }, 0.75 * k);
  return tl;
}

/** Switching category inside the rail: products leave toward the old side, enter from the new. */
export function animateProductSwap(area: HTMLElement, direction: 1 | -1, swap: () => void) {
  const k = speed();
  const tl = gsap.timeline();
  tl.to(area, { opacity: 0, x: -24 * direction, duration: 0.18 * k, ease: "power1.in" })
    .add(swap)
    .fromTo(area, { opacity: 0, x: 24 * direction }, { opacity: 1, x: 0, duration: 0.32 * k, ease: "power3.out" });
  return tl;
}
