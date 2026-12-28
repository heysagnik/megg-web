/**
 * Footwear showroom catalogues — the ONLY file to edit to add or change a showroom.
 *
 * A showroom replaces the plain listing of one Megg category with the glass-shelf wall. Each
 * shelf maps to one or more Megg subcategories (as spelled in the API): picking the shelf
 * filters the category's product listing to those subcategories.
 *
 * Adding a showroom (as women's Footwear was added):
 *   1. Put each item's images in public/showroom/<gender>/<slug>/ (same names as men's) and add a
 *      manifest `lib/showroom/assets.<gender>.json` (produced by the image script).
 *   2. Add an entry to SHOWROOM_CATALOGS below.
 * No component changes are needed.
 */
import type { Gender } from "@/lib/api";
import { MEDIA_ASSETS_BASE } from "@/lib/constants";
import menAssets from "./assets.men.json";
import womenAssets from "./assets.women.json";

/** Each item has three photos: front three-quarter, side and rear (the wall shows the side). */
export type ShoeView = "front-three-quarter" | "side-profile" | "rear";

export interface ImageAsset {
  src: string;
  thumb: string;
  /** width / height of the trimmed cut-out */
  aspect: number;
  /** transparent margin around the product as a fraction of image height (so soles sit exactly on the glass) */
  padY: number;
  /** same margin as a fraction of image width */
  padX: number;
}

export interface ImageVisual {
  kind: "image";
  views: Record<ShoeView, ImageAsset>;
}

/** 3D model display (future). Same props reach ShoeProduct either way. */
export interface ModelVisual {
  kind: "model";
  glb: string;
  poster: ImageAsset;
}

export type CategoryStatus = "ready" | "placeholder";

/** One shelf of the active showroom. */
export interface Category {
  slug: string;
  label: string;
  order: number;
  status: CategoryStatus;
  visual: ImageVisual | ModelVisual | null;
  /** Megg subcategory names this shelf shows (API spelling). */
  subcategories: string[];
  /** Real-world length used to keep every shoe at a consistent scale on the shelf. */
  shoeLengthCm: number;
}

interface ShelfSeed {
  slug: string;
  label: string;
  subcategories: string[];
  shoeLengthCm: number;
}

type Manifest = Record<string, Record<string, { w: number; h: number; aspect: number; padPx?: number }>>;

export interface ShowroomCatalog {
  id: string;
  gender: Gender;
  /** Megg category slug the showroom belongs to (as in /category/<slug>) */
  category: string;
  /** false: defined but not shown yet (the category keeps its plain listing) */
  enabled?: boolean;
  /** Shelves per row on the desktop wall (sum = number of shelves) */
  rows: number[];
  assetBase: string;
  assets: Manifest;
  shelves: ShelfSeed[];
}

/** Where the showroom photos are served from (media CDN: shoeShowroom/<gender>/<slug>/…).
 *  To serve them from the site itself again, use "/showroom" (files in public/showroom). */
const SHOWROOM_CDN = `${MEDIA_ASSETS_BASE}/shoeShowroom`;
/** Part of every photo address: bump it after replacing photos so cached copies are skipped. */
const SHOWROOM_IMAGE_VERSION = 1;

/** Address of one shelf photo (the wall, the zoomed shelf and the warm-up all use this). */
export function showroomPhotoUrl(cat: ShowroomCatalog, slug: string, view: ShoeView): string {
  return `${cat.assetBase}/${slug}/${slug}-${view}.webp?v=${SHOWROOM_IMAGE_VERSION}`;
}

/** The site's own copy of a showroom photo (public/showroom), used if the CDN can't serve it to
 *  the 3D wall — e.g. before the bucket's CORS policy allows this site. */
export function localShowroomCopy(url: string): string | null {
  return url.startsWith(SHOWROOM_CDN) ? `/showroom${url.slice(SHOWROOM_CDN.length)}` : null;
}

