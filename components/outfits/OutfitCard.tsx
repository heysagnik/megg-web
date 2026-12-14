import Link from 'next/link'
import type { OutfitCardData } from '@/lib/outfits/occasions'
import { formatPrice } from '@/lib/utils'

interface Props {
  outfit: OutfitCardData
  priority?: boolean
}

/** An outfit in a grid — typography mirrors ProductCard so grids read the same across MEGG. */
export default function OutfitCard({ outfit, priority = false }: Props) {
  const pieces = `${outfit.count} ${outfit.count === 1 ? 'piece' : 'pieces'}`

  return (
    <Link
      href={`/outfits/${outfit.id}`}
      className="group block w-full select-none uppercase tracking-normal text-black outline-none"
      aria-label={`${outfit.name} — ${pieces}`}
    >
      {/* Outfit photos are 2:3 (most) up to 3:4. A 2:3 frame lets every photo fill it
          edge to edge with head and shoes in view: a wider photo only loses a sliver of
          plain backdrop at its sides. */}
      <div className="relative aspect-[2/3] w-full overflow-hidden bg-[#e6e4e1]">
        <img
          src={outfit.image}
          alt={outfit.name}
          width={1023}
          height={1490}
          loading={priority ? 'eager' : 'lazy'}
          fetchPriority={priority ? undefined : 'low'}
          decoding="async"
          draggable={false}
          className="pointer-events-none block h-full w-full object-cover object-center transition-transform duration-700 ease-out sm:group-hover:scale-[1.04]"
        />
      </div>
      <div className="mt-2.5 w-full font-sans">
        <p className="mb-1 truncate text-[0.625rem] font-semibold leading-none tracking-[0.14em] text-neutral-500">
          {pieces}
        </p>
        <h3
          className="block w-full truncate text-[0.725rem] font-normal leading-[1.25] tracking-normal md:text-[0.75rem]"
          title={outfit.name}
        >
          {outfit.name}
        </h3>
        <p className="mt-1.5 text-[0.725rem] font-medium leading-none tabular-nums normal-case md:text-[0.75rem]">
          {formatPrice(outfit.total)}
        </p>
      </div>
    </Link>
  )
}
