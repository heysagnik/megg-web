"use client";

/**
 * Entry point of the footwear showroom on a Megg category page (e.g. men → Shoes).
 *
 *   category link ──▶ showroom wall ──tap──▶ zoomed shelf ──EXPLORE──▶ shelf's products
 *
 * The showroom is chosen by catalogue id (lib/showroom/catalog.ts), so another gender's footwear
 * only needs a catalogue entry and its images — no new components. The products below the strip
 * are Megg's own listing (BrowseRoute), pinned to the shelf's subcategories.
 *
 * A link that already names subcategories (?subcategory=Slippers) opens on that shelf's products;
 * one that names subcategories no shelf covers falls back to the plain category listing.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { preconnect, preload } from "react-dom";
import type { AvailableFilters, Gender, Product } from "@/lib/api";
import BrowseRoute from "@/components/product/BrowseRoute";
import { activateCatalog, categories as sharedCategories, SHOWROOM_CATALOGS, shelfForSubcategories, type Category } from "@/lib/showroom/catalog";
import { browseFiltersFromSearchParams } from "@/lib/browseFilters";
import { useBreakpoint } from "./hooks/useDeviceTier";
import { DesktopShowroom } from "./DesktopShowroom";
import { MobileShowroom } from "./MobileShowroom";
import { stageGeometry } from "./mobile/DisplayStage";
import { ShowroomListingContext, type ShowroomListing } from "./ShowroomListing";

// Laptops and desktops: start downloading the 3D wall while the page is still hydrating
if (typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches) {
  void import("./ShowroomScene");
}

interface Props {
  catalogId: string;
  gender: Gender;
  categorySlug: string;
  pageTitle: string;
  /** first page of the whole category (server-rendered): crawlable product links */
  initialProducts: Product[];
  initialTotal: number;
  initialFilters: AvailableFilters;
}

/** Where to open: the wall (null), a shelf (link names its subcategories), or the plain listing. */
function startFrom(params: URLSearchParams): number | null | "listing" {
  const selected = browseFiltersFromSearchParams(params).subcategory;
  if (!selected.length) return null;
  const shelf = shelfForSubcategories(selected);
  return shelf >= 0 ? shelf : "listing";
}

export default function FootwearShowroom(props: Props) {
  const { catalogId, gender, categorySlug, pageTitle, initialProducts, initialTotal, initialFilters } = props;
  const catalog = SHOWROOM_CATALOGS.find((c) => c.id === catalogId);
  if (catalog) activateCatalog(catalog); // before any showroom component reads the shelves

  // Server and first client render agree on this (read once: the showroom changes the URL itself later)
  const searchParams = useSearchParams();
  const [initialStart] = useState(() => startFrom(new URLSearchParams(searchParams?.toString() ?? "")));

  // The wall's shoe images are the first thing on screen on every device: fetch them with the HTML
  if (catalog) {
    // open the connection to the photo server straight away (saves the DNS + TLS round trips)
    if (/^https?:/.test(catalog.assetBase)) {
      // plain <img> (phones) and CORS (3D wall) requests use separate connections: open both
      preconnect(new URL(catalog.assetBase).origin);
      preconnect(new URL(catalog.assetBase).origin, { crossOrigin: "anonymous" });
    }
    sharedCategories.forEach((c) => {
      const g = stageGeometry(c);
      if (!g) return;
      const fetchPriority = "high"; // every shelf is on screen at once
      // phones/tablets show them as plain images; the laptop 3D wall reads them as CORS images —
      // preload each the way it will be used, so the browser never downloads one twice
      preload(g.thumb, { as: "image", fetchPriority, media: "(max-width: 1023.98px)" });
      preload(g.thumb, { as: "image", fetchPriority, media: "(min-width: 1024px)", crossOrigin: "anonymous" });
    });
  }

  const bp = useBreakpoint();
  // null until the screen size is known: the phone/tablet wall is server-rendered meanwhile
  const group = bp === null ? null : bp === "desktop" || bp === "laptop" ? "desktop" : "mobile";

  // A resize across the laptop breakpoint swaps layouts; the new one opens where the URL is now
  const [start, setStart] = useState(initialStart);
  // Some routers (vinext) don't hand the query string to the server render: check the real URL
  // before the first paint after hydration and open the linked shelf if there is one
  useLayoutEffect(() => {
    const actual = startFrom(new URLSearchParams(window.location.search));
    if (actual !== initialStart) setStart(actual);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const settledGroup = useRef<typeof group>(null);
  useEffect(() => {
    if (group === null) return;
    if (settledGroup.current !== null && settledGroup.current !== group) {
      setStart(startFrom(new URLSearchParams(window.location.search)));
    }
    settledGroup.current = group;
  }, [group]);

  const listing = useMemo<ShowroomListing>(
    () => ({
      render: (shelf: Category) => (
        <BrowseRoute
          kind="category"
          gender={gender}
          categorySlug={categorySlug}
          pageTitle={`${shelf.label} — ${pageTitle}`}
          initialProducts={[]}
          initialTotal={0}
          initialFilters={initialFilters}
          lockedSubcategories={shelf.subcategories}
        />
      ),
    }),
    [gender, categorySlug, pageTitle, initialFilters],
  );

  if (!catalog || start === "listing") {
    return (
      <BrowseRoute
        kind="category"
        gender={gender}
        categorySlug={categorySlug}
        pageTitle={pageTitle}
        initialProducts={initialProducts}
        initialTotal={initialTotal}
        initialFilters={initialFilters}
      />
    );
  }

  return (
    <ShowroomListingContext.Provider value={listing}>
      {group === null && (
        <>
          {/* Crawlable content behind the showroom layer: page title and the category's first products */}
          <div className="sr-only">
            <h1>{pageTitle}</h1>
            <ul>
              {initialProducts.map((p) => (
                <li key={p.id}>
                  <Link href={`/product/${p.id}`}>{`${p.brand} ${p.name}`}</Link>
                </li>
              ))}
            </ul>
          </div>
          {/* laptops/desktops: the dark wall colour until the 3D wall takes over */}
          <div className="fixed inset-x-0 bottom-0 top-[var(--header-height,52px)] z-[95] hidden bg-sr-wall lg:block" />
        </>
      )}

      {group === "desktop" ? (
        <DesktopShowroom key={`${catalog.id}-desktop-${start}`} catalogId={catalog.id} initialShelf={start} />
      ) : (
        <MobileShowroom
          key={`${catalog.id}-mobile-${start}`}
          columns={bp === "tablet" ? 3 : bp === "mobile" ? 2 : undefined}
          desktopHidden={group === null}
          initialShelf={start}
        />
      )}
    </ShowroomListingContext.Provider>
  );
}
