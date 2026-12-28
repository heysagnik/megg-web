/**
 * Heading above the showroom wall (phone, tablet and desktop alike).
 * The page wrapper uppercases text, so the title lines opt back into normal case.
 * Each line is marked for the entrance animation (useShowroomIntro).
 */
import { forwardRef } from "react";

export const ShowroomHeading = forwardRef<HTMLDivElement, { className?: string }>(function ShowroomHeading(
  { className = "" },
  ref,
) {
  return (
    <div ref={ref} className={`pointer-events-none text-center font-sr ${className}`}>
      <p data-sr-anim="eyebrow" className="text-[10px] font-semibold uppercase tracking-[0.42em] text-white/85 md:text-[12px] lg:text-[clamp(10px,1.45vh,13px)]">
        Shoe Showroom
      </p>
      <h2 data-sr-anim="title" className="mt-2 text-[30px] font-bold normal-case leading-[1.05] tracking-[-0.01em] text-white md:text-[40px] lg:mt-[0.9vh] lg:text-[clamp(26px,4.8vh,48px)]">
        Explore Footwear
      </h2>
      <p data-sr-anim="subtitle" className="mt-2 text-[13px] normal-case text-white/70 md:text-[15px] lg:mt-[0.9vh] lg:text-[clamp(12px,1.8vh,17px)]">
        Discover the perfect pair for every occasion
      </p>
    </div>
  );
});
