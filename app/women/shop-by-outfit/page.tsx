import ShopByOutfitContent, { shopByOutfitMetadata } from '@/app/_gender/shopByOutfit'

export const revalidate = 600
export const dynamic = 'force-static'

export const metadata = shopByOutfitMetadata('women')

export default function WomenShopByOutfitPage() {
  return <ShopByOutfitContent gender="women" />
}
