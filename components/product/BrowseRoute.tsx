'use client'

import { useMemo } from 'react'
import { useSearchParams } from 'next/navigation'
import {
  genderFromSearchParams,
  type AvailableFilters,
  type Gender,
  type Product,
} from '@/lib/api'
import { useBrowsePage } from '@/hooks/useBrowsePage'
import BrowseLayout from '@/components/product/BrowseLayout'
import {
  BROWSE_ROUTES,
  initialBrowseFilters,
  makeCategoryFetcher,
  type BrowseKind,
  type BrowseRouteConfig,
} from '@/lib/browseRoutes'

export interface BrowseRouteProps {
  kind: BrowseKind
  /** URL category slug for `kind === 'category'` (ignored otherwise). */
  categorySlug?: string
  /** Gender scope from the `[gender]` route segment. */
  gender: Gender
  /** Keyword-bearing page title rendered as a screen-reader-only `<h1>`. */
  pageTitle: string
  initialProducts: Product[]
  initialTotal: number
  initialFilters: AvailableFilters
  /** Footwear showroom: the list is pinned to these subcategories (chosen in the showroom strip),
   *  and the layout's own subcategory navigation is hidden. Omitted everywhere else. */
  lockedSubcategories?: string[]
}

/**
 * Single client component used by every catalog browse route page.
 * Resolves the route config from `BROWSE_ROUTES`, threads the URL
 * search-params + (for category routes) the slug, and renders
 * `<BrowseLayout>` exactly the same way across `/products`,
 * `/category/[slug]`, and `/under699`.
 *
 * Each route's server page is now a thin shell that does the SSR
 * fetch and passes initial data in.
 */
export default function BrowseRoute({
  kind,
  categorySlug,
  gender: routeGender,
  pageTitle,
  initialProducts,
  initialTotal,
  initialFilters,
  lockedSubcategories,
}: BrowseRouteProps) {
  const searchParams = useSearchParams()
  const gender = searchParams?.get('gender') ? genderFromSearchParams(searchParams, routeGender) : routeGender
  const scope = { gender }

  // Resolve the per-route config + slot in any runtime override (slug).
  const config = useMemo<BrowseRouteConfig>(
    () => {
      if (kind === 'category') {
        if (!categorySlug) {
          throw new Error('BrowseRoute kind="category" requires categorySlug')
        }
        return {
          fetch: makeCategoryFetcher(categorySlug),
          resolveNav: (_filters, avail) => avail.subcategories ?? [],
          navFilterKey: 'subcategory',
          initialPageIsFiltered: (url) =>
            !!(
              url?.get('subcategory') ||
              url?.get('color') ||
              url?.get('brand') ||
              url?.get('sort') ||
              url?.get('maxPrice')
            ),
        }
      }
      const cfg = BROWSE_ROUTES[kind]
      if (!cfg) throw new Error(`Unknown browse kind: ${kind}`)
      return cfg
    },
    [kind, categorySlug],
  )

  const initialPageIsFiltered =
    !!lockedSubcategories || (config.initialPageIsFiltered?.(searchParams ?? null) ?? false)

  const urlFilters = initialBrowseFilters(searchParams ?? null)
  const state = useBrowsePage({
    initialProducts,
    initialTotal,
    initialFilters,
    initialClientFilters: lockedSubcategories ? { ...urlFilters, subcategory: lockedSubcategories } : urlFilters,
    initialPageIsFiltered,
    fetcher: (page, f) => config.fetch(page, f, scope),
  })
  const onFilterChange = lockedSubcategories
    ? (next: typeof state.filters) => state.changeFilters({ ...next, subcategory: lockedSubcategories })
    : state.changeFilters

  const navOptions = useMemo(
    () => config.resolveNav(state.filters, state.avail),
    [config, state.filters, state.avail],
  )

  return (
    <BrowseLayout
      gender={gender}
      pageTitle={pageTitle}
      products={state.products}
      total={state.total}
      loading={state.loading}
      page={state.page}
      totalPages={state.totalPages}
      filters={state.filters}
      avail={state.avail}
      filterOpen={state.filterOpen}
      showMbar={state.showMbar}
      footerIntersecting={state.footerIntersecting}
      navOptions={navOptions}
      navFilterKey={config.navFilterKey}
      onFilterChange={onFilterChange}
      onPageChange={state.changePage}
      onOpenFilterPanel={() => state.setFilterOpen(true)}
      onCloseFilterPanel={() => state.setFilterOpen(false)}
      hideNav={!!lockedSubcategories}
    />
  )
}
