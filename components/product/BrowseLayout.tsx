'use client'

import type { AvailableFilters, Gender, Product } from '@/lib/api'
import { BROWSE_EMPTY, PRICE_OPTIONS, SORT_OPTIONS, type BrowseFilters, type BrowseNavOption, countVisibleFilters } from '@/lib/browseFilters'
import { PRODUCT_GRID_CLASS } from '@/lib/constants'
import { genderPath } from '@/lib/genderPath'
import { cn } from '@/lib/utils'
import ProductCard from './ProductCard'
import FilterPanel from './FilterPanel'
import CardSkeleton from '@/components/ui/CardSkeleton'
import { Pagination } from '@/components/ui'

const GRID_CLASS =
  `w-full ${PRODUCT_GRID_CLASS} max-w-[1280px] mx-auto px-3 sm:px-4 md:px-6 transition-all duration-300`

const SIDEBAR_CLASS =
  'font-sans hidden md:flex flex-col justify-center w-[160px] xl:w-[180px] shrink-0 px-4 py-8 sticky top-[var(--browse-sticky-top,var(--header-height,52px))] h-[calc(100vh-var(--browse-sticky-top,var(--header-height,52px)))] self-start overflow-y-auto hide-scrollbar'

const MOBILE_TAB_BAR_CLASS =
  'md:hidden sticky top-[var(--header-height,52px)] z-[90] bg-white/97 backdrop-blur-md px-4 pt-1 pb-1 border-b border-neutral-200'

const MOBILE_BOTTOM_BAR_CLASS =
  'md:hidden fixed left-0 right-0 bottom-0 z-[200] bg-black text-white py-3.5 px-4 transition-transform duration-300 ease-[cubic-bezier(0.33,1,0.68,1)] flex items-center justify-center'

const NAV_LIST_CLASS =
  'list-none space-y-2.5 font-sans text-[0.725rem] tracking-wider uppercase text-left'

const navBtnClass = (active: boolean) => cn(
  'bg-transparent border-none p-0 cursor-pointer text-left uppercase transition-colors',
  active ? 'font-bold text-black' : 'text-neutral-400 hover:text-black font-normal',
)

const mobileTabBtnClass = (active: boolean) => cn(
  'font-sans text-[0.7rem] tracking-wider uppercase bg-transparent border-none shrink-0 whitespace-nowrap cursor-pointer p-0 transition-colors',
  active ? 'font-bold text-black' : 'text-neutral-500 font-normal',
)

export interface BrowseLayoutProps {
  gender: Gender
  pageTitle: string
  products: Product[]
  total: number
  loading: boolean
  page: number
  totalPages: number
  filters: BrowseFilters
  avail: AvailableFilters
  filterOpen: boolean
  showMbar: boolean
  footerIntersecting: boolean
  /** Ordered list of options for left sidebar / mobile tabs. */
  navOptions: ReadonlyArray<BrowseNavOption>
  /** Which `filters` field the sidebar/mobile-tab nav reads/writes. */
  navFilterKey: 'category' | 'subcategory'
  onFilterChange: (next: BrowseFilters) => void
  onPageChange: (page: number) => void
  onOpenFilterPanel: () => void
  onCloseFilterPanel: () => void
  /** The page supplies its own subcategory navigation (footwear showroom strip): hide the
   *  sidebar list, the mobile tab strip, subcategory chips and the FilterPanel subcategory group. */
  hideNav?: boolean
}

/**
 * Shared shell for every browse-style catalog page. Owns the left sidebar,
 * right spacer, mobile tab strip, mobile bottom filter bar, the product
 * grid (with skeletons + empty state), and the slide-over FilterPanel.
 */
