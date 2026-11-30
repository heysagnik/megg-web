/**
 * Browser-history helpers for the footwear showroom.
 *
 * Each showroom step (zoomed shelf, category page) is its own history entry so the phone's Back
 * gesture and the browser Back button step back through the showroom instead of leaving the page.
 *
 * The state object is deliberately a plain `{ showroom }` record: both Next.js and vinext patch
 * `history.pushState` and add their own router metadata to plain objects (copying the router
 * internals over would make them treat the write as one of their own traversals).
 */
import type { Category } from "./catalog";

export type ShowroomStep = "wall" | "zoom" | "category";

/** Listing filters a shelf starts without (a new shelf starts unfiltered, like a fresh category page). */
const LISTING_PARAMS = ["subcategory", "color", "brand", "sort", "maxPrice"];

/** Current URL with the shelf's subcategories as `?subcategory=` (and no other listing filters). */
export function urlForShelf(shelf: Category | null): string {
  const url = new URL(window.location.href);
  LISTING_PARAMS.forEach((k) => url.searchParams.delete(k));
  shelf?.subcategories.forEach((s) => url.searchParams.append("subcategory", s));
  const q = url.searchParams.toString();
  return `${url.pathname}${q ? `?${q}` : ""}${url.hash}`;
}

export function pushStep(step: ShowroomStep, shelf: Category | null = null) {
  window.history.pushState({ showroom: step }, "", urlForShelf(shelf));
}

export function replaceStep(step: ShowroomStep, shelf: Category | null = null) {
  window.history.replaceState({ showroom: step }, "", urlForShelf(shelf));
}
