"use client";

/**
 * A glass slab with a shoe standing on it, in DOM/CSS. Used for grid cells, the hero view and
 * the category rail, so the shoe keeps identical proportions at every size — which is what lets the
 * transformation animation look like one object changing size rather than a swap.
 */
import { forwardRef, type CSSProperties } from "react";
import type { Category } from "@/lib/showroom/catalog";
import styles from "./stage.module.css";

/** Slab width in metres — the same as the desktop 3D slab, so scale matches across devices. */
const SLAB_M = 0.42;

export interface StageGeometry {
  widthPct: number; // shoe image width as % of stage width (includes transparent margin)
  padY: number;
  src: string;
  thumb: string;
}

export function stageGeometry(category: Category): StageGeometry | null {
  const v = category.visual;
  if (!v || v.kind !== "image") return null;
  const a = v.views["side-profile"];
  const shoeM = category.shoeLengthCm / 100;
  return {
    widthPct: ((shoeM / SLAB_M) * 100) / (1 - 2 * a.padX),
    padY: a.padY,
    src: a.src,
    thumb: a.thumb,
  };
}

interface Props {
  category: Category;
  lit?: boolean;
  /** "thumb" uses the 480px image (grid cells on phones, rail) */
  quality?: "thumb" | "full";
  /** Hide the shoe (while its "flying" copy is animating elsewhere) */
  hideShoe?: boolean;
  className?: string;
  style?: CSSProperties;
  priority?: boolean;
  /** grid cell: mark the shelf, shoe and its reflections for the entrance (useShowroomIntro) */
  intro?: boolean;
}

export const DisplayStage = forwardRef<HTMLImageElement, Props>(function DisplayStage(
  { category, lit = false, quality = "thumb", hideShoe = false, className, style, priority, intro = false },
  shoeRef,
) {
  const g = stageGeometry(category);
  const src = g ? (quality === "full" ? g.src : g.thumb) : "";
  const anim = (part: "shelf" | "shoe" | "echo") => (intro ? { "data-sr-anim": part } : null);

  return (
    <div
      className={`${styles.stage} ${className ?? ""}`}
      data-lit={lit}
      style={{ ...(g ? ({ "--pad-y": g.padY } as CSSProperties) : null), ...style }}
    >
      <div className={styles.pool} aria-hidden />
      <div className={styles.zone} {...anim("shoe")}>
        {g ? (
          <img
            ref={shoeRef}
            src={src}
            alt={`${category.label} — reference product`}
            className={styles.shoe}
            style={{ width: `${g.widthPct}%`, visibility: hideShoe ? "hidden" : undefined }}
            loading="eager"
            fetchPriority="high"
            decoding="async"
            draggable={false}
          />
        ) : (
          <div className={styles.placeholder} aria-label={`${category.label}: reference images pending`}>
            <ShoeOutline className={styles.placeholderIcon} />
            <span className={styles.placeholderText}>{category.label}</span>
            <span className={styles.placeholderSub}>Images pending</span>
          </div>
        )}
      </div>

      <div className={styles.slab} aria-hidden {...anim("shelf")}>
        <div className={styles.top}>
          <svg className={styles.topEdges} viewBox="0 0 100 10" preserveAspectRatio="none" aria-hidden>
            <line x1="4.5" y1="0" x2="95.5" y2="0" stroke="rgba(236,252,246,0.85)" strokeWidth="1.4" vectorEffect="non-scaling-stroke" />
            <line x1="4.5" y1="0" x2="0" y2="10" stroke="rgba(170,226,206,0.8)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
            <line x1="95.5" y1="0" x2="100" y2="10" stroke="rgba(170,226,206,0.8)" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
          </svg>
          {g && !hideShoe && (
            <>
              <div className={styles.footprint} style={{ width: `${g.widthPct * 0.95}%` }} {...anim("echo")} />
              <img src={src} alt="" className={styles.reflection} style={{ width: `${g.widthPct}%` }} decoding="async" draggable={false} {...anim("echo")} />
              <div className={styles.contact} style={{ width: `${g.widthPct * 0.9}%` }} {...anim("echo")} />
            </>
          )}
        </div>
        <div className={styles.front}>
          {g && !hideShoe && (
            <img src={src} alt="" className={styles.edgeReflection} style={{ width: `${g.widthPct}%` }} decoding="async" draggable={false} {...anim("echo")} />
          )}
          <div className={styles.innerGlow} />
          <div className={styles.led} />
        </div>
        <div className={styles.caustic} />
        <div className={styles.spill} />
      </div>
    </div>
  );
});

/** Generic outline used ONLY to mark a category whose images haven't been supplied. Not a product. */
export function ShoeOutline({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 28" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 22h54c2 0 3-1.5 2.5-3.2C59 15 52 13.5 46 12.5 40 11.5 35 7 31 4.5c-1.5-1-3.5-.5-4.5 1L23 11c-4 .5-9-1-12-3-2-1.3-4.6-.2-5 2.2L4 22Z" />
      <path d="M4 22v2.5h56.5" strokeDasharray="2 3" />
    </svg>
  );
}
