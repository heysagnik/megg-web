"use client";

/**
 * On-screen controls while a shelf is zoomed into on phone/tablet: Back, a dot map of the shelves,
 * the category name and the EXPLORE CTA. No backdrop — the zoomed wall itself is the scene, as on
 * desktop. MobileShowroom animates these elements via the exposed refs.
 */
import { forwardRef, useImperativeHandle, useRef } from "react";
import { categories, type Category } from "@/lib/showroom/catalog";
import { ExploreButton } from "../ExploreButton";

export interface ZoomOverlayHandle {
  root: HTMLDivElement | null;
  ui: HTMLElement[];
}

interface Props {
  category: Category;
  active: number;
  columns: number;
  /** text is fading out mid-glide to a neighbouring shelf */
  swapping: boolean;
  onExplore: () => void;
  onJump: (index: number) => void;
}

export const ZoomOverlay = forwardRef<ZoomOverlayHandle, Props>(function ZoomOverlay(
  { category, active, columns, swapping, onExplore, onJump },
  ref,
) {
  const root = useRef<HTMLDivElement>(null);
  const top = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLDivElement>(null);
  const cta = useRef<HTMLDivElement>(null);

  useImperativeHandle(ref, () => ({
    get root() {
      return root.current;
    },
    get ui() {
      return [top.current, title.current, cta.current].filter(Boolean) as HTMLElement[];
    },
  }));

  const fade = `transition-all duration-200 ${swapping ? "opacity-0 translate-y-1" : "opacity-100"}`;
  const rows: number[][] = [];
  categories.forEach((_, i) => {
    (rows[Math.floor(i / columns)] ??= []).push(i);
  });

  return (
    // Starts invisible; MobileShowroom fades the whole layer (shades included) in and out, so nothing pops.
    <div ref={root} className="pointer-events-none fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] z-50 flex flex-col" style={{ opacity: 0 }}>
      {/* soft shade so the title and CTA read cleanly over the dimmed neighbouring shelves */}
      <div className="absolute inset-x-0 top-0 h-[30%] bg-gradient-to-b from-sr-wall via-sr-wall/80 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-sr-wall via-sr-wall/70 to-transparent" />
      {/* Top bar: the shelf map (zooming out is the phone's back gesture / the browser's Back) */}
      <div ref={top} className="relative flex items-start justify-end px-4 pt-3 md:px-8">

        {/* Where you are on the wall; tap a dot to glide there */}
        <nav aria-label="Shelves" className="pointer-events-auto flex flex-col items-end gap-0.5">
          {rows.map((row, r) => (
            <div key={r} className="flex gap-0.5">
              {row.map((i) => {
                const on = i === active;
                return (
                  <button
                    key={i}
                    type="button"
                    aria-label={categories[i].label}
                    aria-current={on ? "true" : undefined}
                    onClick={() => onJump(i)}
                    className="flex h-4 w-4 items-center justify-center"
                  >
                    <span
                      className={`block rounded-full transition-all duration-300 ${
                        on ? "h-2 w-2 bg-sr-accent shadow-[0_0_8px_2px_rgba(255,227,194,0.6)]" : "h-1.5 w-1.5 bg-sr-ink/30"
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Title, centred above the shoe */}
      <div ref={title} className="relative px-6 pt-2 text-center">
        <p className={`text-[10px] uppercase tracking-[0.24em] text-sr-ink/45 ${fade}`}>
          {String(category.order).padStart(2, "0")} / {categories.length}
        </p>
        <h2 className={`mt-1.5 text-[34px] font-semibold uppercase leading-[0.95] tracking-tight text-sr-ink md:text-6xl ${fade}`}>
          {category.label}
        </h2>
      </div>

      <div className="flex-1" />

      {/* CTA, centred below the shoe (a tap on the shoe does the same) */}
      <div ref={cta} className="relative flex flex-col items-center px-5 pb-[max(22px,env(safe-area-inset-bottom))] md:px-8">
        <ExploreButton label={category.label} onClick={onExplore} labelClassName={fade} />
        <p className="mt-3 text-center text-[9px] uppercase tracking-[0.22em] text-sr-ink/35">Tap the shoe · swipe between shelves</p>
      </div>
    </div>
  );
});
