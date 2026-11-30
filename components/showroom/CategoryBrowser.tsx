"use client";

/**
 * Category page shared by phone, tablet, laptop and desktop: a horizontal strip of every shelf's
 * shoe right at the top (no extra header — the browser's Back steps back into the showroom) (selected one highlighted, the others around it) and the selected shelf's
 * products — Megg's own listing, with its filters and sort — below. The showroom that opens it
 * plays the shoe-to-strip transformation; this component only lays the page out.
 *
 * It sits in the normal page flow (under the site header, above the footer) so the listing's
 * window scrolling, sticky sidebars and fixed filter bar behave exactly as on other category pages.
 */
import { useEffect, useRef, type CSSProperties, type RefObject } from "react";
import type { Category } from "@/lib/showroom/catalog";
import { CategoryNavigation, type CategoryNavigationHandle } from "./CategoryNavigation";
import { useShowroomListing } from "./ShowroomListing";

/**
 * The category page is white. Re-pointing the showroom colours just for this page flips the
 * strip's text, borders and fades to the light version, without touching the dark showroom.
 * The strip's spotlight becomes a soft warm glow with a dark underline (warm white wouldn't show on white).
 */
const LIGHT_PAGE = {
  "--color-sr-wall": "#ffffff",
  "--color-sr-paper": "#ffffff",
  "--color-sr-ink": "#1f1b18",
  "--spot-glow": "rgba(255, 170, 100, 0.62)",
  "--spot-line": "#1f1b18",
} as CSSProperties;

interface Props {
  rootRef: RefObject<HTMLDivElement | null>;
  navRef: RefObject<CategoryNavigationHandle | null>;
  areaRef: RefObject<HTMLDivElement | null>;
  /** highlighted strip item */
  active: number;
  /** shelf whose products are listed */
  category: Category;
  /** strip item whose shoe is hidden while the flying shoe lands in it */
  hiddenShoe: number | null;
  /** shown straight away (deep link) instead of being revealed by the transformation */
  initiallyVisible?: boolean;
  /** covered by the showroom layer */
  inert?: boolean;
  className?: string;
  onSelect: (index: number) => void;
}

export function CategoryBrowser({ rootRef, navRef, areaRef, active, category, hiddenShoe, initiallyVisible, inert, className, onSelect }: Props) {
  const listing = useShowroomListing();
  const strip = useRef<HTMLDivElement>(null);

  // The listing's sticky sidebars sit below the site header AND this sticky strip
  useEffect(() => {
    const root = rootRef.current;
    const el = strip.current;
    if (!root || !el) return;
    const ro = new ResizeObserver(() => {
      root.style.setProperty("--browse-sticky-top", `calc(var(--header-height, 52px) + ${el.offsetHeight}px)`);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [rootRef]);

  return (
    <div
      ref={rootRef}
      className={`relative min-h-[calc(100dvh-var(--header-height,52px))] bg-sr-wall text-sr-ink ${className ?? ""}`}
      style={{ visibility: initiallyVisible ? "visible" : "hidden", ...LIGHT_PAGE }}
      inert={inert}
    >
      <div ref={strip} className="sticky top-[var(--header-height,52px)] z-[90] bg-sr-wall/95 backdrop-blur-sm">
        <div className="mx-auto max-w-[1600px] pt-1">
          <CategoryNavigation ref={navRef} active={active} hiddenShoe={hiddenShoe} onSelect={onSelect} />
        </div>
        <div className="h-px bg-sr-ink/10" />
      </div>
      {/* keyed by shelf: switching shelves starts a fresh listing (filters reset to that shelf) */}
      <div ref={areaRef} className="text-black">
        <div key={category.slug}>{listing.render(category)}</div>
      </div>
    </div>
  );
}
