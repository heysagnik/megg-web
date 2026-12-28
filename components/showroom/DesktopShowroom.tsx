"use client";

/**
 * Desktop/laptop showroom: the 3D wall plus a minimal DOM overlay (title, wall caption,
 * pan indicator). DOM handles text because it's sharper and more accessible than WebGL text.
 *
 * Inside Megg the wall is a layer fixed below the site header; the category page it opens is the
 * normal page underneath (strip + Megg's own product listing). The layer dissolves to reveal that
 * page, then hides (and the 3D scene stops rendering); Back brings it in again.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { panStore } from "@/lib/showroom/panStore";
import { browsing, hiddenShoe, interactionStore } from "@/lib/showroom/interactionStore";
import { useQualityTier } from "@/components/showroom/hooks/useDeviceTier";
import { usePanControls } from "./ShowroomControls";
import { ShowroomGlow } from "./ShowroomGlow";
import { ShowroomHeading } from "./ShowroomHeading";
import { SelectedShoeView } from "./SelectedShoeView";
import { CategoryBrowser } from "./CategoryBrowser";
import type { CategoryNavigationHandle } from "./CategoryNavigation";
import { stageGeometry } from "./mobile/DisplayStage";
import { activeLayout, categories } from "@/lib/showroom/catalog";
import { computeShelfSlots } from "@/lib/showroom/showroomLayout";
import { wallIntro } from "@/lib/showroom/showroomIntro";
import { introStyle, playWallIntro, useIntroState } from "@/components/showroom/hooks/useShowroomIntro";
import { prefersReducedMotion } from "@/components/showroom/hooks/useShowroomAnimation";
import { pushStep, replaceStep } from "@/lib/showroom/history";
import { projector } from "@/lib/showroom/projector";
import { sceneClock } from "@/lib/showroom/sceneClock";
import { sceneHost } from "@/lib/showroom/sceneHost";
import { animateCategoryToHero, animateHeroToCategory, animateProductSwap } from "@/components/showroom/hooks/useShowroomAnimation";
import gsap from "gsap";

export function DesktopShowroom({ catalogId, initialShelf = null }: { catalogId: string; initialShelf?: number | null }) {
  const deepLinked = initialShelf !== null;
  const stage = useRef<HTMLDivElement>(null);
  const tier = useQualityTier();
  // The 3D scene is built and kept by the site-wide host (often already on the home page)
  useLayoutEffect(() => sceneHost.request(catalogId, tier), [catalogId, tier]);
  const host = useSyncExternalStore(sceneHost.subscribe, sceneHost.getState, sceneHost.getState);
  const ready = host.catalogId === catalogId && host.ready;
  usePanControls(stage);
  const canvasWrap = useRef<HTMLDivElement>(null);
  const focused = useSyncExternalStore(interactionStore.subscribe, interactionStore.getFocused, () => null);

  /* ---------- Entrance (every time the showroom opens; not behind a deep-linked category page) ---------- */
  const [intro, setIntro] = useIntroState(deepLinked);
  /** the scene has drawn its first frame with the wall's items hidden: safe to show the canvas */
  const [armed, setArmed] = useState(intro === "done");
  useLayoutEffect(() => {
    if (intro !== "pending") return;
    // a scene kept from the home page still shows its last frame: hide its items, redraw, then show
    wallIntro.hideAll(!prefersReducedMotion());
    let live = true;
    void sceneClock.rendered().then(() => live && setArmed(true));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (intro !== "pending" || !ready || !armed || !stage.current) return;
    return playWallIntro({
      root: stage.current,
      slots: computeShelfSlots(),
      rowCounts: activeLayout.rows,
      keepDrawing: (ms) => sceneClock.wake(ms),
      onDone: () => setIntro("done"),
    });
  }, [intro, ready, armed, setIntro]);

  // Camera transition progress (no image effects: the wall stays sharp while zooming out)
  const onTransition = useCallback((phase: "in" | "out", p: number) => {
    // Deep link: once the camera has settled on the linked shelf behind the page, stop rendering
    if (phase === "in" && p >= 1 && inCategory.current && stage.current?.style.visibility === "hidden") {
      setScenePaused(true);
    }
  }, []);

  useEffect(() => {
    leaving.current = false; // (development re-runs effects: mounted again)
    return () => {
      leaving.current = true; // this unfocus is the page going away, not a step back
      interactionStore.unfocus();
      document.body.style.cursor = "";
    };
  }, []);

  /* ---------- Explore → category page (shoe flies from the 3D shelf into the top strip) ---------- */
  const [categoryMounted, setCategoryMounted] = useState(deepLinked);
  const [active, setActive] = useState(initialShelf ?? 0);
  /** strip highlight: moves the instant a shoe is tapped (products follow after their fade-out) */
  const [railActive, setRailActive] = useState(initialShelf ?? 0);
  const [railHidden, setRailHidden] = useState<number | null>(null);
  /** The 3D wall stops rendering while the category page is on screen instead (frees the browser for the page) */
  // (deep link: it keeps rendering until the camera has settled on the linked shelf — see onTransition)
  const [scenePaused, setScenePaused] = useState(false);
  /** Open/close transitions: draw every frame (the page layer animates over the canvas) */
  const [sceneLive, setSceneLive] = useState(false);
  /** the wall layer is hidden while the category page is on screen */
  const [shellHidden, setShellHidden] = useState(deepLinked);
  const activeRef = useRef(initialShelf ?? 0);
  const busy = useRef(false);
  const inCategory = useRef(deepLinked);
  /** the category page has its own history entry (false when it was opened by a deep link) */
  const ownsCategoryEntry = useRef(false);
  const historySeeded = useRef(false);
  /** a zoomed-shelf history entry sits on top of the wall's (browser Back zooms out) */
  const zoomEntry = useRef(false);
  /** the next popstate is our own history.back() after zooming out another way (Esc, click away) */
  const ignorePop = useRef(false);
  const leaving = useRef(false);
  const tl = useRef<gsap.core.Timeline | null>(null);
  const categoryRoot = useRef<HTMLDivElement>(null);
  const nav = useRef<CategoryNavigationHandle>(null);
  const productArea = useRef<HTMLDivElement>(null);
  const flyer = useRef<HTMLImageElement>(null);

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
  const prepareFlyer = async (i: number) => {
    const src = stageGeometry(categories[i])?.src;
    if (!src || !flyer.current) return null;
    flyer.current.src = src;
    await flyer.current.decode().catch(() => undefined);
    return flyer.current;
  };
  /** Show / hide the wall layer over the category page (synchronously, so no frame shows the wrong layer). */
  const showShell = (on: boolean) => {
    if (stage.current) stage.current.style.visibility = on ? "visible" : "hidden";
    setShellHidden(!on);
  };
  const hideFlyer = () => {
    if (flyer.current) flyer.current.style.display = "none";
  };

  const openCategory = useCallback(async () => {
    const i = interactionStore.getFocused();
    if (i === null || busy.current || inCategory.current) return;
    busy.current = true;
    inCategory.current = true;
    browsing.on = true;
    activeRef.current = i;
    setActive(i);
    setRailActive(i);
    setRailHidden(i);
    pushStep("category", categories[i]); // before the listing mounts: it reads its filters from the URL
    ownsCategoryEntry.current = true;
    setCategoryMounted(true);
    await nextFrame();
    const root = categoryRoot.current;
    const wrap = canvasWrap.current;
    if (!root || !wrap || !nav.current || !productArea.current) return;
    nav.current.centre(i, true);
    window.scrollTo(0, 0);
    const fl = await prepareFlyer(i);
    await nextFrame();
    const from = projector.rectOf(i);
    const to = nav.current.shoe(i)?.getBoundingClientRect() ?? null;
    const parts = railParts(i);
    hiddenShoe.index = i; // the 3D shoe leaves its shelf; its flying copy takes over
    sceneClock.wake(2500);
    setSceneLive(true);
    liftHeroUi(true);
    tl.current = animateHeroToCategory({
      flyer: fl,
      from,
      to,
      backdrop: stage.current ?? wrap, // the whole wall layer dissolves into the category page
      slab: null,
      heroUi: heroUi(),
      railItems: parts.items,
      railLabels: parts.labels,
      activeMarker: parts.marker,
      productArea: productArea.current,
      page: categoryRoot.current,
      onComplete: () => {
        setSceneLive(false);
        showShell(false);
        gsap.set(stage.current, { clearProps: "opacity" });
        gsap.set(productArea.current, { clearProps: "transform" }); // a transform would trap the listing's fixed filter bar
        liftHeroUi(false);
        hiddenShoe.index = null;
        sceneClock.wake(2500);
        setRailHidden(null);
        requestAnimationFrame(hideFlyer);
        setScenePaused(true);
        busy.current = false;
      },
    });
    root.style.visibility = "visible";
  }, []);

  // A click on the zoomed shoe opens its products — once the camera has arrived on it
  useEffect(() => {
    let focusedAt = 0;
    let last = interactionStore.getFocused();
    const off = interactionStore.subscribe(() => {
      const f = interactionStore.getFocused();
      if (f !== last) focusedAt = performance.now();
      last = f;
    });
    interactionStore.setExploreHandler(() => {
      if (performance.now() - focusedAt > 900) void openCategory();
    });
    return () => {
      off();
      interactionStore.setExploreHandler(null);
    };
  }, [openCategory]);

  const closeCategory = useCallback(async () => {
    busy.current = true;
    setScenePaused(false); // wake the 3D wall before it's revealed
    setSceneLive(true);
    const i = activeRef.current;
    const wrap = canvasWrap.current;
    if (!wrap || !nav.current || !productArea.current) return;
    nav.current.centre(i, true);
    // the wall layer comes back fully transparent, above the page
    gsap.set(stage.current, { opacity: 0 });
    showShell(true);
    const fl = await prepareFlyer(i);
    await sceneClock.rendered(); // the wall has drawn with its camera on this shelf: project from that
    if (!nav.current) return;
    const from = nav.current.shoe(i)?.getBoundingClientRect() ?? null;
    const to = projector.rectOf(i);
    const parts = railParts(i);
    hiddenShoe.index = i;
    sceneClock.wake(2500);
    setRailHidden(i);
    liftHeroUi(true);
    const ui = heroUi();
    tl.current = animateCategoryToHero({
      flyer: fl,
      from,
      to,
      backdrop: stage.current ?? wrap,
      slab: null,
      heroUi: ui,
      railItems: parts.items,
      railLabels: parts.labels,
      activeMarker: parts.marker,
      productArea: productArea.current,
      page: categoryRoot.current,
      onComplete: () => {
        setSceneLive(false);
        gsap.set(stage.current, { clearProps: "opacity" });
        gsap.set(ui, { clearProps: "opacity,transform,transition" }); // hand the zoom UI back to its own transitions
        liftHeroUi(false);
        hiddenShoe.index = null;
        sceneClock.wake(2500);
        setRailHidden(null);
        setCategoryMounted(false);
        window.scrollTo(0, 0);
        ownsCategoryEntry.current = false;
        requestAnimationFrame(hideFlyer);
        inCategory.current = false;
        browsing.on = false;
        busy.current = false;
      },
    });
  }, []);

  /** Pick another category in the strip; the 3D view glides to it behind the page, so Back returns there. */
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
    interactionStore.focus(j);
  }, []);

  // Zooming into a shelf adds a history entry, so the browser's Back (or a phone's back gesture)
  // zooms out again; zooming out any other way (Esc, a click beside the shelf) takes it off again
  useEffect(() => {
    let last = interactionStore.getFocused();
    return interactionStore.subscribe(() => {
      const f = interactionStore.getFocused();
      if (f === last || leaving.current) return;
      if (last === null && f !== null && !browsing.on && !zoomEntry.current) {
        pushStep("zoom");
        zoomEntry.current = true;
      } else if (f === null && zoomEntry.current) {
        zoomEntry.current = false;
        ignorePop.current = true;
        window.history.back();
      }
      last = f;
    });
  }, []);

  // Browser Back steps out of the category page, then out of the zoomed shelf
  useEffect(() => {
    const onPop = () => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      const handle = () => {
        if (inCategory.current) void closeCategory();
        else if (interactionStore.getFocused() !== null) {
          // Back from a zoomed shelf: zoom out to the wall (the entry is already gone)
          zoomEntry.current = false;
          interactionStore.unfocus();
        }
      };
      if (busy.current) {
        tl.current?.progress(1);
        setTimeout(handle, 40);
      } else handle();
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      tl.current?.kill();
      browsing.on = false;
      hiddenShoe.index = null;
      sceneClock.wake(2500);
    };
  }, [closeCategory]);

  // The page underneath doesn't scroll while the wall layer is up
  useEffect(() => {
    document.documentElement.style.overflow = shellHidden ? "" : "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [shellHidden]);

  // Deep link: the wall behind the page waits zoomed in on the linked shelf, and the browser's
  // Back gets a showroom entry to return to
  useEffect(() => {
    if (initialShelf === null) return;
    browsing.on = true;
    interactionStore.focus(initialShelf);
    if (historySeeded.current) return;
    historySeeded.current = true; // once, even when React runs effects twice in development
    replaceStep("wall");
    pushStep("zoom");
    zoomEntry.current = true;
    pushStep("category", categories[initialShelf]);
    ownsCategoryEntry.current = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Borrow the host's canvas into this stage (and hand it back, paused, on the way out)
  useLayoutEffect(() => {
    const wrap = canvasWrap.current;
    if (!wrap || host.catalogId !== catalogId) return;
    if (!sceneHost.attach(wrap)) return;
    return () => sceneHost.detach();
  }, [catalogId, host.catalogId, host.nodeId]);

  useEffect(() => {
    sceneHost.setProps({ tier, paused: scenePaused, live: sceneLive, onTransition });
  }, [tier, scenePaused, sceneLive, onTransition]);

  return (
    <>
    <div
      ref={stage}
      className="fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] z-[95] w-full touch-none select-none overflow-hidden bg-sr-paper text-sr-ink"
      style={{ ...introStyle, visibility: deepLinked ? "hidden" : undefined }}
      data-sr-intro={intro}
      inert={shellHidden}
      aria-label="Shoe showroom wall"
    >
      <div
        ref={canvasWrap}
        className={`absolute inset-0 transition-opacity duration-700 ease-out ${ready && armed ? "opacity-100" : "opacity-0"}`}
      >
      </div>

      {/* Screen-space vignette: keeps attention on the centre of the wall */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(130% 105% at 50% 46%, rgba(255,255,255,0) 62%, rgba(255,250,244,0.06) 86%, rgba(255,250,244,0.12) 100%)",
        }}
      />

      <ShowroomGlow className={`transition-opacity duration-500 ${focused === null ? "opacity-100" : "opacity-0"}`} />
      <ShowroomHeading
        className={`absolute inset-x-0 top-[2.4vh] transition-opacity duration-300 ${focused === null ? "opacity-100" : "opacity-0"}`}
      />

      <PanIndicator hidden={focused !== null} />
      <SelectedShoeView onExplore={openCategory} />
    </div>

    {/* Category page lives outside the wall's stage, so its scrolling isn't captured by the wall controls */}
    {categoryMounted && (
      <CategoryBrowser
        rootRef={categoryRoot}
        navRef={nav}
        areaRef={productArea}
        active={railActive}
        category={categories[active]}
        hiddenShoe={railHidden}
        initiallyVisible={deepLinked}
        inert={!shellHidden}
        onSelect={switchCategory}
      />
    )}

    {/* The shoe that flies between the 3D shelf and the strip */}
    <img ref={flyer} alt="" aria-hidden className="pointer-events-none fixed z-[99]" style={{ display: "none" }} />
    </>
  );
}

const heroUi = () => Array.from(document.querySelectorAll<HTMLElement>("[data-hero-ui]"));
/** During the transformation the zoom labels must sit above the raised 3D wall, and let GSAP drive them. */
function liftHeroUi(on: boolean) {
  const root = document.querySelector<HTMLElement>("[data-hero-root]");
  if (root) root.style.zIndex = on ? "45" : "";
  if (on) gsap.set(heroUi(), { transition: "none" });
}

const nextFrame = () => new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())));

function PanIndicator({ hidden }: { hidden: boolean }) {
  const thumb = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    const unsub = panStore.subscribe((p) => {
      if (thumb.current) thumb.current.style.left = `${p * 75}%`;
      setVisible(panStore.getLimit() > 0); // React skips the render when unchanged
    });
    return unsub;
  }, []);

  return (
    <div
      className={`pointer-events-none absolute bottom-7 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2 transition-opacity duration-500 ${visible && !hidden ? "opacity-100" : "opacity-0"}`}
    >
      <div className="relative h-px w-40 bg-sr-ink/15">
        <div ref={thumb} className="absolute -top-px h-[3px] w-1/4 rounded-full bg-sr-ink/70" style={{ left: "37.5%" }} />
      </div>
      <span className="text-[10px] uppercase tracking-[0.22em] text-sr-ink/40">Scroll or drag to explore</span>
    </div>
  );
}
