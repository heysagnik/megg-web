"use client";

import { useEffect, useState } from "react";

export type QualityTier = "high" | "medium" | "low";
export type Breakpoint = "desktop" | "laptop" | "tablet" | "mobile";

/** Breakpoints from the brief: ≥1440 desktop, 1024–1439 laptop, 768–1023 tablet, <768 mobile. */
export function breakpointFor(width: number): Breakpoint {
  if (width >= 1440) return "desktop";
  if (width >= 1024) return "laptop";
  if (width >= 768) return "tablet";
  return "mobile";
}

export function useBreakpoint(): Breakpoint | null {
  const [bp, setBp] = useState<Breakpoint | null>(null);
  useEffect(() => {
    const update = () => setBp(breakpointFor(window.innerWidth));
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);
  return bp;
}

/** Coarse GPU/CPU budget guess. Used to cap pixel ratio and, later, effects like bloom. */
export function useQualityTier(): QualityTier {
  const [tier, setTier] = useState<QualityTier>("medium");
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const cores = nav.hardwareConcurrency ?? 4;
    const memory = nav.deviceMemory ?? 4;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (cores >= 8 && memory >= 8 && !reduced) setTier("high");
    else if (cores <= 4 || memory <= 2) setTier("low");
    else setTier("medium");
  }, []);
  return tier;
}
