/**
 * Warm light behind the showroom heading: the glowing rim of a soft light dome, brightest on its
 * shoulders and fading toward the top (behind the title) and down both ends, with a wide bloom
 * around it and a faint haze inside. Pure SVG/CSS — nothing to load.
 *
 * Two layers, for the entrance (useShowroomIntro): the glow (haze, halo, bloom) fades in and
 * later breathes as a whole; the crisp rim is drawn as two halves, each from its bottom end up
 * to the apex. At rest both look exactly like one continuous arc.
 */
import { useId } from "react";
import "./showroomIntro.css";

/** A wide, shallow circular arc across a 1000×320 box: apex near the top, ends low at the sides. */
const R = 760;
const ARC = `M 40 180 A ${R} ${R} 0 0 1 960 180`;
/** apex of that arc (its centre is straight below x = 500) */
const APEX_Y = 180 - (R - Math.sqrt(R * R - 460 * 460));
const LEFT_HALF = `M 40 180 A ${R} ${R} 0 0 1 500 ${APEX_Y.toFixed(3)}`;
const RIGHT_HALF = `M 960 180 A ${R} ${R} 0 0 0 500 ${APEX_Y.toFixed(3)}`;

/** Length each half of the rim is measured in (pathLength), for drawing it with a dash offset:
 *  large, so the whole-pixel rounding GSAP applies can't make it jump. */
export const ARC_LENGTH = 1000;

const SVG_CLASS =
  "absolute left-1/2 top-[-6px] w-[130vw] -translate-x-1/2 overflow-visible md:w-[112vw] lg:top-[-1vh] lg:w-[min(96vw,1450px)]";

/** Along the arc: invisible ends, warm shoulders, and it melts away before the title. */
function RimGradient({ id }: { id: string }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1000" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stopColor="#ffb98a" stopOpacity="0" />
      <stop offset="0.1" stopColor="#ffb98a" stopOpacity="0.12" />
      <stop offset="0.24" stopColor="#ffd0a8" stopOpacity="0.95" />
      <stop offset="0.35" stopColor="#ffe2c8" stopOpacity="0.5" />
      <stop offset="0.43" stopColor="#ffeede" stopOpacity="0" />
      <stop offset="0.57" stopColor="#ffeede" stopOpacity="0" />
      <stop offset="0.65" stopColor="#ffe2c8" stopOpacity="0.5" />
      <stop offset="0.76" stopColor="#ffd0a8" stopOpacity="0.95" />
      <stop offset="0.9" stopColor="#ffb98a" stopOpacity="0.12" />
      <stop offset="1" stopColor="#ffb98a" stopOpacity="0" />
    </linearGradient>
  );
}

export function ShowroomGlow({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 h-[75vh] overflow-hidden ${className}`}>
      {/* soft haze inside the dome */}
      <div
        data-sr-anim="arc-glow"
        className="absolute inset-0 bg-[radial-gradient(ellipse_48%_34%_at_50%_20%,rgba(255,232,210,0.07),transparent_75%)]"
      />

      {/* wide halo and bloom around the rim */}
      <svg data-sr-anim="arc-glow" viewBox="0 0 1000 320" className={SVG_CLASS}>
        <defs>
          <RimGradient id={`${id}-glow`} />
          <filter id={`${id}-bloom`} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id={`${id}-halo`} x="-20%" y="-80%" width="140%" height="260%">
            <feGaussianBlur stdDeviation="34" />
          </filter>
        </defs>
        <path d={ARC} fill="none" stroke={`url(#${id}-glow)`} strokeWidth="60" opacity="0.32" filter={`url(#${id}-halo)`} />
        <path d={ARC} fill="none" stroke={`url(#${id}-glow)`} strokeWidth="16" opacity="0.7" filter={`url(#${id}-bloom)`} />
      </svg>

      {/* the crisp rim on top, as two halves meeting at the apex */}
      <svg data-sr-layer="arc-line" viewBox="0 0 1000 320" className={SVG_CLASS}>
        <defs>
          <RimGradient id={`${id}-rim`} />
        </defs>
        {[LEFT_HALF, RIGHT_HALF].map((d) => (
          <path
            key={d}
            data-sr-anim="arc-line"
            d={d}
            pathLength={ARC_LENGTH}
            fill="none"
            stroke={`url(#${id}-rim)`}
            strokeWidth="2"
            strokeLinecap="round"
          />
        ))}
      </svg>
    </div>
  );
}
