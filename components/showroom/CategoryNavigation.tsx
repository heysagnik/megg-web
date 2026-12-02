"use client";

/**
 * Horizontal shoe rail (every category). On large screens the whole strip is shown at once; on smaller
 * ones it scrolls sideways and keeps the active category centred, and only captures horizontal swipes (touch-action: pan-x) so it never fights
 * the page's vertical scroll or triggers browser back-swipe.
 */
import { forwardRef, useCallback, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from "react";
import { categories } from "@/lib/showroom/catalog";
import { CategoryShoeItem } from "./CategoryShoeItem";

export interface CategoryNavigationHandle {
  /** Scroll so the item is centred. `instant` is used before measuring for the transformation. */
  centre(index: number, instant?: boolean): void;
  shoe(index: number): HTMLImageElement | null;
  item(index: number): HTMLButtonElement | null;
  labels(): HTMLSpanElement[];
  marker(): HTMLDivElement | null;
}

interface Props {
  active: number;
  /** index whose shoe is hidden while the flying copy lands on it */
  hiddenShoe: number | null;
  onSelect: (index: number) => void;
}

export const CategoryNavigation = forwardRef<CategoryNavigationHandle, Props>(function CategoryNavigation(
  { active, hiddenShoe, onSelect },
  ref,
) {
  const scroller = useRef<HTMLDivElement>(null);
  const items = useRef<(HTMLButtonElement | null)[]>([]);
  const shoes = useRef<(HTMLImageElement | null)[]>([]);
  const labelEls = useRef<(HTMLSpanElement | null)[]>([]);
  const markerEl = useRef<HTMLDivElement>(null);
  const wraps = useRef<(HTMLDivElement | null)[]>([]);
  /** spotlight x (centre of the active shoe, in scroller content coordinates) */
  const [spot, setSpot] = useState<number | null>(null);
  /** first placement is instant; after that the spotlight glides */
  const [glide, setGlide] = useState(false);

  const centre = useCallback((index: number, instant = false) => {
    const sc = scroller.current;
    const it = items.current[index];
    if (!sc || !it) return;
    // Measure against the scroller itself (offsetLeft would be relative to the item's own wrapper)
    const scRect = sc.getBoundingClientRect();
    const itRect = it.getBoundingClientRect();
    const left = sc.scrollLeft + (itRect.left - scRect.left) + itRect.width / 2 - sc.clientWidth / 2;
    sc.scrollTo({ left, behavior: instant ? "auto" : "smooth" });
  }, []);

  useImperativeHandle(ref, () => ({
    centre,
    shoe: (i) => shoes.current[i] ?? null,
    item: (i) => items.current[i] ?? null,
    labels: () => labelEls.current.filter(Boolean) as HTMLSpanElement[],
    marker: () => markerEl.current,
  }));

  // Keep the active item visible when it changes, and move the spotlight under it
  useLayoutEffect(() => {
    const place = () => {
      const w = wraps.current[active];
      if (w) setSpot(w.offsetLeft + w.offsetWidth / 2);
    };
    place();
    window.addEventListener("resize", place);
    return () => window.removeEventListener("resize", place);
  }, [active]);
  useEffect(() => {
    if (spot !== null && !glide) requestAnimationFrame(() => setGlide(true));
  }, [spot, glide]);
  useEffect(() => {
    centre(active);
  }, [active, centre]);

  return (
    <nav aria-label="Categories" className="relative">
      <div
        ref={scroller}
        className="relative flex snap-x snap-proximity gap-1 overflow-x-auto overscroll-x-contain px-2 pb-3 [scrollbar-width:none] md:px-4 lg:px-8 lg:[justify-content:safe_center] [&::-webkit-scrollbar]:hidden"
        style={{ touchAction: "pan-x" }}
      >
        {/* One spotlight for the whole strip: it glides to the selected shoe instead of
            switching off under one and on under another. Painted before the shoes, so it sits behind them. */}
        <div
          aria-hidden
          className="pointer-events-none absolute bottom-3 left-0 top-0"
          style={{
            transform: `translateX(${spot ?? 0}px)`,
            opacity: spot === null ? 0 : 1,
            transition: glide ? "transform 0.55s cubic-bezier(.65,0,.35,1), opacity 0.3s" : "none",
          }}
        >
          <div ref={markerEl} className="absolute inset-y-0 left-0 w-0">
            {/* pool of light under the shoe */}
            <span className="absolute left-0 top-[38px] h-6 w-[84px] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,var(--spot-glow),transparent)] md:top-[48px] md:w-[100px] lg:top-[44px] lg:w-[80px] 2xl:top-[52px] 2xl:w-[94px]" />
            {/* underline */}
            <span className="absolute -bottom-0.5 left-0 h-[2px] w-6 -translate-x-1/2 rounded-full bg-[var(--spot-line)] shadow-[0_0_8px_1px_var(--spot-glow)]" />
          </div>
        </div>

        {categories.map((c, i) => (
          <div
            key={c.slug}
            ref={(el) => {
              wraps.current[i] = el;
            }}
            className="relative"
          >
            <CategoryShoeItem
              ref={(el) => {
                items.current[i] = el;
              }}
              shoeRef={(el) => {
                shoes.current[i] = el;
              }}
              labelRef={(el) => {
                labelEls.current[i] = el;
              }}
              category={c}
              active={i === active}
              hideShoe={hiddenShoe === i}
              onSelect={() => onSelect(i)}
            />
          </div>
        ))}
      </div>
      {/* edge fades hint that the rail scrolls */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-sr-wall to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-sr-wall to-transparent" />
    </nav>
  );
});
