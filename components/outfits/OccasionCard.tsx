import Link from 'next/link'
import type { OccasionSummary } from '@/lib/outfits/occasions'

interface Props {
  occasion: OccasionSummary
  href: string
  /** Position in the grid, shown as "01", "02"… */
  index: number
  /** Studio photo for the card (grey floor). */
  photo: string
  priority?: boolean
}

/** One occasion on the Shop-by-Outfit page: a single full-length look, then its name. */
export default function OccasionCard({ occasion, href, index, photo, priority = false }: Props) {
  const looks = `${occasion.count} ${occasion.count === 1 ? 'look' : 'looks'}`

  return (
    <Link
      href={href}
      className="group block focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-4 focus-visible:outline-black"
      aria-label={`${occasion.label} outfits — ${looks}`}
    >
      {/* Outfit photos are 2:3 (most) up to 3:4: a 2:3 frame shows every one edge to
          edge, head to shoes and floor; a wider photo only loses plain backdrop at the sides. */}
      <div className="relative aspect-[2/3] overflow-hidden bg-[#e6e4e1]">
        <img
          src={photo}
          alt=""
          width={1024}
          height={1536}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? 'high' : 'auto'}
          decoding="async"
          className="absolute inset-0 h-full w-full object-cover object-center transition-transform duration-700 ease-out sm:group-hover:scale-[1.03]"
        />

        <span className="absolute left-3 top-3 z-10 text-[10px] tracking-[0.2em] text-black/55 sm:left-4 sm:top-4 sm:text-[11px]">
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>

      <div className="relative flex items-end justify-between gap-3 pb-3 pt-3.5 sm:pt-4">
        <div className="min-w-0">
          <h2 className="truncate font-serif text-[0.95rem] uppercase leading-tight tracking-[0.06em] text-black sm:text-lg">
            {occasion.label}
          </h2>
          <p className="mt-1 text-[10px] uppercase tracking-[0.18em] text-neutral-500 sm:text-[11px]">{looks}</p>
        </div>
        <span
          aria-hidden="true"
          className="shrink-0 text-base leading-none text-black transition-transform duration-500 ease-out sm:group-hover:translate-x-1"
        >
          &rarr;
        </span>

        {/* hairline that fills with the header button's grey gradient on hover */}
        <span className="absolute inset-x-0 bottom-0 h-px bg-black/10" />
        <span className="absolute bottom-0 left-0 h-px w-full origin-left scale-x-0 bg-[linear-gradient(100deg,#3a3a3a,#a6a6a6_40%,#dcdcdc_60%,#7a7a7a)] transition-transform duration-700 ease-out group-hover:scale-x-100 group-focus-visible:scale-x-100" />
      </div>
    </Link>
  )
}
