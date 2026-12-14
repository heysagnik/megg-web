'use client'

import { useState, useEffect } from 'react'
import { usePathname } from 'next/navigation'
import Link from 'next/link'
import NavSidebar from './NavSidebar'
import { cn as CN } from '@/lib/utils'
import { genderPath, otherGender } from '@/lib/genderPath'
import { useGender } from '@/lib/useGender'
import { shopByOutfitPath } from '@/lib/outfits/occasions'

export default function Header() {
  const pathname = usePathname()
  const gender = useGender()

  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [headerVisible, setHeaderVisible] = useState(true)

  const isHomePage = pathname === genderPath(gender)
  const onShopByOutfit = pathname.startsWith(shopByOutfitPath(gender))

  /* ── Close sidebar on route change ─────────────────── */
  useEffect(() => {
    setSidebarOpen(false)
  }, [pathname])

  /* ── Homepage scroll-hide behaviour ────────────────── */
  useEffect(() => {
    if (!isHomePage) {
      setHeaderVisible(true)
      return
    }

    const sentinel = document.createElement('div')
    sentinel.className = 'absolute top-[80vh] h-px w-px pointer-events-none'
    document.body.prepend(sentinel)

    const observer = new IntersectionObserver(
      ([entry]) => setHeaderVisible(!entry.isIntersecting),
      { threshold: 0 },
    )
    observer.observe(sentinel)

    return () => {
      observer.disconnect()
      sentinel.remove()
    }
  }, [isHomePage])

  if (pathname.startsWith('/reel')) return null;

  return (
    <>
      {/* ── Header shell ─────────────────────────────────── */}
      <header
        className={CN(
          'sticky top-0 z-[100] transition-opacity duration-400',
          'bg-white/97 backdrop-blur-md border-b border-border',
          headerVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none',
        )}
        aria-hidden={!headerVisible}
        {...(!headerVisible ? { inert: true } : {}) as React.HTMLAttributes<HTMLElement>}
      >
        {/* ── Three-zone bar ─────────────────────────────── */}
        <div className="relative flex items-center justify-between h-[var(--header-height)] pl-5 pr-5">
          {/* LEFT — Hamburger + Shop by Outfit */}
          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={sidebarOpen}
              aria-controls="nav-sidebar"
              className="flex flex-col justify-center items-start gap-[5px] w-7 h-7 bg-transparent border-none cursor-pointer py-[3px] shrink-0"
            >
              <span className="block w-[22px] h-px bg-black" />
              <span className="block w-[22px] h-px bg-black" />
            </button>
            <Link
              href={shopByOutfitPath(gender)}
              aria-current={onShopByOutfit ? 'page' : undefined}
              className="sbo-btn flex items-center justify-center h-8 px-2.5 sm:px-3.5 font-sans text-[0.6rem] sm:text-[0.65rem] tracking-widest uppercase whitespace-nowrap"
            >
              <span className="sm:hidden">Outfits</span>
              <span className="hidden sm:inline">Shop by Outfit</span>
            </Link>
          </div>

          {/* CENTER — Logo */}
          <Link
            href={genderPath(gender)}
            aria-label="MEGG — go to homepage"
            className="absolute left-1/2 -translate-x-1/2 font-serif text-[1.5rem] font-normal tracking-tight uppercase text-black leading-none whitespace-nowrap select-none"
          >
            MEGG
          </Link>

          {/* RIGHT — Gender switch + Search */}
          <div className="flex items-center gap-3.5 shrink-0">
            <Link
              href={genderPath(otherGender(gender))}
              className="hidden sm:flex items-center justify-center h-9 px-2.5 -mr-2.5 font-sans text-[0.65rem] tracking-widest uppercase text-neutral-500 hover:text-black active:text-black transition-colors whitespace-nowrap"
            >
              {otherGender(gender)}
            </Link>
            <Link
              href={`/search?gender=${gender}`}
              aria-label="Search"
              className="flex items-center justify-center w-7 h-7 bg-transparent border-none cursor-pointer shrink-0 text-black hover:opacity-75 transition-opacity p-0"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"
                aria-hidden="true" focusable="false">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.35-4.35" />
              </svg>
            </Link>
          </div>
        </div>
      </header>

      {/* ── Nav sidebar ──────────────────────────────────── */}
      <NavSidebar
        id="nav-sidebar"
        gender={gender}
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
      />
    </>
  )
}
