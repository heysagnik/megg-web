"use client";

/**
 * DOM overlay for focus mode: category name, prominent "EXPLORE …" CTA, back control.
 * It waits for the camera dolly to mostly finish before revealing, so the UI follows the
 * movement instead of replacing it. Keeps the last category during the exit fade.
 */
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { ExploreButton } from "./ExploreButton";
import { categories, type Category } from "@/lib/showroom/catalog";
import { interactionStore } from "@/lib/showroom/interactionStore";
import { computeShelfSlots } from "@/lib/showroom/showroomLayout";


export function SelectedShoeView({ onExplore }: { onExplore: () => void }) {
  const focused = useSyncExternalStore(interactionStore.subscribe, interactionStore.getFocused, () => null);
  const [shown, setShown] = useState<Category | null>(null);
  const [visible, setVisible] = useState(false);

  // Title/CTA text fades out and back in when gliding to a neighbouring shoe; the rest stays put.
  const [swapping, setSwapping] = useState(false);
  const prev = useRef<number | null>(null);

  useEffect(() => {
    const from = prev.current;
    prev.current = focused;
    if (focused === null) {
      setVisible(false);
      return;
    }
    if (from === null) {
      // zooming in from the wall: reveal once the dolly is ≈60% through
      setVisible(false);
      const t = window.setTimeout(() => {
        setShown(categories[focused]);
        setVisible(true);
      }, 650);
      return () => window.clearTimeout(t);
    }
    // gliding shoe → shoe: swap the text at the middle of the move
    setSwapping(true);
    const t = window.setTimeout(() => {
      setShown(categories[focused]);
      setSwapping(false);
    }, 380);
    return () => window.clearTimeout(t);
  }, [focused]);

  const c = shown;
  const base = "transition-all duration-500 ease-[cubic-bezier(.2,.8,.2,1)]";
  const hidden = "pointer-events-none opacity-0";

  return (
    <div data-hero-root className="pointer-events-none absolute inset-0" aria-live="polite">
      {c && (
        <>
          {/* Title — centred above the shoe */}
          <div
            data-hero-ui
            className={`absolute inset-x-0 top-6 text-center ${base} ${visible ? "translate-y-0 opacity-100" : `translate-y-3 ${hidden}`}`}
          >
            <p className={`text-[11px] uppercase tracking-[0.24em] text-sr-ink/50 transition-opacity duration-200 ${swapping ? "opacity-0" : ""}`}>
              {String(c.order).padStart(2, "0")} / {categories.length}
              {c.status === "placeholder" && " · Reference images pending"}
            </p>
            <h2
              className={`mt-2 text-5xl font-semibold uppercase leading-[0.95] tracking-tight text-sr-ink transition-all duration-200 xl:text-6xl ${swapping ? "translate-y-1 opacity-0" : "opacity-100"}`}
            >
              {c.label}
            </h2>
          </div>

          {/* CTA — bottom centre, below the shoe */}
          <div
            data-hero-ui
            className={`absolute bottom-10 left-1/2 flex -translate-x-1/2 flex-col items-center ${base} delay-100 ${visible ? "translate-y-0 opacity-100" : `translate-y-4 ${hidden}`}`}
          >
            <ExploreButton
              label={c.label}
              onClick={onExplore}
              labelClassName={`transition-opacity duration-200 ${swapping ? "opacity-0" : ""}`}
            />
            <p className="mt-3.5 whitespace-nowrap text-center text-[10px] uppercase tracking-[0.22em] text-sr-ink/35">
              Click the shoe or drag · scroll · arrow keys to move between shelves
            </p>
          </div>

          {/* Wall map — bottom right: where you are, click any shelf to glide to it */}
          <WallMap active={focused} className={`${base} ${visible ? "opacity-100" : hidden}`} />
        </>
      )}
    </div>
  );
}

/** Miniature of the wall (one dot per shelf, same 5 / 4 / 3 rows). */
function WallMap({ active, className }: { active: number | null; className: string }) {
  const slots = useMemo(() => computeShelfSlots(), []); // the active showroom's wall layout
  const rows: number[][] = [];
  slots.forEach((s, i) => {
    (rows[s.row] ??= []).push(i);
  });
  return (
    <nav data-hero-ui aria-label="Shelves" className={`pointer-events-auto absolute right-8 top-7 flex flex-col items-center gap-1.5 ${className}`}>
      {rows.map((row, r) => (
        <div key={r} className="flex gap-1.5">
          {row.map((i) => {
            const on = i === active;
            return (
              <button
                key={i}
                type="button"
                title={slots[i].category.label}
                aria-label={slots[i].category.label}
                aria-current={on ? "true" : undefined}
                onClick={() => interactionStore.focus(i)}
                className="group flex h-5 w-5 items-center justify-center"
              >
                <span
                  className={`block rounded-full transition-all duration-300 ${
                    on ? "h-2.5 w-2.5 bg-sr-accent shadow-[0_0_10px_2px_rgba(255,227,194,0.6)]" : "h-1.5 w-1.5 bg-sr-ink/30 group-hover:bg-sr-ink/70"
                  }`}
                />
              </button>
            );
          })}
        </div>
      ))}
    </nav>
  );
}