export const SHOWROOM_CATALOGS: ShowroomCatalog[] = [
  {
    id: "men-shoes",
    gender: "men",
    category: "Shoes",
    rows: [5, 4, 3],
    assetBase: `${SHOWROOM_CDN}/men`,
    assets: menAssets as Manifest,
    shelves: [
      { slug: "sneakers", label: "Sneakers", subcategories: ["Sneakers", "Canvas"], shoeLengthCm: 29 },
      { slug: "sliders", label: "Sliders", subcategories: ["Sliders"], shoeLengthCm: 28 },
      { slug: "sports-shoes", label: "Sports Shoes", subcategories: ["Sports Shoes"], shoeLengthCm: 29.5 },
      { slug: "kolhapuri", label: "Kolhapuri Chappal", subcategories: ["Kolhapuri Chappal"], shoeLengthCm: 27.5 },
      { slug: "formal-shoes", label: "Formal Shoes", subcategories: ["Formal Shoes"], shoeLengthCm: 30 },
      { slug: "sandals", label: "Sandals", subcategories: ["Sandals"], shoeLengthCm: 28 },
      { slug: "loafers", label: "Loafers", subcategories: ["Loafers"], shoeLengthCm: 29 },
      { slug: "clogs", label: "Clogs", subcategories: ["Clogs"], shoeLengthCm: 28 },
      { slug: "football-shoes", label: "Football Shoes", subcategories: ["Football Shoes"], shoeLengthCm: 29 },
      { slug: "boots", label: "Boots", subcategories: ["Boots"], shoeLengthCm: 30 },
      { slug: "slippers", label: "Slippers", subcategories: ["Slippers"], shoeLengthCm: 27 },
      { slug: "badminton-shoes", label: "Badminton Shoes", subcategories: ["Badminton Shoes"], shoeLengthCm: 29 },
    ],
  },
  {
    // opens from the women's home page "Footwear" tile (/women/category/Footwear)
    id: "women-footwear",
    gender: "women",
    category: "Footwear",
    rows: [5, 4, 3],
    assetBase: `${SHOWROOM_CDN}/women`,
    assets: womenAssets as Manifest,
    shelves: [
      { slug: "heels", label: "Heels", subcategories: ["Heels"], shoeLengthCm: 25 },
      { slug: "flats", label: "Flats", subcategories: ["Flats"], shoeLengthCm: 25 },
      { slug: "slippers", label: "Slippers", subcategories: ["Slippers & Slides"], shoeLengthCm: 25 },
      { slug: "sports-shoes", label: "Sports Shoes", subcategories: ["Sports Shoes"], shoeLengthCm: 26 },
      { slug: "sneakers", label: "Sneakers", subcategories: ["Sneakers"], shoeLengthCm: 26 },
      { slug: "boots", label: "Boots", subcategories: ["Boots"], shoeLengthCm: 25.5 },
      { slug: "clogs", label: "Clogs", subcategories: ["Clogs"], shoeLengthCm: 25.5 },
      { slug: "loafers", label: "Loafers", subcategories: ["Loafers"], shoeLengthCm: 25.5 },
      { slug: "kolhapuri", label: "Kolhapuri Chappal", subcategories: ["Kolhapuri Chappal"], shoeLengthCm: 25 },
      { slug: "ethnic", label: "Ethnic Footwear", subcategories: ["Ethnic Footwear"], shoeLengthCm: 25 },
      { slug: "sandals", label: "Sandals", subcategories: ["Sandals"], shoeLengthCm: 25 },
      { slug: "wedges", label: "Wedges", subcategories: ["Wedges"], shoeLengthCm: 25 },
    ],
  },
];

/** The showroom for a Megg category page, if it has one. */
export function findShowroomCatalog(gender: Gender, category: string): ShowroomCatalog | undefined {
  const slug = category.toLowerCase();
  return SHOWROOM_CATALOGS.find(
    (c) => c.enabled !== false && c.gender === gender && c.category.toLowerCase() === slug,
  );
}

/* ------------------------------------------------------------------ */
/* Active catalogue: the showroom components read these live bindings. */

const VIEWS: ShoeView[] = ["front-three-quarter", "side-profile", "rear"];

/** Upper bound on shelves per showroom (sizes the per-frame animation buffers). */
export const MAX_SHELVES = 16;

/** Shelves of the showroom currently on screen (filled by activateCatalog). */
export const categories: Category[] = [];
/** Desktop wall rows of the active showroom. */
export const activeLayout = { rows: [5, 4, 3] as number[] };
let activeId: string | null = null;

function imageVisual(cat: ShowroomCatalog, slug: string): ImageVisual | null {
  const entry = cat.assets[slug];
  if (!entry) return null;
  const views = {} as Record<ShoeView, ImageAsset>;
  for (const view of VIEWS) {
    const meta = entry[view];
    if (!meta) return null;
    // one file per view: the same image serves the wall and the zoomed shelf
    const url = showroomPhotoUrl(cat, slug, view);
    views[view] = {
      src: url,
      thumb: url,
      aspect: meta.aspect,
      padY: (meta.padPx ?? 0) / meta.h,
      padX: (meta.padPx ?? 0) / meta.w,
    };
  }
  return { kind: "image", views };
}

/** Make `cat` the showroom on screen. Idempotent; call before rendering the showroom. */
export function activateCatalog(cat: ShowroomCatalog) {
  if (activeId === cat.id) return;
  activeId = cat.id;
  const shelves = cat.shelves.slice(0, MAX_SHELVES).map<Category>((s, i) => {
    const visual = imageVisual(cat, s.slug);
    return { ...s, order: i + 1, visual, status: visual ? "ready" : "placeholder" };
  });
  categories.splice(0, categories.length, ...shelves);
  activeLayout.rows = cat.rows;
}

/** Shelf whose subcategories cover every selected subcategory (-1 if none does, or none selected). */
export function shelfForSubcategories(selected: string[]): number {
  if (!selected.length) return -1;
  const want = selected.map((s) => s.toLowerCase());
  return categories.findIndex((c) => {
    const own = new Set(c.subcategories.map((s) => s.toLowerCase()));
    return want.every((s) => own.has(s));
  });
}
