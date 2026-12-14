'use client'

import { useCallback } from 'react'
import type { OutfitCardData, RunwayLook } from '@/lib/outfits/occasions'
import OutfitRunway from './OutfitRunway'
import ExploreOutfits from './ExploreOutfits'

interface Props {
  occasion: string
  backHref: string
  looks: RunwayLook[]
  /** The looks are transparent cut-outs rather than photos. */
  cutouts: boolean
  outfits: OutfitCardData[]
}

/** The occasion page: the runway, then every outfit of the occasion right below it. */
export default function OccasionExperience({ occasion, backHref, looks, cutouts, outfits }: Props) {
  // The runway's "Explore more products" jumps down to the grid.
  const openExplore = useCallback(() => {
    document.getElementById('explore-outfits')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  return (
    <>
      <OutfitRunway occasion={occasion} backHref={backHref} looks={looks} cutouts={cutouts} onExplore={openExplore} />
      <ExploreOutfits occasion={occasion} outfits={outfits} />
    </>
  )
}
