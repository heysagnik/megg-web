'use client'

import { useEffect, useRef, type ReactNode } from 'react'

/** Looks loaded while a card is merely on screen: the front one and its two neighbours. */
const FIRST_LOOKS = 3

const warmed = new Set<string>()

/** Fetch images into the browser cache at low priority (each URL once per page). */
function warm(urls: string[]) {
  for (const url of urls) {
    if (warmed.has(url)) continue
    warmed.add(url)
    const img = new Image()
    img.decoding = 'async'
    img.fetchPriority = 'low'
    img.src = url
  }
}

/** Respect the visitor's data saver. */
function saveData(): boolean {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  return Boolean(connection?.saveData)
}

interface Props {
  /** The occasion's runway images, in ring order. */
  images: string[]
  children: ReactNode
}

/**
 * Loads an occasion's runway images in the background so its page opens with
 * them ready: the first looks once the card is on screen and the page is idle,
 * the whole ring as soon as the visitor shows intent (hover, touch or focus).
 * Only runway images, nothing else.
 */
export default function RunwayPrefetch({ images, children }: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el || images.length === 0 || saveData()) return
    const first = images.length > FIRST_LOOKS ? [images[0], images[1], images[images.length - 1]] : images
    let idle = 0
    let timer: ReturnType<typeof setTimeout> | undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return
        io.disconnect()
        const run = () => warm(first)
        if ('requestIdleCallback' in window) idle = requestIdleCallback(run, { timeout: 3000 })
        else timer = setTimeout(run, 1500)
      },
      { rootMargin: '200px 0px' },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      if (idle) cancelIdleCallback(idle)
      clearTimeout(timer)
    }
  }, [images])

  const warmAll = () => {
    if (!saveData()) warm(images)
  }

  return (
    <div ref={ref} onPointerEnter={warmAll} onTouchStart={warmAll} onFocus={warmAll}>
      {children}
    </div>
  )
}
