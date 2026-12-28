# Performance checks: runway and shoe showroom

Two repeatable tests for the animated sections (the Shop-by-Outfit runway and
the footwear showroom). They live here, apart from the app: own `package.json`,
plain `.mjs` files, so they never touch the app's build, type check or lint.

| Test | What it answers | Tool |
|---|---|---|
| `load/animations.k6.mjs` | Do the pages stay fast and error-free with many shoppers at once? | [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) |
| `smoothness/animations.mjs` | How fast does each animation appear, and does it stay smooth, on a phone, tablet and laptop? | Node + Chrome |

## Run them

```bash
# 1. a production build of the site (same runtime as Cloudflare)
npm run build:vinext
npm run start:vinext            # serves http://127.0.0.1:8787

# 2. in another terminal
cd perf
npm install                     # once (playwright-core only)
npm run smoothness              # phone, tablet, laptop; saves perf/results/*.json
k6 run load/animations.k6.mjs   # ramps to 200 shoppers, then a 500 stress step
```

Options (environment variables):

- `BASE_URL`: another address, e.g. a preview deployment. **Do not aim the load test at the live site** without an agreed cap: every page view is a Worker request.
- `PEAK=200`: size of the stress step (default 500).
- `IMAGES=1`: the load test also downloads each runway's images from the media CDN.
- `PROFILES=phone,laptop`, `OCCASION=wedding`, `GENDER=women`: which devices and pages the smoothness test uses.
- `CHROME_PATH`: Chrome to use if it isn't installed in the usual place.

Run the smoothness test on a real computer (with a graphics card). The script
prints the graphics it ran on. On a machine without a GPU it warns that the
frame rates are a worst case (load times are still valid).

## Results of the proof of concept (27 Dec 2026)

Setup: production build of the development branch, in the Workers runtime
(`wrangler dev`), on a 2-core test machine. The API was a stand-in answering in
80 ms. The images came from an HTTP/2 stand-in for `media.meggfashion.in`.

### Server under load

| | Up to 200 shoppers | Up to 500 shoppers |
|---|---|---|
| Requests served | 10,877 | 11,055 |
| Errors | 0 | 0 |
| API calls caused, in total | 32 | 27 |
| Page time, median / p95 | 1.4 s / 2.9 s | 1.8 s / 10 s |

- **API load doesn't grow with visitors.** Outfit data is cached for 10 minutes, so thousands of page views made about 30 API calls, all on first renders.
- **Runway images cause no server work.** They come straight from the media CDN (Cloudflare cache, free and unmetered on the Free plan). Before the switch, the `/runway` route added 16 Worker requests per runway visit.
- **CPU per page view** (the number that matters on Cloudflare):

  | Page | CPU per view |
  |---|---|
  | Home page (for comparison) | 25 ms |
  | Category page (for comparison) | 23 ms |
  | Occasions list | 21 ms |
  | Runway | 27 ms |
  | Runway, in-app navigation | 15 ms |
  | Men's showroom | 21 ms |
  | Women's showroom | 19 ms |

  The animation pages cost the same as any other page, so they add no special load.
- The waits in the table come from the test machine. One copy of the site is single-threaded and peaked at about 44 page views per second. Cloudflare runs many copies across its data centres, so real capacity is far above this. Treat 44 per second as the figure per copy.

### Devices (smoothness test)

| Device | Runway appears: first / repeat visit | Shoe showroom appears |
|---|---|---|
| Phone (CPU ÷4, 4G 9 Mbps) | 3.1 s / 2.4 s | 1.9 s |
| Tablet (CPU ÷2, Wi-Fi 30 Mbps) | 1.8 s / 1.8 s | 1.0 s |
| Laptop (50 Mbps) | 1.7 s / 1.5 s | 0.5 s |

- All 16 runway images were sharp when it appeared, every time.
- The phone showroom stayed at 60 fps with no dropped frames while swiping.
- The test machine has no GPU, so frames for the blurred runway and the 3D shoe wall were drawn in software. Those frame rates are a worst case and need a real device.
- On the phone, most of the 3.1 s is downloading the page's JavaScript and the 1.6 MB of runway images over 4G.
