"use client";

/**
 * Phone & tablet showroom (brief §5). A dedicated layout — not a shrunken desktop — rendered with
 * DOM + CSS so phones never download the WebGL bundle.
 *
 *   grid ──tap──▶ zoom ──EXPLORE──▶ category (rail + products) ──tap product──▶ sheet
 *        ◀─back──  ⇅⇆  ◀───back────
 *
 * Inside Megg the showroom is a layer fixed below the site header; the category page it opens is
 * the normal page underneath (strip + Megg's own product listing). The layer dissolves to reveal
 * that page, then hides; Back brings it in again.
 *
 * zoom: like the desktop camera, the wall of shelves itself zooms in on the tapped shelf; the
 * neighbouring shelves stay visible, dimmed, at the edges. Swiping (or tapping a neighbour / a dot)
 * glides the zoomed view to the next shelf left, right, up or down.
 *
 * Every step pushes a browser-history entry, so the phone's own Back button / back-swipe steps
 * back through the showroom instead of leaving the page. All on-screen Back buttons simply call
 * history.back(), keeping one code path for both.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { categories } from "@/lib/showroom/catalog";
import { pushStep, replaceStep } from "@/lib/showroom/history";
import {
  animateCategoryToHero,
  animateHeroToCategory,
  animateProductSwap,
  prefersReducedMotion,
} from "@/components/showroom/hooks/useShowroomAnimation";
import { DisplayStage, stageGeometry } from "./mobile/DisplayStage";
import { ShowroomGlow } from "./ShowroomGlow";
import { ShowroomHeading } from "./ShowroomHeading";
import { ZoomOverlay, type ZoomOverlayHandle } from "./mobile/ZoomOverlay";
import type { CategoryNavigationHandle } from "./CategoryNavigation";
import { CategoryBrowser } from "./CategoryBrowser";
import { INTRO } from "@/lib/showroom/showroomIntro";
import { introStyle, playGridIntro, useIntroState } from "./hooks/useShowroomIntro";

type Phase = "grid" | "zoom" | "category";
type Dir = "left" | "right" | "up" | "down";

/** Zoomed shelf width as a fraction of the screen width, and its max share of the screen height. */
const ZOOM_WIDTH = 0.86;
const ZOOM_MAX_HEIGHT = 0.46;
/** Vertical position of the zoomed shelf's centre (fraction of the space below the site header). */
const ZOOM_CENTRE_Y = 0.5;
/** Height of the site header above the showroom layer. */
const headerHeight = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height")) || 52;
/** Swipe distance (px) that moves to the next shelf; drag lean factor while swiping. */
const SWIPE = 50;
const LEAN = 0.25;

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

/** Make sure the full-size image is decoded before it's shown large, so it never pops in. */
async function preload(src: string | undefined) {
  if (!src) return;
  const img = new Image();
  img.src = src;
  await Promise.race([img.decode().catch(() => undefined), new Promise((r) => setTimeout(r, 300))]);
}

interface Layout {
  /** grid's untransformed top-left on screen */
  gx: number;
  gy: number;
  /** each shelf's centre and width in grid coordinates */
  cells: { cx: number; cy: number; w: number; h: number }[];
}

interface Props {
  /** shelves per row; undefined while the screen size isn't known yet (server render): CSS decides */
  columns?: 2 | 3;
  /** server render before the screen size is known: hide on laptop/desktop, which get the 3D wall */
  desktopHidden?: boolean;
  /** Deep link (URL already names a shelf's subcategories): open straight on that shelf's category page. */
  initialShelf?: number | null;
}

