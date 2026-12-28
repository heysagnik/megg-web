'use client'

import { memo, useEffect, useRef, type CSSProperties } from 'react'
import { preload } from 'react-dom'
import Link from 'next/link'
import type { RunwayLook } from '@/lib/outfits/occasions'
import { RUNWAY_CUTOUT_AR } from '@/lib/outfits/runway'
import { formatPrice } from '@/lib/utils'
import { RunwayEngine } from '@/lib/outfits/runwayEngine'
import './outfitRunway.css'

/* The markup is rendered once and never re-rendered: RunwayEngine owns every
   bit of motion and state on it, exactly as the "Try the Look" runway does. */

/** Model image size: outfit photos are 1023 × 1490; curated cut-outs share a 700 × 1400 canvas. */
const PHOTO = { width: 1023, height: 1490 }
const CUTOUT = { width: 700, height: Math.round(700 / RUNWAY_CUTOUT_AR) }

const TOKENS = {
  '--rw-c-stage': '#ffffff',
  '--rw-c-panel': '#ffffff',
  '--rw-c-text': '#0a0a0a',
  '--rw-c-muted': '#767676',
  '--rw-c-accent': '#0a0a0a',
  '--rw-c-on-accent': '#ffffff',
  '--rw-c-line': '#e8e8e8',
  '--rw-card': '#f2efea',
  '--rw-hf': 'var(--font-serif)',
  '--rw-hw': '400',
  '--rw-h-d': '46px',
  '--rw-h-m': '28px',
  '--rw-sub-d': '12px',
  '--rw-sub-m': '11px',
  '--rw-label-d': '10px',
  '--rw-label-m': '9px',
  '--rw-chip-d': '17px',
  '--rw-chip-m': '16px',
  '--rw-ph-d': '18px',
  '--rw-ph-m': '15px',
  '--rw-pt-size-d': '12px',
  '--rw-pt-size-m': '11px',
  '--rw-price-d': '12px',
  '--rw-price-m': '12px',
  '--rw-total-d': '16px',
  '--rw-total-m': '16px',
  '--rw-thumb-d': '92px',
  '--rw-thumb-m': '62px',
  '--rw-thumb-radius': '0px',
  '--rw-bar-r': '0px',
  '--rw-panel-w': '380px',
  '--rw-panel-pad-d': '32px',
  '--rw-max': 'none',
  '--rw-speed': '5s',
  '--rw-add-radius': '0px',
} as CSSProperties

const productHref = (id: string) => `/product/${id}`

function ModelImage({ look, size }: { look: RunwayLook; size: typeof PHOTO }) {
  return (
    <img
      src={look.image}
      loading="eager"
      decoding="async"
      width={size.width}
      height={size.height}
      draggable={false}
      data-model-image=""
      alt={look.name}
    />
  )
}

