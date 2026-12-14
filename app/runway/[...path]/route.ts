import { RUNWAY_IMAGE_ORIGIN } from '@/lib/outfits/runway'

export const runtime = 'edge'

/** `<gender>/<occasion>/<outfit id>.webp`: nothing else is served from here. */
const CUTOUT_PATH = /^(men|women)\/[a-z0-9-]+\/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\.webp$/

/**
 * Runway cut-outs, served from the site's own origin. The images live in the R2
 * bucket; served from here they share the page's HTTP/2 connection (the bucket's
 * public r2.dev address is HTTP/1.1, so the browser fetched them ~6 at a time),
 * are kept in Cloudflare's edge cache, and are cached by browsers for a year.
 * The `?v=` in each URL (lib/outfits/runway.ts) changes when an image is replaced.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ path: string[] }> }) {
  const key = (await params).path.join('/')
  if (!CUTOUT_PATH.test(key)) return new Response('Not found', { status: 404 })

  let upstream: Response
  try {
    upstream = await fetch(`${RUNWAY_IMAGE_ORIGIN}/${key}`, {
      // Cloudflare edge cache for the bucket fetch (ignored outside Workers)
      cf: { cacheEverything: true, cacheTtl: 31536000 },
    } as RequestInit)
  } catch {
    return new Response('Image unavailable', { status: 502, headers: { 'Cache-Control': 'no-store' } })
  }
  if (!upstream.ok || !upstream.body) {
    return new Response('Not found', {
      status: upstream.status === 404 ? 404 : 502,
      headers: { 'Cache-Control': 'no-store' },
    })
  }

  const headers = new Headers({
    'Content-Type': 'image/webp',
    'Cache-Control': 'public, max-age=31536000, immutable',
  })
  const etag = upstream.headers.get('etag')
  if (etag) headers.set('ETag', etag)
  const length = upstream.headers.get('content-length')
  if (length) headers.set('Content-Length', length)
  return new Response(upstream.body, { headers })
}
