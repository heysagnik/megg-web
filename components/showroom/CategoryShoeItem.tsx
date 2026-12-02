"use client";

/**
 * One shoe in the horizontal category strip: just the shoe (no shelf), soles aligned on a common
 * baseline, at the same relative scale as on the wall. The selected one is shown fully; the others sit
 * back, dimmed. The spotlight under the selected shoe belongs to CategoryNavigation, so it can glide.
 */
import { forwardRef, type CSSProperties } from "react";
import type { Category } from "@/lib/showroom/catalog";
import { ShoeOutline, stageGeometry } from "./mobile/DisplayStage";

interface Props {
  category: Category;
  active: boolean;
  hideShoe?: boolean;
  onSelect: () => void;
  shoeRef?: (el: HTMLImageElement | null) => void;
  labelRef?: (el: HTMLSpanElement | null) => void;
}

/** Shoe width relative to the item, at the wall's proportions (the item stands for one 42 cm slab). */
const SCALE = 1;

export const CategoryShoeItem = forwardRef<HTMLButtonElement, Props>(function CategoryShoeItem(
  { category, active, hideShoe, onSelect, shoeRef, labelRef },
  ref,
) {
  const g = stageGeometry(category);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onSelect}
      data-active={active}
      aria-current={active ? "true" : undefined}
      aria-label={category.label}
      className="group relative flex w-[96px] shrink-0 snap-center flex-col items-center pt-1 md:w-[116px] lg:w-[92px] xl:w-[96px] 2xl:w-[110px]"
    >
      <div className="relative flex h-[50px] w-full items-end justify-center md:h-[60px] lg:h-[56px] 2xl:h-[64px]">
        {g ? (
          <img
            ref={shoeRef}
            src={g.thumb}
            alt=""
            draggable={false}
            loading="eager"
            decoding="async"
            className={`relative transition-opacity duration-500 ${
              active ? "opacity-100" : "opacity-50 group-hover:opacity-80 group-active:opacity-100"
            }`}
            style={
              {
                width: `${g.widthPct * SCALE}%`,
                // cancel the transparent margin under the sole so every shoe stands on the same line
                transform: `translateY(${g.padY * 100}%)`,
                visibility: hideShoe ? "hidden" : undefined,
              } as CSSProperties
            }
          />
        ) : (
          <ShoeOutline className="w-12 text-sr-ink/40" />
        )}
      </div>
      <span
        ref={labelRef}
        className={`mt-2.5 max-w-full truncate text-[9px] uppercase tracking-[0.14em] transition-colors duration-500 md:text-[10px] ${
          active ? "font-semibold text-sr-ink" : "text-sr-ink/40"
        }`}
      >
        {category.label}
      </span>
    </button>
  );
});
