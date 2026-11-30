"use client";

/**
 * "Explore <shelf>" call to action on the zoomed shelf (phone, tablet and desktop).
 *
 * A glass pill in the showroom's own materials: a hairline rim lit warm on one side like the
 * slabs, a frosted body, a glowing arrow disc, and a slow sheen sweeping across it. The site
 * squares every corner (border-radius is forced to 0), so the pill is rounded with clip-path.
 */
import type { CSSProperties } from "react";

const PILL: CSSProperties = { clipPath: "inset(0 round 999px)" };

interface Props {
  label: string;
  onClick: () => void;
  /** extra classes on the label (fades it while the shelf changes) */
  labelClassName?: string;
}

export function ExploreButton({ label, onClick, labelClassName = "" }: Props) {
  return (
    // the warm glow is a drop-shadow on a wrapper: it follows the rounded shape
    <span className="pointer-events-auto inline-flex max-w-full drop-shadow-[0_14px_28px_rgba(255,180,120,0.22)]">
      <button
        type="button"
        onClick={onClick}
        style={PILL}
        className="group relative max-w-full bg-[linear-gradient(120deg,rgba(255,255,255,0.55),rgba(255,255,255,0.08)_38%,rgba(255,255,255,0.06)_62%,rgba(255,206,165,0.75))] p-px transition-transform duration-300 ease-out hover:-translate-y-0.5 active:scale-[0.97]"
      >
        <span
          style={PILL}
          className="relative flex items-center gap-4 overflow-hidden bg-[linear-gradient(180deg,rgba(62,58,54,0.92),rgba(30,28,26,0.92))] py-[6px] pl-6 pr-[6px] backdrop-blur-md transition-colors duration-300 group-hover:bg-[linear-gradient(180deg,rgba(74,69,64,0.94),rgba(36,33,31,0.94))] md:gap-5 md:pl-7"
        >
          {/* sheen that sweeps across now and then (and on hover) */}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-1/3 -skew-x-[18deg] bg-[linear-gradient(90deg,transparent,rgba(255,255,255,0.16),transparent)] motion-safe:animate-[sr-sheen_4.8s_ease-in-out_1.2s_infinite]"
          />
          <span
            className={`relative truncate font-sr text-[15px] font-semibold normal-case tracking-[0.01em] text-white md:text-[16px] ${labelClassName}`}
          >
            Explore {label}
          </span>
          <span
            style={PILL}
            className="relative flex h-10 w-10 shrink-0 items-center justify-center bg-[radial-gradient(circle_at_35%_30%,#fff3e6,#ffd3ad_55%,#f4b384)] text-[#2b2119] transition-transform duration-300 group-hover:translate-x-0.5"
          >
            <svg viewBox="0 0 20 20" width="18" height="18" fill="none" aria-hidden>
              <path d="M4 10h11m-4.5-4.5L15 10l-4.5 4.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
        </span>
      </button>
    </span>
  );
}
