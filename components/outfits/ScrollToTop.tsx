'use client'

import { useLayoutEffect } from 'react'

/** Opens the page at its top, whatever the scroll position of the page we came from. */
export default function ScrollToTop() {
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
  }, [])
  return null
}