export function MobileShowroom({ columns: columnsProp, desktopHidden = false, initialShelf = null }: Props) {
  // Gestures only run once the screen size is known; until then fall back to what CSS shows
  const columns = columnsProp ?? (typeof window !== "undefined" && window.innerWidth >= 768 ? 3 : 2);
  const deepLinked = initialShelf !== null;
  const [active, setActive] = useState(initialShelf ?? 0);
  /** strip highlight: moves the instant a shoe is tapped (products follow after their fade-out) */
  const [railActive, setRailActive] = useState(initialShelf ?? 0);
  const [phaseState, setPhaseState] = useState<Phase>(deepLinked ? "category" : "grid");
  const [zoomUi, setZoomUi] = useState(false); // ZoomOverlay mounted
  const [categoryMounted, setCategoryMounted] = useState(deepLinked);
  /** the showroom layer is hidden while the category page is on screen */
  const [shellHidden, setShellHidden] = useState(deepLinked);
  const [hiddenCell, setHiddenCell] = useState<number | null>(null);
  const [railHidden, setRailHidden] = useState<number | null>(null);
  const [pressed, setPressed] = useState<number | null>(null);
  const [sharp, setSharp] = useState<number | null>(null); // cell showing the full-size image
  const [swapping, setSwapping] = useState(false);

  const phase = useRef<Phase>(deepLinked ? "category" : "grid");
  const activeRef = useRef(initialShelf ?? 0);
  const busy = useRef(false);
  const tl = useRef<gsap.core.Timeline | gsap.core.Tween | null>(null);
  /** the category page has its own history entry (false when it was opened by a deep link) */
  const ownsCategoryEntry = useRef(false);
  const historySeeded = useRef(false);
  const layout = useRef<Layout | null>(null);
  const pose = useRef({ x: 0, y: 0, scale: 1 });

  const shell = useRef<HTMLDivElement>(null);
  /** all twelve shoe photos are decoded: they appear together (never one by one) */
  const [shoesIn, setShoesIn] = useState(false);
  useEffect(() => {
    let live = true;
    const urls = categories.map((c) => stageGeometry(c)?.thumb).filter((u): u is string => !!u);
    const decoded = urls.map((src) => {
      const img = new Image();
      img.src = src; // same request as the <img> on the wall: served once, from cache
      return img.decode().catch(() => {});
    });
    // never hold the shelves empty for long on a slow connection: show what's there after 1.5 s
    const cap = new Promise((r) => setTimeout(r, INTRO.preloadMaxMs));
    void Promise.race([Promise.all(decoded), cap]).then(() => live && setShoesIn(true));
    return () => {
      live = false;
    };
  }, []);

  /* ---------- Entrance (every time the showroom opens): heading, then the grid row by row as it comes into view ---------- */
  const [intro, setIntro] = useIntroState(deepLinked);
  useEffect(() => {
    // waits for the shoe photos, and for the screen size (a laptop swaps this layout out first)
    if (intro !== "pending" || !shoesIn || desktopHidden || !shell.current) return;
    return playGridIntro({
      root: shell.current,
      scroller: shell.current,
      cells: cells.current.filter((c): c is HTMLButtonElement => !!c),
      columns,
      onDone: () => setIntro("done"),
    });
  }, [intro, shoesIn, desktopHidden, columns, setIntro]);
  const grid = useRef<HTMLElement>(null);
  const cells = useRef<(HTMLButtonElement | null)[]>([]);
  const header = useRef<HTMLElement>(null);
  const cellStages = useRef<(HTMLDivElement | null)[]>([]);
  const cellShoes = useRef<(HTMLImageElement | null)[]>([]);
  const zoom = useRef<ZoomOverlayHandle>(null);
  const nav = useRef<CategoryNavigationHandle>(null);
  const categoryRoot = useRef<HTMLDivElement>(null);
  const productArea = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLImageElement>(null);

  /** A Back press that arrived mid-animation; run when the animation settles. */
  const pendingBack = useRef<(() => void) | null>(null);
  /** End of every animation: unlock, then honour a queued Back. */
  const settle = () => {
    busy.current = false;
    const next = pendingBack.current;
    pendingBack.current = null;
    if (next) requestAnimationFrame(next);
  };
  /** Show / hide the showroom layer over the category page. Set synchronously — waiting for a
   *  React render left a frame where the wrong layer was on screen. */
  const showShell = (on: boolean) => {
    if (shell.current) shell.current.style.visibility = on ? "visible" : "hidden";
    setShellHidden(!on);
  };

  const setPhase = (p: Phase) => {
    phase.current = p;
    setPhaseState(p);
  };
  const hideFlyer = () => {
    if (flyer.current) flyer.current.style.display = "none";
  };
  const setFlyerSrc = (i: number) => {
    const g = stageGeometry(categories[i]);
    if (flyer.current && g) flyer.current.src = g.src;
    return g?.src;
  };

  // The page underneath doesn't scroll while the showroom layer is up (the layer scrolls itself)
  const locked = !shellHidden;
  useEffect(() => {
    document.documentElement.style.overflow = locked ? "hidden" : "";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [locked]);

  /* ---------------- zoom geometry ---------------- */

  /** Measure the grid untransformed (call only while it has no transform). */
  const measure = () => {
    const g = grid.current!;
    const gr = g.getBoundingClientRect();
    layout.current = {
      gx: gr.left,
      gy: gr.top,
      cells: cellStages.current.map((el) => {
        const r = el!.getBoundingClientRect();
        return { cx: r.left - gr.left + r.width / 2, cy: r.top - gr.top + r.height / 2, w: r.width, h: r.height };
      }),
    };
  };

  /** Grid transform that centres shelf i on screen at zoom size. */
  const poseFor = (i: number) => {
    const L = layout.current!;
    const c = L.cells[i];
    const vw = window.innerWidth;
    const top = headerHeight();
    const vh = window.innerHeight - top;
    const scale = Math.min((vw * ZOOM_WIDTH) / c.w, (vh * ZOOM_MAX_HEIGHT) / c.h);
    return { scale, x: vw / 2 - L.gx - scale * c.cx, y: top + vh * ZOOM_CENTRE_Y - L.gy - scale * c.cy };
  };

  const neighbour = (i: number, dir: Dir): number | null => {
    const n = categories.length;
    const j = dir === "left" ? i - 1 : dir === "right" ? i + 1 : dir === "up" ? i - columns : i + columns;
    return j >= 0 && j < n ? j : null;
  };

  /* ---------------- grid → zoom ---------------- */
  const openZoom = useCallback(async (i: number) => {
    if (busy.current || phase.current !== "grid") return;
    busy.current = true;
    activeRef.current = i;
    setActive(i);
    pushStep("zoom");
    measure();
    const sharpReady = preload(stageGeometry(categories[i])?.src); // loads while the wall zooms
    setZoomUi(true);
    setPhase("zoom");
    await nextFrame();
    const k = prefersReducedMotion() ? 0.01 : 1;
    const p = poseFor(i);
    pose.current = p;
    const z = zoom.current;
    const ui = z?.ui ?? [];
    gsap.set(ui, { opacity: 0, y: 12 });
    tl.current = gsap
      .timeline({
        onComplete: () => {
          void sharpReady.then(() => setSharp(activeRef.current));
          settle();
        },
      })
      .set(grid.current, { transformOrigin: "0 0" }, 0)
      .to(grid.current, { ...p, duration: 0.95 * k, ease: "power2.inOut" }, 0)
      .to(header.current, { opacity: 0, duration: 0.35 * k, ease: "power1.out" }, 0)
      .to(z?.root ?? [], { opacity: 1, duration: 0.45 * k, ease: "power1.out" }, 0.4 * k)
      .to(ui, { opacity: 1, y: 0, duration: 0.45 * k, stagger: 0.06 * k, ease: "power2.out" }, 0.5 * k);
  }, []);

  /* ---------------- zoom → grid ---------------- */
  const closeZoom = useCallback(() => {
    busy.current = true;
    const k = prefersReducedMotion() ? 0.01 : 1;
    const z = zoom.current;
    setPhase("grid"); // un-dims the other shelves as the wall pulls back
    tl.current = gsap
      .timeline({
        onComplete: () => {
          gsap.set(grid.current, { clearProps: "transform" });
          gsap.set(header.current, { clearProps: "opacity" });
          pose.current = { x: 0, y: 0, scale: 1 };
          setZoomUi(false);
          setSharp(null);
          settle();
        },
      })
      .to(z?.root ?? [], { opacity: 0, duration: 0.3 * k, ease: "power1.in" }, 0)
      .to(grid.current, { x: 0, y: 0, scale: 1, duration: 0.95 * k, ease: "power2.inOut" }, 0.05 * k)
      .to(header.current, { opacity: 1, duration: 0.5 * k, ease: "power1.out" }, 0.5 * k);
  }, []);

  /* ---------------- glide to a neighbouring shelf while zoomed ---------------- */
  const glideTo = useCallback(async (j: number) => {
    const i = activeRef.current;
    if (busy.current || phase.current !== "zoom" || j === i) return;
    busy.current = true;
    activeRef.current = j;
    setActive(j);
    setSwapping(true);
    void preload(stageGeometry(categories[j])?.src).then(() => setSharp(j));
    const p = poseFor(j);
    pose.current = p;
    const k = prefersReducedMotion() ? 0.01 : 1;
    window.setTimeout(() => setSwapping(false), 300 * k);
    tl.current = gsap.to(grid.current, {
      x: p.x,
      y: p.y,
      duration: 0.65 * k,
      ease: "power2.inOut",
      onComplete: settle,
    });
  }, []);

  /* ---------------- swipe / tap handling while zoomed ---------------- */
  const gesture = useRef<{ x: number; y: number; id: number; moved: boolean } | null>(null);
  const onZoomDown = (e: React.PointerEvent) => {
    if (busy.current) return;
    gesture.current = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const onZoomMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || busy.current) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.hypot(dx, dy) > 8) g.moved = true;
    // the wall follows the finger a little before it commits
    gsap.set(grid.current, { x: pose.current.x + dx * LEAN, y: pose.current.y + dy * LEAN });
  };
  const onZoomUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    if (!g || busy.current) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    let target: number | null = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) >= SWIPE) {
      // swipe left brings the shelf on the right into view
      const dir: Dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? "right" : "left") : dy < 0 ? "down" : "up";
      target = neighbour(activeRef.current, dir);
    } else if (!g.moved) {
      // a tap on a neighbouring shelf glides to it
      const hit = cellStages.current.findIndex((el) => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      });
      if (hit >= 0 && hit !== activeRef.current) target = hit;
      else if (hit === activeRef.current) {
        // a tap on the zoomed shoe itself opens its products, same as EXPLORE
        gsap.set(grid.current, { x: pose.current.x, y: pose.current.y });
        void openCategory();
        return;
      }
    }
    if (target !== null) void glideTo(target);
    else gsap.to(grid.current, { x: pose.current.x, y: pose.current.y, duration: 0.35, ease: "power2.out" });
  };

  /** Collect the rail items around the active one, closest first, for the staggered entrance. */
  const railParts = (i: number) => {
    const n = nav.current!;
    const items = categories
      .map((_, j) => j)
      .filter((j) => j !== i)
      .sort((a, b) => Math.abs(a - i) - Math.abs(b - i))
      .map((j) => ({ el: n.item(j)!, side: (j < i ? -1 : 1) as -1 | 1 }))
      .filter((r) => r.el);
    return { items, labels: n.labels(), marker: n.marker() };
  };

  /* ---------------- zoom → category (the transformation) ---------------- */
  const openCategory = useCallback(async () => {
    if (busy.current || phase.current !== "zoom") return;
    busy.current = true;
    const i = activeRef.current;
    pushStep("category", categories[i]); // before the listing mounts: it reads its filters from the URL
    ownsCategoryEntry.current = true;
    setRailActive(i);
    setRailHidden(i);
    setCategoryMounted(true);
    await nextFrame();
    const root = categoryRoot.current;
    const stage = cellStages.current[i];
    if (!nav.current || !root || !productArea.current || !stage || !grid.current) return;
    nav.current.centre(i, true);
    window.scrollTo(0, 0);
    await nextFrame();
    const src = setFlyerSrc(i);
    await flyer.current?.decode().catch(() => undefined); // never fly an image that hasn't painted yet
    await nav.current.shoe(i)?.decode().catch(() => undefined); // its landing spot must have its real size
    const from = cellShoes.current[i]?.getBoundingClientRect() ?? null;
    const to = nav.current.shoe(i)?.getBoundingClientRect() ?? null;
    const parts = railParts(i);
    // Swap the real shoe for the flying copy BEFORE the flight starts: the copy sits exactly on top of
    // it, then React hides the real one (and its reflections). Doing that re-render as the flight began
    // stalled phones for a few frames, so the shoe seemed to vanish and reappear in the strip.
    if (src && from && flyer.current) {
      gsap.set(flyer.current, { clearProps: "transform" });
      Object.assign(flyer.current.style, {
        left: `${from.left}px`,
        top: `${from.top}px`,
        width: `${from.width}px`,
        height: `${from.height}px`,
        display: "block",
      });
    }
    setHiddenCell(i);
    await nextFrame();
    tl.current = animateHeroToCategory({
      flyer: src ? flyer.current : null,
      from,
      to,
      backdrop: shell.current ?? grid.current, // the zoomed wall dissolves into the category page
      slab: null, // like desktop: the shelf stays put (still lit) and fades with the room as the shoe lifts off
      heroUi: zoom.current?.root ? [zoom.current.root] : [],
      railItems: parts.items,
      railLabels: parts.labels,
      activeMarker: parts.marker,
      productArea: productArea.current,
      page: categoryRoot.current,
      onComplete: () => {
        // Hide the layer FIRST, then reset the wall inside it (resetting while it's still on
        // screen flashed the whole un-zoomed grid over the page for a frame)
        showShell(false);
        gsap.set(shell.current, { clearProps: "opacity" });
        gsap.set(productArea.current, { clearProps: "transform" }); // a transform would trap the listing's fixed filter bar
        gsap.set(grid.current, { clearProps: "transform,opacity" });
        gsap.set(stage, { clearProps: "transform,opacity" });
        gsap.set(header.current, { clearProps: "opacity" });
        pose.current = { x: 0, y: 0, scale: 1 };
        setHiddenCell(null);
        setRailHidden(null);
        setZoomUi(false);
        setSharp(null);
        requestAnimationFrame(hideFlyer);
        setPhase("category");
        settle();
      },
    });
    root.style.visibility = "visible";
  }, []);

  /* ---------------- category → zoom (reverse) ---------------- */
  const closeCategory = useCallback(async () => {
    busy.current = true;
    const i = activeRef.current;
    nav.current?.centre(i, true);
    // Get the flying image ready first, while the category page is still fully in view
    const src = setFlyerSrc(i);
    await preload(src);
    await flyer.current?.decode().catch(() => undefined);
    // Rebuild the zoomed wall under the page — fully transparent BEFORE it's raised above it
    measure();
    const p = poseFor(i);
    pose.current = p;
    gsap.set(grid.current, { transformOrigin: "0 0", ...p });
    gsap.set(header.current, { opacity: 0 });
    // the layer comes back fully transparent, above the page
    gsap.set(shell.current, { opacity: 0 });
    showShell(true);
    setSharp(i);
    setHiddenCell(i);
    setZoomUi(true); // overlay mounts at opacity 0
    setPhase("zoom");
    await nextFrame();
    const stage = cellStages.current[i];
    if (!nav.current || !productArea.current || !stage || !grid.current) return;
    const from = nav.current.shoe(i)?.getBoundingClientRect() ?? null;
    const to = cellShoes.current[i]?.getBoundingClientRect() ?? null;
    const parts = railParts(i);
    if (src && from && flyer.current) {
      gsap.set(flyer.current, { clearProps: "transform" });
      Object.assign(flyer.current.style, {
        left: `${from.left}px`,
        top: `${from.top}px`,
        width: `${from.width}px`,
        height: `${from.height}px`,
        display: "block",
      });
    }
    setRailHidden(i);
    await nextFrame();
    const overlay = zoom.current?.root;
    if (overlay) gsap.set(overlay, { opacity: 0 });
    tl.current = animateCategoryToHero({
      flyer: src ? flyer.current : null,
      from,
      to,
      backdrop: shell.current ?? grid.current,
      slab: null, // like desktop: the shelf stays put (still lit) and fades with the room as the shoe lifts off
      heroUi: overlay ? [overlay] : [],
      railItems: parts.items,
      railLabels: parts.labels,
      activeMarker: parts.marker,
      productArea: productArea.current,
      page: categoryRoot.current,
      onComplete: () => {
        setCategoryMounted(false);
        window.scrollTo(0, 0);
        ownsCategoryEntry.current = false;
        setRailHidden(null);
        setHiddenCell(null);
        requestAnimationFrame(hideFlyer);
        settle();
      },
    });
  }, []);

  /* ---------------- browse categories in the rail ---------------- */
  const switchCategory = useCallback((j: number) => {
    const i = activeRef.current;
    if (busy.current || j === i || !productArea.current) return;
    activeRef.current = j;
    setRailActive(j);
    const area = productArea.current;
    animateProductSwap(area, j > i ? 1 : -1, () => {
      replaceStep("category", categories[j]); // the new shelf's listing reads its filters from the URL
      setActive(j);
    }).eventCallback("onComplete", () => {
      gsap.set(area, { clearProps: "transform" });
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  /* ---------------- browser back ⇄ showroom steps ---------------- */
  useEffect(() => {
    const onPop = () => {
      const handle = () => {
        if (phase.current === "category") void closeCategory();
        else if (phase.current === "zoom") closeZoom();
      };
      if (busy.current) pendingBack.current = handle; // let the running animation finish, then step back
      else handle();
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [closeCategory, closeZoom]);

  useEffect(() => {
    // If a phone stalls for a moment, GSAP would normally skip ahead to catch up — the shoe would jump
    // from its shelf to halfway up the screen. On the touch showroom, treat any gap over 100 ms as one
    // frame instead, so every part of a flight is drawn, just slightly later. (Desktop keeps the default.)
    gsap.ticker.lagSmoothing(100, 16);
    return () => {
      tl.current?.kill();
      gsap.ticker.lagSmoothing(500, 33);
    };
  }, []);

  // Deep link: give the browser's Back somewhere to go inside the showroom (wall ← zoomed shelf ← page)
  useEffect(() => {
    // (not while server-rendered for an unknown screen: a laptop swaps this layout out first)
    if (initialShelf === null || desktopHidden || historySeeded.current) return;
    historySeeded.current = true; // once, even when React runs effects twice in development
    replaceStep("wall");
    pushStep("zoom");
    pushStep("category", categories[initialShelf]);
    ownsCategoryEntry.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [desktopHidden]);


  const activeCategory = categories[active];
  const zoomed = phaseState === "zoom";

  return (
    <>
      {/* ---------- Showroom layer: fixed below the site header, scrolls by itself ---------- */}
      <div
        ref={shell}
        className={`fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] z-[95] overflow-x-hidden bg-sr-wall text-sr-ink ${
          phaseState === "grid" && !zoomUi ? "overflow-y-auto" : "overflow-y-hidden"
        } ${desktopHidden ? "lg:hidden" : ""}`}
        style={{ ...introStyle, visibility: deepLinked ? "hidden" : undefined, overscrollBehavior: "contain" }}
        data-sr-intro={intro}
        inert={shellHidden}
      >
        <ShowroomGlow />
        <header ref={header} className="relative px-5 pb-2 pt-7 md:pt-10">
          <ShowroomHeading />
        </header>

        <main
          ref={grid}
          // Fill the layer below its title and centre the showcases vertically (tablet has room to
          // spare; on phones the grid is taller than the screen, so this changes nothing there).
          className={`relative grid min-h-[calc(100dvh-var(--header-height,52px)-9rem)] content-center [&_img]:transition-opacity [&_img]:duration-500 [&[data-shoes=wait]_img]:opacity-0 gap-x-4 gap-y-9 px-4 py-8 md:gap-x-6 md:gap-y-14 md:px-8 ${
            columnsProp === undefined ? "grid-cols-2 md:grid-cols-3" : columns === 3 ? "grid-cols-3" : "grid-cols-2"
          }`}
          aria-label="Shoe showroom"
          data-shoes={shoesIn ? "in" : "wait"}
        >
          {categories.map((c, i) => (
            <button
              key={c.slug}
              ref={(el) => {
                cells.current[i] = el;
              }}
              type="button"
              onClick={() => (phase.current === "grid" ? openZoom(i) : undefined)}
              onPointerDown={() => setPressed(i)}
              onPointerUp={() => setPressed(null)}
              onPointerLeave={() => setPressed(null)}
              onPointerCancel={() => setPressed(null)}
              tabIndex={zoomed ? -1 : 0}
              className={`group flex flex-col items-center text-left transition-opacity duration-500 ${
                zoomed && i !== active ? "opacity-20" : "opacity-100"
              } ${zoomed ? "" : "active:scale-[0.97]"}`}
              aria-label={`${c.label}${c.status === "placeholder" ? " — images pending" : ""}`}
            >
              <div
                ref={(el) => {
                  cellStages.current[i] = el;
                }}
                className="w-full"
              >
                <DisplayStage
                  ref={(el) => {
                    cellShoes.current[i] = el;
                  }}
                  category={c}
                  lit={pressed === i || (zoomed && i === active)}
                  hideShoe={hiddenCell === i}
                  quality={sharp === i ? "full" : "thumb"}
                  priority={i < 4}
                  intro
                />
              </div>
              <span
                className={`mt-3.5 block w-full text-center font-sr text-[15px] font-semibold normal-case tracking-[0.01em] text-white/90 transition-opacity duration-300 md:text-[17px] ${
                  zoomed ? "opacity-0" : ""
                }`}
              >
                {/* the entrance moves this inner line, so the zoom fade above keeps working */}
                <span data-sr-anim="label" className="block truncate">
                  {c.label}
                </span>
              </span>
            </button>
          ))}
        </main>

        {/* Swipe surface while zoomed (above the wall, below the controls) */}
        {zoomed && (
          <div
            className="fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] z-[45]"
            style={{ touchAction: "none", overscrollBehavior: "contain" }}
            onPointerDown={onZoomDown}
            onPointerMove={onZoomMove}
            onPointerUp={onZoomUp}
            onPointerCancel={onZoomUp}
            aria-hidden
          />
        )}

        {/* ---------- Zoomed-in controls ---------- */}
        {zoomUi && (
          <ZoomOverlay
            ref={zoom}
            category={activeCategory}
            active={active}
            columns={columns}
            swapping={swapping}
            onExplore={openCategory}
            onJump={(j) => void glideTo(j)}
          />
        )}
      </div>

      {/* ---------- Category page (shoe strip + products), in the normal page flow ---------- */}
      {categoryMounted && (
        <CategoryBrowser
          rootRef={categoryRoot}
          navRef={nav}
          areaRef={productArea}
          active={railActive}
          category={activeCategory}
          hiddenShoe={railHidden}
          initiallyVisible={deepLinked}
          inert={!shellHidden}
          className={desktopHidden ? "lg:hidden" : undefined}
          onSelect={switchCategory}
        />
      )}

      {/* The one image that flies between the zoomed shelf and the category rail (above the layer, below the site header) */}
      <img ref={flyer} alt="" aria-hidden className="pointer-events-none fixed z-[99]" style={{ display: "none" }} />
    </>
  );
}
