/**
 * Warm light behind the showroom heading: the glowing rim of a soft light dome, brightest on its
 * shoulders and fading toward the top (behind the title) and down both ends, with a wide bloom
 * around it and a faint haze inside. Pure SVG/CSS — nothing to load.
 */
import { useId } from "react";

export function ShowroomGlow({ className = "" }: { className?: string }) {
  const id = useId().replace(/:/g, "");
  // a wide, shallow circular arc across a 1000×320 box: apex near the top, ends low at the sides
  const arc = "M 40 180 A 760 760 0 0 1 960 180";

  return (
    <div aria-hidden className={`pointer-events-none absolute inset-x-0 top-0 h-[75vh] overflow-hidden ${className}`}>
      {/* soft haze inside the dome */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_48%_34%_at_50%_20%,rgba(255,232,210,0.07),transparent_75%)]" />

      <svg
        viewBox="0 0 1000 320"
        className="absolute left-1/2 top-[-6px] w-[130vw] -translate-x-1/2 overflow-visible md:w-[112vw] lg:top-[-1vh] lg:w-[min(96vw,1450px)]"
      >
        <defs>
          {/* along the arc: invisible ends, warm shoulders, and it melts away before the title */}
          <linearGradient id={`${id}-rim`} x1="0" y1="0" x2="1000" y2="0" gradientUnits="userSpaceOnUse">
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
          <filter id={`${id}-bloom`} x="-20%" y="-60%" width="140%" height="220%">
            <feGaussianBlur stdDeviation="14" />
          </filter>
          <filter id={`${id}-halo`} x="-20%" y="-80%" width="140%" height="260%">
            <feGaussianBlur stdDeviation="34" />
          </filter>
        </defs>

        {/* wide halo, bloom, then the crisp rim on top */}
        <path d={arc} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="60" opacity="0.32" filter={`url(#${id}-halo)`} />
        <path d={arc} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="16" opacity="0.7" filter={`url(#${id}-bloom)`} />
        <path d={arc} fill="none" stroke={`url(#${id}-rim)`} strokeWidth="2" strokeLinecap="round" />
      </svg>
    </div>
  );
}
