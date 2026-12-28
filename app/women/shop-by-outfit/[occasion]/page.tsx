import type { Metadata } from 'next'
import { getOutfitsByGroup } from '@/lib/api'
import { summariseOccasions } from '@/lib/outfits/occasions'
import OutfitOccasionContent, { occasionMetadata } from '@/app/_gender/outfitOccasion'

export const revalidate = 600
export const dynamic = 'force-static'
export const dynamicParams = true

export async function generateStaticParams() {
  const outfits = await getOutfitsByGroup(null, { gender: 'women' }).catch(() => [])
  return summariseOccasions(outfits).map((o) => ({ occasion: encodeURIComponent(o.group) }))
}

interface Props {
  params: Promise<{ occasion: string }>
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { occasion } = await params
  return occasionMetadata('women', decodeURIComponent(occasion))
}

export default async function WomenShopByOutfitOccasionPage({ params }: Props) {
  const { occasion } = await params
  return <OutfitOccasionContent gender="women" group={decodeURIComponent(occasion)} />
}