function Arrow({ d, width = 26 }: { d: string; width?: number }) {
  return (
    <svg width={width} height="14" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

function Close({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
      <path d="M5 5l14 14M19 5L5 19" />
    </svg>
  )
}

const two = (n: number) => String(n).padStart(2, '0')
const piecesLabel = (n: number) => `${n} ${n === 1 ? 'piece' : 'pieces'}`

function Item({ piece, n }: { piece: RunwayLook['pieces'][number]; n: number }) {
  const href = productHref(piece.id)
  return (
    <li className="rw__item" data-rw-card={n} style={{ '--i': n } as CSSProperties}>
      <a className="rw__media" href={href} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden="true">
        {piece.image && <img src={piece.image} width={400} height={500} loading="lazy" decoding="async" fetchPriority="low" alt="" />}
        <span className="rw__num">{n}</span>
      </a>
      <div className="rw__info">
        <span className="rw__type">{piece.brand}</span>
        <a className="rw__name" href={href} target="_blank" rel="noopener noreferrer" title={piece.name}>
          {piece.name}
        </a>
        <span className="rw__price">
          <span>{formatPrice(piece.price)}</span>
          {piece.mrp !== null && piece.mrp > piece.price && <s>{formatPrice(piece.mrp)}</s>}
        </span>
      </div>
      <a
        className="rw__add rw__go"
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Shop ${piece.brand} ${piece.name}`}
      >
        <Arrow d="M1 7h24M19 1l6 6-6 6" width={20} />
      </a>
    </li>
  )
}

interface Props {
  occasion: string
  backHref: string
  looks: RunwayLook[]
  /** The looks are transparent cut-outs: they stand on the stage instead of showing as photo cards. */
  cutouts: boolean
  onExplore: () => void
}

function OutfitRunway({ occasion, backHref, looks, cutouts, onExplore }: Props) {
  const ref = useRef<HTMLElement>(null)
  const size = cutouts ? CUTOUT : PHOTO
  const ar = size.width / size.height
  const figureStyle = { '--rw-ar': String(ar) } as CSSProperties

  // Fetch every look's image from the document head, before the page's script
  // runs; the front look and its neighbours first. The ring waits for them.
  looks.forEach((look, i) => {
    const near = i <= 1 || i >= looks.length - 1
    preload(look.image, { as: 'image', fetchPriority: near ? 'high' : 'auto' })
  })

  useEffect(() => {
    if (!ref.current) return
    const engine = new RunwayEngine(ref.current)
    engine.init()
    return () => engine.destroy()
  }, [])

  return (
    <section
      ref={ref}
      className={cutouts ? 'rw rw--cutouts has-dividers' : 'rw has-dividers'}
      aria-label={`${occasion} outfits`}
      style={TOKENS}
      data-feel="balanced"
      data-style="ring"
      data-mstyle="ring"
      data-fit="true"
      data-mheight-vh="109"
      data-autoplay="true"
      data-speed="5000"
      data-ar={ar}
    >
      <div className="rw__sticky">
        <div className="rw__grid">
          <div className="rw__left">
            <div className="rw__head">
              <div className="rw__intro">
                <Link className="rw__back" href={backHref}>
                  <Arrow d="M25 7H1M7 1L1 7l6 6" width={18} />
                  Shop by outfit
                </Link>
                <h1 className="rw__title">{occasion}</h1>
                <p className="rw__sub">
                  {looks.length} {looks.length === 1 ? 'look' : 'looks'}, styled head to toe.
                  <span className="rw__sub-more"> Drag to walk the runway, tap a look to see it up close.</span>
                </p>
              </div>
              <span className="rw__sr" aria-live="polite" aria-atomic="true" data-rw-live="" />
            </div>

            <span className="rw__loading" aria-hidden="true" />
            <div
              className="rw__stage"
              data-rw-stage=""
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label={`${occasion} outfits — use arrow keys or swipe to change look`}
            >
              <div className="rw__actors" data-rw-actors="">
                {looks.map((look, i) => (
                  <div className="rw__model" data-rw-model="" aria-hidden="true" key={look.id}>
                    <span className="rw__shadow" />
                    <div className="rw__figure" style={figureStyle}>
                      <div className="rw__art">
                        <ModelImage look={look} size={size} />
                        <button type="button" className="rw__hit" data-rw-go={i} aria-label={`Look ${i + 1}: ${look.name}`} tabIndex={-1} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rw__heroes" data-rw-heroes="">
                {looks.map((look, i) => (
                  <div
                    className={i === 0 ? 'rw__hero is-on' : 'rw__hero'}
                    data-rw-hero=""
                    data-name={look.name}
                    data-label={`Look ${i + 1}: ${look.name}`}
                    key={look.id}
                  >
                    <div className="rw__morph">
                      <span className="rw__shadow" />
                      <div className="rw__figure" style={figureStyle}>
                        <div className="rw__art">
                          <ModelImage look={look} size={size} />
                          <button type="button" className="rw__zoom" data-rw-zoom="" aria-label={`View look: ${look.name}`} tabIndex={-1} />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <span className="rw__cursor" data-rw-cursor="">
                <span className="rw__cursor-in">
                  <svg className="rw__cursor-label rw__cursor-drag" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M9 7 4 12l5 5M15 7l5 5-5 5" />
                  </svg>
                  <svg className="rw__cursor-label rw__cursor-arrow" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M5 12h14M13 6l6 6-6 6" />
                  </svg>
                </span>
              </span>
              <span className="rw__walk">
                <span className="rw__walk-line" />
              </span>
            </div>

            <div className="rw__controls">
              <button type="button" className="rw__icon" data-rw-prev="" aria-label="Previous look">
                <Arrow d="M25 7H1M7 1L1 7l6 6" />
              </button>
              <div className="rw__ticks">
                {looks.map((look, i) => (
                  <button
                    type="button"
                    className="rw__tick"
                    data-rw-tick={i}
                    aria-current={i === 0 ? 'true' : 'false'}
                    aria-label={`Look ${i + 1}: ${look.name}`}
                    key={look.id}
                  >
                    <span className="rw__tick-bar" />
                    <span className="rw__tick-label">
                      {two(i + 1)}
                      <span className="rw__tick-name">{`  ${look.name}`}</span>
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" className="rw__icon rw__auto" data-rw-auto="" aria-pressed="false" aria-label="Autoplay">
                <svg className="rw__i-play" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M7 4.5v15l12.5-7.5z" />
                </svg>
                <svg className="rw__i-pause" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M6.5 4.5h3.5v15H6.5zM14 4.5h3.5v15H14z" />
                </svg>
              </button>
              <button type="button" className="rw__icon" data-rw-next="" aria-label="Next look">
                <Arrow d="M1 7h24M19 1l6 6-6 6" />
              </button>
            </div>

            <div className="rw__lb" data-rw-lb="" data-word="Look" role="region" aria-label="View look" aria-hidden="true">
              <div className="rw__lb-stage" data-rw-lb-stage="" />
              <div className="rw__lb-top">
                <p className="rw__lb-cap">
                  <span className="rw__lb-kicker" data-rw-lb-kicker="" />
                  <span className="rw__lb-name" data-rw-lb-name="" />
                </p>
                <button type="button" className="rw__lb-close" data-rw-zoom-close="" aria-label="Close">
                  <Close size={16} />
                </button>
              </div>
            </div>
          </div>

          <aside className="rw__panel has-rule">
            <div className="rw__panel-inner">
              <div className="rw__panel-head">
                <h2 className="rw__panel-title">In this look</h2>
                <span className="rw__label" data-rw-pieces="" />
              </div>
              {looks.map((look, i) => (
                <div
                  className={i === 0 ? 'rw__look-panel is-in' : 'rw__look-panel'}
                  data-rw-panel={i}
                  data-rw-pieces-text={piecesLabel(look.pieces.length)}
                  hidden={i !== 0}
                  key={look.id}
                >
                  <div className="rw__mhead">
                    <span className="rw__mhead-title">{look.name}</span>
                    <span className="rw__label">{piecesLabel(look.pieces.length)}</span>
                  </div>
                  <ul className="rw__items" role="list">
                    {look.pieces.map((piece, j) => (
                      <Item piece={piece} n={j + 1} key={piece.id} />
                    ))}
                  </ul>
                  <div className="rw__bundle has-rule">
                    <div className="rw__bundle-row">
                      <div className="rw__bundle-copy">
                        <span className="rw__bundle-title">Complete the look</span>
                        <span className="rw__bundle-note">{piecesLabel(look.pieces.length)}, styled together</span>
                      </div>
                      <div className="rw__bundle-price">
                        <strong>{formatPrice(look.total)}</strong>
                      </div>
                    </div>
                    <button type="button" className="rw__cta" onClick={onExplore}>
                      Explore more products
                      <svg className="rw__cta-arrow" width="22" height="12" viewBox="0 0 26 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M1 7h24M19 1l6 6-6 6" />
                      </svg>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </aside>
        </div>
      </div>
    </section>
  )
}

/* Memoised so a parent state change (opening "Explore more") never re-renders
   the markup the engine is driving. */
export default memo(OutfitRunway)
