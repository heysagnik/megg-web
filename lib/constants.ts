/**
 * App-wide constants. Single source of truth — names here must
 * remain self-explanatory so a grep finds the one canonical value.
 */

/** Page size for every catalog browse API request. */
export const BROWSE_PAGE_SIZE = 24

/** ScrollY threshold (px) past which the mobile sticky bar starts auto-hiding. */
export const MOBILE_BAR_MIN_SCROLL_Y = 100

/** Idle ms after last scroll before re-showing the mobile bar. */
export const MOBILE_BAR_IDLE_SHOW_MS = 150

/**
 * Shared 2/3-col product grid sizing — single source of truth so BrowseLayout
 * (catalog pages) and the PDP's "You May Also Like" shelf never drift apart.
 */
export const PRODUCT_GRID_CLASS =
  'grid grid-cols-2 md:grid-cols-3 gap-x-5 sm:gap-x-8 md:gap-x-12 lg:gap-x-14 gap-y-12 sm:gap-y-16 md:gap-y-24 lg:gap-y-28'

/** Outfits standing in the Shop-by-Outfit runway ring on an occasion page. */
export const OUTFIT_RUNWAY_LOOKS = 16

/** Outfits per page in an occasion's "Explore more products" grid. */
export const OUTFIT_GRID_PAGE_SIZE = 12

/**
 * Site artwork on the media CDN (Cloudflare-cached): Shop-by-Outfit runway
 * cut-outs (`circularRamp/`) and footwear showroom photos (`shoeShowroom/`).
 */
export const MEDIA_ASSETS_BASE = 'https://media.meggfashion.in/web_hero'
