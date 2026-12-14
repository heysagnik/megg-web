import type { Metadata } from 'next'
import { getOutfitsByGroup, type Gender } from '@/lib/api'
import { occasionPath, shopByOutfitPath, summariseOccasions } from '@/lib/outfits/occasions'
import { occasionCoverOutfitId, runwayCutoutSrc, runwayCutouts } from '@/lib/outfits/runway'
import { OUTFIT_RUNWAY_LOOKS } from '@/lib/constants'
import { getCdnImageUrl } from '@/lib/image'
import { SITE_URL } from '@/lib/seo/jsonld'
import OccasionCard from '@/components/outfits/OccasionCard'
import RunwayPrefetch from '@/components/outfits/RunwayPrefetch'
import ScrollToTop from '@/components/outfits/ScrollToTop'

const GENDER_LABEL: Record<Gender, string> = { men: 'Men', women: 'Women' }

export function shopByOutfitMetadata(gender: Gender): Metadata {
  const noun = gender === 'women' ? "women's" : "men's"
  const url = `${SITE_URL}${shopByOutfitPath(gender)}`
  const description = `Shop complete ${noun} outfits by occasion on MEGG — party, wedding, beach, date night and more. Every look styled head to toe from top brands.`
  return {
    title: 'Shop by Outfit',
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', url, title: 'Shop by Outfit — MEGG', description },
  }
}

export default async function ShopByOutfitContent({ gender }: { gender: Gender }) {
  const outfits = await getOutfitsByGroup(null, { gender }).catch(() => [])
  const occasions = summariseOccasions(outfits)
  const byId = new Map(outfits.map((o) => [o.id, o]))
  // The card shows the original studio photo (grey floor) of the runway's first look.
  const coverPhoto = (group: string, fallback: string) => {
    const id = occasionCoverOutfitId(gender, group)
    const outfit = id ? byId.get(id) : undefined
    return outfit?.model_image ? getCdnImageUrl(outfit.model_image) : fallback
  }
  // The occasion's runway images, loaded in the background so its page opens ready.
  const runwayImages = (group: string) =>
    runwayCutouts(gender, group)
      .slice(0, OUTFIT_RUNWAY_LOOKS)
      .map((cutout) => runwayCutoutSrc(gender, group, cutout))

  return (
    <main className="mx-auto w-full max-w-[var(--container-max)] px-[var(--container-px)] pt-4 pb-20 sm:pt-6 lg:pb-28">
      <ScrollToTop />
      <header className="mb-6 flex flex-col items-center text-center sm:mb-10">
        <p className="text-[10px] uppercase tracking-[0.24em] text-neutral-500 sm:text-xs">
          {GENDER_LABEL[gender]} · Styled head to toe
        </p>
        <h1 className="mt-2 font-serif text-4xl font-normal uppercase leading-none tracking-tight text-black sm:text-5xl lg:text-6xl">
          Shop by Outfit
        </h1>
        <p className="mt-4 text-balance text-[11px] uppercase leading-relaxed tracking-[0.12em] text-neutral-500 sm:text-xs">
          Pick an occasion, walk the looks, shop every piece.
          {occasions.length > 0 && (
            <span className="mt-1 block text-black">{occasions.length} occasions</span>
          )}
        </p>
      </header>

      {occasions.length === 0 ? (
        <p className="py-20 text-center text-sm text-neutral-500">
          Outfits are being styled right now. Please check back soon.
        </p>
      ) : (
        <ul
          role="list"
          className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-10 lg:grid-cols-4 lg:gap-x-6 lg:gap-y-12"
          aria-label="Outfit occasions"
        >
          {occasions.map((occasion, index) => (
            <li key={occasion.group}>
              <RunwayPrefetch images={runwayImages(occasion.group)}>
                <OccasionCard
                  occasion={occasion}
                  index={index}
                  href={occasionPath(gender, occasion.group)}
                  photo={coverPhoto(occasion.group, occasion.cover)}
                  priority={index < 4}
                />
              </RunwayPrefetch>
            </li>
          ))}
        </ul>
      )}
    </main>
  )
}
