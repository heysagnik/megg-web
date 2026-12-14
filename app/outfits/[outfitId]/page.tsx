import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getOutfit, getProductsByIds } from '@/lib/api'
import { collectionPageLd, SITE_URL } from '@/lib/seo/jsonld'
import JsonLd from '@/components/seo/JsonLd'
import { getCdnImageUrl } from '@/lib/image'
import ProductCard from '@/components/product/ProductCard'
import ScrollToTop from '@/components/outfits/ScrollToTop'

type Props = { params: Promise<{ outfitId: string }> }

/** The outfits API is gender-scoped (defaults to men): fall back to women's outfits. */
const findOutfit = (id: string) =>
  getOutfit(id).catch(() => getOutfit(id, { gender: 'women' }))

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { outfitId } = await params
  const url = `${SITE_URL}/outfits/${outfitId}`
  const outfit = await findOutfit(outfitId).catch(() => null)

  if (!outfit) {
    return {
      title: 'Outfit',
      description: 'A curated outfit look on MEGG.',
      alternates: { canonical: url },
    }
  }

  const description = `${outfit.name} — a curated men's fashion outfit on MEGG featuring ${outfit.product_ids?.length ?? 0} handpicked pieces.`
  const ogImage = outfit.model_image ? getCdnImageUrl(outfit.model_image) : `${SITE_URL}/opengraph-image`

  return {
    title: outfit.name,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: 'website',
      url,
      title: `${outfit.name} — MEGG`,
      description,
      images: [{ url: ogImage, width: 1200, height: 1500, alt: outfit.name }],
    },
    twitter: {
      card: 'summary_large_image',
      site: '@meggfashion',
      title: `${outfit.name} — MEGG`,
      description,
      images: [ogImage],
    },
  }
}

export default async function OutfitPage({ params }: Props) {
  const { outfitId } = await params
  const url = `${SITE_URL}/outfits/${outfitId}`

  let outfit
  try {
    outfit = await findOutfit(outfitId)
  } catch {
    notFound()
  }
  if (!outfit) notFound()

  const products = outfit.products?.length
    ? outfit.products
    : await getProductsByIds(outfit.product_ids || [])

  const jsonLd = collectionPageLd({
    url,
    name: `${outfit.name} — MEGG`,
    description: `${outfit.name} — a curated men's fashion outfit on MEGG.`,
    products: products.map(p => ({ id: p.id, name: p.name })),
    breadcrumb: [
      { name: 'Home', url: SITE_URL },
      { name: outfit.name, url },
    ],
  })

  return (
    <>
      <JsonLd data={jsonLd} />
      <ScrollToTop />
      <article className="bg-white md:flex md:items-start">

        {/* Outfit banner — the whole look (head to shoes) on every screen, in the same 2:3
            frame as the outfit cards: full width on phones, a sticky column below the
            header on larger screens sized so the photo fits the viewport (centred with
            breathing room on laptops). Wider photos only lose plain backdrop at the sides. */}
        <div className="w-full shrink-0 md:sticky md:top-[var(--header-height)] md:w-[min(50vw,calc((100svh-var(--header-height))*2/3))] lg:flex lg:h-[calc(100svh-var(--header-height))] lg:w-[min(46vw,calc((100svh-var(--header-height)-4rem)*2/3+4rem))] lg:items-center lg:justify-center lg:p-8">
          <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#e6e4e1]">
            {outfit.model_image ? (
              <img
                src={outfit.model_image}
                alt={outfit.name}
                width={1024}
                height={1536}
                loading="eager"
                fetchPriority="high"
                className="block h-full w-full object-cover object-center"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-sm text-neutral-400">
                Image not available
              </div>
            )}
          </div>
        </div>

        {/* Shop the look */}
        <div className="w-full min-w-0 md:flex-1 px-[var(--container-px)] py-12 md:py-16 lg:py-20 md:px-2xl">
          
          <p className="text-label text-muted uppercase tracking-[0.1em] mb-2">
            {products.length} {products.length === 1 ? 'Item' : 'Items'}
          </p>
          <h1 className="text-section text-neutral-900 mb-lg">Shop This Look</h1>

          {products.length === 0 ? (
            <div className="py-20 text-center border border-dashed border-neutral-200 rounded-sm">
              <p className="font-sans text-[0.85rem] text-muted tracking-[0.05em] uppercase">
                No products found for this outfit
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-x-4 sm:gap-x-6 md:gap-x-8 gap-y-10 sm:gap-y-14 md:gap-y-16">
              {products.map((p, i) => (
                <ProductCard key={p.id} product={p} fetchPriority={i < 3 ? 'high' : 'auto'} />
              ))}
            </div>
          )}
        </div>
      </article>
    </>
  )
}
