"use client";

/**
 * Shown by the category route's loading screen while a footwear showroom page is on its way:
 * the showroom's own dark backdrop, heading and glow — so tapping Shoes / Footwear goes straight
 * into the showroom look instead of flashing the white product-grid skeleton.
 * Returns null for every other category (the route keeps its usual skeleton).
 */
import { usePathname } from "next/navigation";
import type { Gender } from "@/lib/api";
import { findShowroomCatalog } from "@/lib/showroom/catalog";
import { introStyle } from "@/lib/showroom/showroomIntro";
import { ShowroomGlow } from "./ShowroomGlow";
import { ShowroomHeading } from "./ShowroomHeading";

export function isShowroomPath(pathname: string | null): boolean {
  const m = pathname?.match(/^\/(women\/)?category\/([^/?#]+)/);
  if (!m) return false;
  const gender: Gender = m[1] ? "women" : "men";
  return !!findShowroomCatalog(gender, decodeURIComponent(m[2]));
}

/** The showroom's empty dark stage, shown while the page loads. Glow and heading stay hidden
 *  too: the showroom's entrance brings them in once it opens. */
export function ShowroomBackdrop() {
  return (
    <div
      aria-hidden
      className="fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] z-[95] overflow-hidden bg-sr-wall"
      data-sr-intro="pending"
      style={introStyle}
    >
      <ShowroomGlow />
      <ShowroomHeading className="relative pt-7 md:pt-10 lg:pt-[2.4vh]" />
    </div>
  );
}

export default function ShowroomLoading({ fallback }: { fallback: React.ReactNode }) {
  const pathname = usePathname();
  if (!isShowroomPath(pathname)) return <>{fallback}</>;
  return <ShowroomBackdrop />;
}
