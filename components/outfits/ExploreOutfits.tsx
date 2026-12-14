'use client'

import { useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import { OUTFIT_GRID_PAGE_SIZE } from '@/lib/constants'
import type { OutfitCardData } from '@/lib/outfits/occasions'
import { Pagination } from '@/components/ui/Pagination'
import OutfitCard from './OutfitCard'

interface Props {
  occasion: string
  outfits: OutfitCardData[]
}

/** URL query key holding the grid page, so refresh and Back reopen the same page. */
const PAGE_PARAM = 'page'

const pageListeners = new Set<() => void>()

function subscribePage(onChange: () => void) {
  pageListeners.add(onChange)
  window.addEventListener('popstate', onChange)
  return () => {
    pageListeners.delete(onChange)
    window.removeEventListener('popstate', onChange)
  }
}

function readPageFromUrl(): number {
  const page = Number(new URLSearchParams(window.location.search).get(PAGE_PARAM))
  return Number.isInteger(page) && page > 1 ? page : 1
}

/** The static HTML always renders page 1; the URL's page takes over on hydration. */
const serverPage = () => 1

/** Writes the page into the URL without a navigation (page 1 keeps the URL clean). */
function writePageToUrl(page: number) {
  const url = new URL(window.location.href)
  if (page > 1) url.searchParams.set(PAGE_PARAM, String(page))
  else url.searchParams.delete(PAGE_PARAM)
  window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`)
  pageListeners.forEach((notify) => notify())
}

/** Every outfit of the occasion, right below the runway (paged grid). */
export default function ExploreOutfits({ occasion, outfits }: Props) {
  const sectionRef = useRef<HTMLElement>(null)
  const urlPage = useSyncExternalStore(subscribePage, readPageFromUrl, serverPage)

  const totalPages = Math.max(1, Math.ceil(outfits.length / OUTFIT_GRID_PAGE_SIZE))
  const page = Math.min(urlPage, totalPages)
  const visible = outfits.slice((page - 1) * OUTFIT_GRID_PAGE_SIZE, page * OUTFIT_GRID_PAGE_SIZE)

  // Refresh, or Back from an outfit, on a later page: open at the grid rather than the runway.
  useLayoutEffect(() => {
    if (readPageFromUrl() > 1) sectionRef.current?.scrollIntoView({ behavior: 'instant', block: 'start' })
  }, [])

  const changePage = (next: number) => {
    writePageToUrl(next)
    sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <section
      ref={sectionRef}
      id="explore-outfits"
      className="mx-auto w-full max-w-[var(--container-max)] scroll-mt-[var(--header-height)] px-[var(--container-px)] pt-4 pb-20 sm:pt-6 lg:pt-8 lg:pb-28"
      aria-label={`All ${occasion} outfits`}
    >
      <div className="mb-8 flex justify-center text-center sm:mb-12">
        <div>
          <p className="text-[10px] uppercase tracking-[0.24em] text-neutral-500 sm:text-xs">Shop by outfit</p>
          <h2 className="mt-2 font-serif text-3xl font-normal tracking-tight text-black sm:text-4xl">
            {occasion} Outfits
          </h2>
          <div className="mx-auto mt-3 h-px w-10 bg-black sm:mt-4 sm:w-14" />
          <p className="mt-4 text-xs tracking-[0.06em] text-neutral-500">
            {outfits.length} {outfits.length === 1 ? 'look' : 'looks'}
          </p>
        </div>
      </div>

      <ul
        role="list"
        className="grid grid-cols-2 gap-x-3 gap-y-8 sm:grid-cols-3 sm:gap-x-5 sm:gap-y-12 lg:grid-cols-4 lg:gap-x-8"
      >
        {visible.map((outfit) => (
          <li key={outfit.id}>
            <OutfitCard outfit={outfit} />
          </li>
        ))}
      </ul>
      <Pagination page={page} totalPages={totalPages} onPageChange={changePage} />
    </section>
  )
}