export default function BrowseLayout({
  gender, pageTitle, products, total, loading, page, totalPages,
  filters, avail,
  filterOpen, showMbar, footerIntersecting,
  navOptions, navFilterKey,
  onFilterChange, onPageChange, onOpenFilterPanel, onCloseFilterPanel,
  hideNav = false,
}: BrowseLayoutProps) {
  // with hideNav the subcategory comes from the page, not from the user's filter choices
  const filterCount = countVisibleFilters(hideNav ? { ...filters, subcategory: [] } : filters)
  const isNavActive = (value: string) => navFilterKey === 'category'
    ? filters.category === value
    : filters.subcategory.includes(value)
  const toggleNav = (value: string) => {
    if (navFilterKey === 'category') {
      onFilterChange({ ...filters, category: filters.category === value ? '' : value })
      return
    }
    onFilterChange({
      ...filters,
      subcategory: filters.subcategory.includes(value)
        ? filters.subcategory.filter(item => item !== value)
        : [...filters.subcategory, value],
    })
  }
  const clearNav = () => onFilterChange({
    ...filters,
    [navFilterKey]: navFilterKey === 'category' ? '' : [],
  })

  const selectedFilters = [
    ...(filters.category ? [{ key: 'category' as const, value: filters.category, label: filters.category }] : []),
    ...(hideNav ? [] : filters.subcategory.map(value => ({ key: 'subcategory' as const, value, label: value }))),
    ...filters.brand.map(value => ({ key: 'brand' as const, value, label: value })),
    ...filters.color.map(value => ({ key: 'color' as const, value, label: value })),
    ...(filters.maxPrice != null ? [{
      key: 'price' as const,
      value: String(filters.maxPrice),
      label: PRICE_OPTIONS.find(option => option.value === filters.maxPrice)?.label ?? `Under Rs ${filters.maxPrice}`,
    }] : []),
  ]

  const removeSelected = (key: (typeof selectedFilters)[number]['key'], value: string) => {
    if (key === 'category') {
      onFilterChange({ ...filters, category: '', subcategory: [], color: [], brand: [] })
    } else if (key === 'price') {
      onFilterChange({ ...filters, maxPrice: null })
    } else {
      onFilterChange({ ...filters, [key]: filters[key].filter(item => item !== value) })
    }
  }

  const sidebarNav = (
    <div className="flex flex-col justify-center my-auto w-full py-6">
      {!hideNav && <ul className={NAV_LIST_CLASS}>
        <li>
          <button
            type="button"
            onClick={clearNav}
            className={navBtnClass(navFilterKey === 'category' ? !filters.category : filters.subcategory.length === 0)}
          >
            VIEW ALL
          </button>
        </li>
        {navOptions.map((opt) => {
          const isActive = isNavActive(opt.name)
          return (
            <li key={opt.name}>
              <button
                type="button"
                onClick={() => toggleNav(opt.name)}
                className={navBtnClass(isActive)}
              >
                {opt.name}
              </button>
            </li>
          )
        })}
      </ul>}

      <div className={hideNav ? undefined : 'mt-8'}>
        <button
          type="button"
          onClick={onOpenFilterPanel}
          className="font-sans text-[0.725rem] tracking-widest uppercase bg-transparent border-none cursor-pointer text-black hover:opacity-75 p-0 text-left flex items-center gap-1.5"
        >
          FILTERS
          {filterCount > 0 && (
            <span className="text-[0.65rem] font-medium text-neutral-400">
              ({filterCount})
            </span>
          )}
        </button>
      </div>
    </div>
  )

  const rightSidebarNav = (
    <div className="flex flex-col justify-center my-auto w-full py-6">
      <p className="font-sans text-[0.625rem] tracking-[0.16em] uppercase text-neutral-400 mb-3 font-medium text-left">
        SORT BY
      </p>
      <ul className={NAV_LIST_CLASS}>
        {SORT_OPTIONS.map(o => {
          const isActive = (filters.sort || 'relevance') === o.value
          return (
            <li key={o.value}>
              <button
                type="button"
                onClick={() => onFilterChange({ ...filters, sort: o.value })}
                className={navBtnClass(isActive)}
              >
                {o.label}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )

  return (
    <div className="flex min-h-[100vh] w-full">
      <h1 className="sr-only">{pageTitle}</h1>
      {/* ── Left sidebar ── */}
      <aside className={SIDEBAR_CLASS}>
        {sidebarNav}
      </aside>

      {/* ── Main catalog ── */}
      <div className="flex-1 min-w-0 py-2 md:py-4">
        {/* Mobile tab strip */}
        {!hideNav && <div className={MOBILE_TAB_BAR_CLASS}>
          <div className="hide-scrollbar flex overflow-x-auto gap-5 py-2">
            <button
              type="button"
              onClick={clearNav}
              className={mobileTabBtnClass(navFilterKey === 'category' ? !filters.category : filters.subcategory.length === 0)}
            >
              ALL
            </button>
            {navOptions.map(opt => (
              <button
                key={opt.name}
                type="button"
                onClick={() => toggleNav(opt.name)}
                className={mobileTabBtnClass(isNavActive(opt.name))}
              >
                {opt.name}
              </button>
            ))}
          </div>
        </div>}

        {selectedFilters.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 px-4 py-3 md:px-6" aria-label="Selected filters">
            {selectedFilters.map(item => (
              <button
                key={`${item.key}:${item.value}`}
                type="button"
                onClick={() => removeSelected(item.key, item.value)}
                aria-label={`Remove ${item.label} filter`}
                className="inline-flex items-center gap-2 border border-neutral-300 bg-white px-2.5 py-1.5 font-sans text-[0.65rem] tracking-wider uppercase text-neutral-700 hover:border-black hover:text-black"
              >
                {item.label}<span aria-hidden="true">×</span>
              </button>
            ))}
            <button
              type="button"
              onClick={() => onFilterChange(BROWSE_EMPTY)}
              className="border-none bg-transparent px-1 py-1.5 font-sans text-[0.65rem] tracking-wider uppercase text-neutral-500 underline underline-offset-2 hover:text-black"
            >
              Clear all
            </button>
          </div>
        )}

        {/* Product grid */}
        <div className={GRID_CLASS}>
          {loading && products.length === 0
            ? Array.from({ length: 20 }).map((_, i) => <CardSkeleton key={i} />)
            : products.map((p, i) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  fetchPriority={i === 0 ? 'high' : 'auto'}
                />
              ))
          }
          {loading && products.length > 0 &&
            Array.from({ length: 3 }).map((_, i) => <CardSkeleton key={`m${i}`} />)
          }
        </div>

        {/* Empty state */}
        {!loading && products.length === 0 && (
          <div className="text-center py-24">
            <p className="font-serif text-[1.5rem] font-light opacity-25 mb-sm">No products found</p>
            <button
              type="button"
              onClick={() => onFilterChange(BROWSE_EMPTY)}
              className="inline-flex items-center justify-center border border-black text-black font-sans text-xs font-medium tracking-wider uppercase px-[2.25rem] py-[0.875rem] hover:bg-black hover:text-white transition"
            >
              Clear filters
            </button>
          </div>
        )}

        <div className="px-4 md:px-0">
          <Pagination page={page} totalPages={totalPages} loading={loading} onPageChange={onPageChange} />
        </div>

        {/* Semantic SEO & Discovery Footer Section */}
        {page >= totalPages && products.length > 0 && (
          <section className="px-4 py-12 mt-12 border-t border-neutral-200 text-neutral-600 max-w-4xl mx-auto normal-case">
            <h2 className="font-serif text-lg font-normal text-black uppercase tracking-wider mb-3">
              {gender === 'women'
                ? "Curated Women's Fashion — Quality Over Quantity"
                : "Curated Men's Fashion — Quality Over Quantity"}
            </h2>
            <p className="font-sans text-xs leading-relaxed text-neutral-600 mb-4">
              {gender === 'women'
                ? "MEGG is India's dedicated fashion discovery platform for modern womenswear. Every item in our catalog — from dresses and co-ord sets to kurtas, skirts and footwear — is handpicked daily from top Indian D2C brands, national labels, and international fashion houses."
                : "MEGG is India's dedicated fashion discovery platform for modern menswear. Every item in our catalog — from oversized T-shirts, premium linen shirts, and baggy denim jeans to chunky sneakers and urban outerwear — is handpicked daily from top Indian D2C brands, national labels, and international fashion houses."}
            </p>
            <p className="font-sans text-xs leading-relaxed text-neutral-600 mb-6">
              Unlike generic marketplaces with unverified duplicate listings, MEGG organizes trending styles with transparent pricing and direct redirection to official brand stores. Explore budget-friendly picks starting under ₹699 or discover daily new arrivals tailored for Indian fashion essentials.
            </p>

            <div className="pt-4 border-t border-neutral-100 flex flex-wrap gap-x-6 gap-y-2 text-[0.725rem] font-sans tracking-wide uppercase text-neutral-500">
              <span className="font-medium text-black">Popular Categories:</span>
              {(gender === 'women'
                ? [
                    { slug: 'Dresses', label: "Women's Dresses" },
                    { slug: 'T-Shirts', label: "Women's T-Shirts" },
                    { slug: 'Jeans', label: "Women's Jeans" },
                    { slug: 'Footwear', label: "Women's Footwear" },
                    { slug: 'Co-ord Sets', label: "Women's Co-ord Sets" },
                  ]
                : [
                    { slug: 'Tshirt', label: "Men's T-Shirts" },
                    { slug: 'Shirt', label: "Men's Shirts" },
                    { slug: 'Jeans', label: "Men's Jeans" },
                    { slug: 'Shoes', label: "Men's Shoes" },
                    { slug: 'Jacket', label: "Men's Jackets" },
                  ]
              ).map((c) => (
                <a key={c.slug} href={genderPath(gender, `/category/${encodeURIComponent(c.slug)}`)} className="hover:text-black transition-colors">
                  {c.label}
                </a>
              ))}
              <a href={genderPath(gender, '/under699')} className="hover:text-black transition-colors font-medium text-black">Under ₹699 Store</a>
            </div>
          </section>
        )}
      </div>

      {/* Mobile bottom bar */}
      <div
        className={MOBILE_BOTTOM_BAR_CLASS}
        style={{
          transform: (showMbar && !footerIntersecting) ? 'translateY(0)' : 'translateY(100%)',
        }}
      >
        <button
          type="button"
          onClick={onOpenFilterPanel}
          className="w-full font-sans text-[0.725rem] tracking-widest uppercase bg-transparent border-none cursor-pointer text-white font-medium text-center"
        >
          FILTERS{filterCount > 0 ? ` (${filterCount})` : ''}
        </button>
      </div>

      {/* Right sidebar with SORT BY */}
      <aside className={SIDEBAR_CLASS}>
        {rightSidebarNav}
      </aside>

      <FilterPanel
        open={filterOpen}
        onClose={onCloseFilterPanel}
        filters={filters}
        avail={hideNav ? { ...avail, subcategories: [] } : avail}
        total={total}
        onChange={onFilterChange}
        onClearAll={() => onFilterChange(BROWSE_EMPTY)}
      />
    </div>
  )
}
