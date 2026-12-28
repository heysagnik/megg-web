import type { Gender, Outfit, Product } from '@/lib/api'
import { genderPath } from '@/lib/genderPath'
import { getCdnImageUrl } from '@/lib/image'
import { toTitleCase } from '@/lib/utils'

/**
 * Shop by Outfit — the occasion groups come straight from each outfit's
 * `group_type` (party, wedding, beach, oldmoney, …), so a new group added in
 * the admin panel shows up here without a code change.
 */

/** Display names for group slugs that don't read well title-cased. */
const OCCASION_LABELS: Record<string, string> = {
  oldmoney: 'Old Money',
  under999: 'Under Rs. 999',
  barat: 'Baraat',
}

export function occasionLabel(group: string): string {
  const key = group.trim().toLowerCase()
  return OCCASION_LABELS[key] ?? toTitleCase(key.replace(/[_-]+/g, ' '))
}

export function shopByOutfitPath(gender: Gender): string {
  return genderPath(gender, '/shop-by-outfit')
}

export function occasionPath(gender: Gender, group: string): string {
  return genderPath(gender, `/shop-by-outfit/${encodeURIComponent(group)}`)
}

/**
 * Outfit names carry their occasions in brackets, e.g.
 * "Jacket Black with Pant color White (party , date , travel)".
 * The brackets are catalogue tags, not part of the name a shopper should read.
 */
export function cleanOutfitName(name: string | null | undefined): string {
  return String(name ?? '')
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/[\s.]+$/, '')
    .trim()
}

const toNumber = (value: unknown): number => {
  const n = typeof value === 'number' ? value : parseFloat(String(value ?? ''))
  return Number.isFinite(n) ? n : 0
}

/** An outfit can stand on the runway only with a photo and at least two pieces. */
export function isShowableOutfit(outfit: Outfit): boolean {
  return Boolean(outfit.model_image) && (outfit.products?.length ?? 0) >= 2
}

export function outfitTotal(outfit: Outfit): number {
  return (outfit.products ?? []).reduce((sum, p) => sum + toNumber(p.price), 0)
}

export interface OccasionSummary {
  group: string
  label: string
  count: number
  cover: string
}

/** One card per occasion group: how many outfits it has and a cover photo. */
export function summariseOccasions(outfits: Outfit[]): OccasionSummary[] {
  const byGroup = new Map<string, Outfit[]>()
  for (const outfit of outfits) {
    const group = String(outfit.group_type ?? '').trim()
    if (!group || !isShowableOutfit(outfit)) continue
    const list = byGroup.get(group)
    if (list) list.push(outfit)
    else byGroup.set(group, [outfit])
  }

  return [...byGroup.entries()]
    .map(([group, list]) => ({
      group,
      label: occasionLabel(group),
      count: list.length,
      cover: getCdnImageUrl(list[0].model_image),
    }))
    .sort((a, b) => {
      // Price-band groups are not occasions — keep them at the end.
      const aBand = a.group.startsWith('under') ? 1 : 0
      const bBand = b.group.startsWith('under') ? 1 : 0
      if (aBand !== bBand) return aBand - bBand
      return b.count - a.count || a.label.localeCompare(b.label)
    })
}

// ─── Slim shapes handed to client components ───────────────

export interface RunwayPiece {
  id: string
  name: string
  brand: string
  price: number
  mrp: number | null
  image: string
}

export interface RunwayLook {
  id: string
  name: string
  image: string
  total: number
  pieces: RunwayPiece[]
}

export interface OutfitCardData {
  id: string
  name: string
  image: string
  total: number
  count: number
}

function toPiece(product: Product): RunwayPiece {
  const mrp = toNumber(product.mrp)
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    price: toNumber(product.price),
    mrp: mrp > 0 ? mrp : null,
    image: product.images?.[0] ? getCdnImageUrl(product.images[0]) : '',
  }
}

/** `image` defaults to the outfit photo; curated runways pass their cut-out instead. */
export function toRunwayLook(outfit: Outfit, image = getCdnImageUrl(outfit.model_image)): RunwayLook {
  return {
    id: outfit.id,
    name: cleanOutfitName(outfit.name) || 'Outfit',
    image,
    total: outfitTotal(outfit),
    pieces: (outfit.products ?? []).map(toPiece),
  }
}

export function toOutfitCard(outfit: Outfit): OutfitCardData {
  return {
    id: outfit.id,
    name: cleanOutfitName(outfit.name) || 'Outfit',
    image: getCdnImageUrl(outfit.model_image),
    total: outfitTotal(outfit),
    count: outfit.products?.length ?? 0,
  }
}
