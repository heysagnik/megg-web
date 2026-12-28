"use client";

/**
 * Gets the footwear showroom ready while the visitor is still on the home page, so tapping the
 * Shoes / Footwear tile opens it instantly.
 *
 * As soon as the home page has loaded it quietly fetches, at low priority:
 *   - the category page itself (route prefetch) and the showroom's code,
 *   - the wall's shoe photos (decoded, so they paint at once),
 *   - on laptops/desktops, the complete 3D wall, built invisibly and paused once ready.
 * Pointing at or touching the tile starts the same work straight away.
 * Nothing is fetched on Data Saver or very slow connections, and it renders nothing.
 */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { preconnect } from "react-dom";
import type { Gender } from "@/lib/api";
import { genderPath } from "@/lib/genderPath";
import { SHOWROOM_CATALOGS, showroomPhotoUrl } from "@/lib/showroom/catalog";
import { sceneHost } from "@/lib/showroom/sceneHost";

type NetInfo = { saveData?: boolean; effectiveType?: string };

export default function ShowroomWarmup({ gender }: { gender: Gender }) {
  const router = useRouter();

  useEffect(() => {
    const catalog = SHOWROOM_CATALOGS.find((c) => c.enabled !== false && c.gender === gender);
    if (!catalog) return;
    const net = (navigator as Navigator & { connection?: NetInfo }).connection;
    if (net?.saveData || /(^|-)2g$/.test(net?.effectiveType ?? "")) return;

    if (/^https?:/.test(catalog.assetBase)) {
      // plain <img> (phones) and CORS (3D wall) requests use separate connections: open both
      preconnect(new URL(catalog.assetBase).origin);
      preconnect(new URL(catalog.assetBase).origin, { crossOrigin: "anonymous" });
    }
    const href = genderPath(gender, `/category/${catalog.category}`);
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    // the 3D wall reads its photos as CORS images; the phone wall as plain images — fetch the
    // same way each will, so the browser can reuse what it has
    const photos = catalog.shelves
      .filter((s) => catalog.assets[s.slug]?.["side-profile"])
      .map((s) => showroomPhotoUrl(catalog, s.slug, "side-profile"));

    let started = false;
    const kept: HTMLImageElement[] = [];
    const warm = (urgent: boolean) => {
      if (started) return;
      started = true;
      try {
        router.prefetch(href);
      } catch {
        /* prefetch is only a hint */
      }
      // the showroom's own code (wall, zoom, transitions): fetched and parsed now, so the page
      // only has to run it when the tile is tapped
      void import("./FootwearShowroom");
      if (desktop) {
        // build the whole 3D wall now, invisibly (it pauses itself once every shoe is in); the
        // showroom page then just shows it — nothing left to load or set up on the click
        sceneHost.request(catalog.id);
      }
      photos.forEach((src, i) => {
        const img = new Image();
        if (desktop) img.crossOrigin = "anonymous";
        img.decoding = "async";
        img.fetchPriority = urgent || i < 4 ? "high" : "low";
        img.src = src;
        img.decode?.().catch(() => {});
        kept.push(img); // keep a reference so the decoded pictures stay warm
      });
    };

    // intent: pointing at / touching a link to the showroom starts it at once
    const onIntent = (e: Event) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      if (a && new URL((a as HTMLAnchorElement).href, location.href).pathname === href) warm(true);
    };
    document.addEventListener("pointerover", onIntent, { passive: true });
    document.addEventListener("touchstart", onIntent, { passive: true });
    document.addEventListener("focusin", onIntent);

    // otherwise as soon as the home page has finished its own first load (no extra waiting)
    let idleId: number | undefined;
    const start = () => {
      if (typeof window.requestIdleCallback === "function") idleId = window.requestIdleCallback(() => warm(false), { timeout: 400 });
      else warm(false);
    };
    let timer: number | undefined;
    const onLoad = () => (timer = window.setTimeout(start, 0));
    if (document.readyState === "complete") onLoad();
    else window.addEventListener("load", onLoad, { once: true });

    return () => {
      window.removeEventListener("load", onLoad);
      if (timer !== undefined) window.clearTimeout(timer);
      if (idleId !== undefined) window.cancelIdleCallback?.(idleId);
      document.removeEventListener("pointerover", onIntent);
      document.removeEventListener("touchstart", onIntent);
      document.removeEventListener("focusin", onIntent);
    };
  }, [gender, router]);

  return null;
}
