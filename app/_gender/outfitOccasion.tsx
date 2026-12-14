import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getOutfitWithProducts, getOutfitsByGroup, type Gender, type Outfit } from '@/lib/api'
import {
  isShowableOutfit,
  occasionLabel,
  occasionPath,
  shopByOutfitPath,
  toOutfitCard,
  toRunwayLook,
  type RunwayLook,
} from '@/lib/outfits/occasions'
import { runwayCutoutSrc, runwayCutouts, type RunwayCutout } from '@/lib/outfits/runway'
import { OUTFIT_RUNWAY_LOOKS } from '@/lib/constants'
import { SITE_URL } from '@/lib/seo/jsonld'
import OccasionExperience from '@/components/outfits/OccasionExperience'
import ScrollToTop from '@/components/outfits/ScrollToTop'

export function occasionMetadata(gender: Gender, group: string): Metadata {
  const label = occasionLabel(group)
  const noun = gender === 'women' ? "women's" : "men's"
  const url = `${SITE_URL}${occasionPath(gender, group)}`
  const description = `${label} outfits for ${gender} on MEGG — complete ${noun} looks styled head to toe. Walk the runway and shop every piece.`
  return {
    title: `${label} Outfits`,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title: `${label} Outfits — MEGG`, description },
  }
}

/**
 * The curated cut-outs, in list order. Outfits from other occasions are fetched
 * by ID; any outfit the API no longer returns (inactive, or a product inactive)
 * is skipped, so the runway never shows pieces that can't be shopped.
 */
async function curatedLooks(gender: Gender, group: string, cutouts: RunwayCutout[], outfits: Outfit[]) {
  const byId = new Map(outfits.map((outfit) => [outfit.id, outfit]))
  const looks = await Promise.all(
    cutouts.slice(0, OUTFIT_RUNWAY_LOOKS).map(async (cutout) => {
      const outfit = byId.get(cutout.id) ?? (await getOutfitWithProducts(cutout.id, { gender }).catch(() => null))
      return outfit && isShowableOutfit(outfit) ? toRunwayLook(outfit, runwayCutoutSrc(gender, group, cutout)) : null
    }),
  )
  return looks.filter((look): look is RunwayLook => look !== null)
}

export default async function OutfitOccasionContent({ gender, group }: { gender: Gender; group: string }) {
  const outfits = await getOutfitsByGroup(group, { gender }).catch(() => null)

  if (outfits === null) {
    return (
      <main className="mx-auto max-w-[var(--container-max)] px-[var(--container-px)] py-24 text-center">
        <h1 className="font-serif text-3xl tracking-tight">{occasionLabel(group)}</h1>
        <p className="mt-3 text-sm text-neutral-500">We couldn’t load these outfits. Please refresh and try again.</p>
      </main>
    )
  }

  const showable = outfits.filter(isShowableOutfit)
  const cutouts = runwayCutouts(gender, group)
  const curated = cutouts.length ? await curatedLooks(gender, group, cutouts, showable) : []
  if (showable.length === 0 && curated.length === 0) notFound()

  const label = occasionLabel(group)
  // curated cut-outs when available, otherwise the occasion's photos
  const looks = curated.length ? curated : showable.slice(0, OUTFIT_RUNWAY_LOOKS).map((outfit) => toRunwayLook(outfit))

  return (
    <main>
      <ScrollToTop />
      <OccasionExperience
        key={`${gender}-${group}`}
        occasion={label}
        backHref={shopByOutfitPath(gender)}
        looks={looks}
        cutouts={curated.length > 0}
        outfits={showable.map(toOutfitCard)}
      />
    </main>
  )
}
