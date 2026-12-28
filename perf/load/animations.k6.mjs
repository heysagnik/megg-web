// Load test for the two animated sections: the Shop-by-Outfit runway and the
// footwear showroom. Simulates shoppers who open the occasions page, walk into
// an occasion (runway), move to another one in-app, and visit a shoe showroom.
//
//   k6 run perf/load/animations.k6.mjs                      # local build on :8787
//   BASE_URL=https://staging.example.com k6 run perf/load/animations.k6.mjs
//   PEAK=500 k6 run perf/load/animations.k6.mjs             # stress step size
//   IMAGES=1 k6 run ...                                     # also fetch runway images
//
// Never point it at the live site without a cap you have agreed on: every page
// view is a Worker request (Workers plan limits apply).
import http from 'k6/http'
import { check, group, sleep } from 'k6'
import { Trend } from 'k6/metrics'

const BASE = (__ENV.BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '')
const PEAK = Number(__ENV.PEAK || 500)
const IMAGES = __ENV.IMAGES === '1'

/** Occasions that have a runway (keep in step with lib/outfits/runway.ts). */
const OCCASIONS = {
  men: ['barat', 'under999', 'clubbing', 'reception', 'formal', 'luxury', 'mehndi', 'haldi', 'oldmoney', 'gym', 'winter', 'beach', 'party', 'wedding', 'layering', 'summer'],
  women: ['layering', 'gym', 'ethnic', 'formal', 'winter', 'summer'],
}
const SHOWROOMS = { men: '/category/Shoes', women: '/women/category/Footwear' }
const prefix = (gender) => (gender === 'women' ? '/women' : '')

const runwayPage = new Trend('runway_page_ms', true)
const showroomPage = new Trend('showroom_page_ms', true)
const inAppNav = new Trend('in_app_navigation_ms', true)
const runwayImages = new Trend('runway_images_ms', true)

export const options = {
  scenarios: {
    shoppers: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '45s', target: 200 }, // ramp to the target audience
        { duration: '90s', target: 200 }, // hold
        { duration: '30s', target: PEAK }, // stress step
        { duration: '60s', target: PEAK }, // hold at peak
        { duration: '15s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'], // under 1% errors
    runway_page_ms: ['p(95)<800'],
    showroom_page_ms: ['p(95)<800'],
    in_app_navigation_ms: ['p(95)<800'],
  },
  summaryTrendStats: ['avg', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
}

const pick = (list) => list[Math.floor(Math.random() * list.length)]
const ok = (res, name) => check(res, { [`${name}: 200`]: (r) => r.status === 200 })

export default function shopper() {
  const gender = Math.random() < 0.7 ? 'men' : 'women'
  const p = prefix(gender)

  group('occasions list', () => {
    ok(http.get(`${BASE}${p}/shop-by-outfit`, { tags: { page: 'occasions' } }), 'occasions')
  })
  sleep(1 + Math.random() * 2)

  group('runway (full load)', () => {
    const res = http.get(`${BASE}${p}/shop-by-outfit/${pick(OCCASIONS[gender])}`, { tags: { page: 'runway' } })
    ok(res, 'runway')
    runwayPage.add(res.timings.duration)
    if (IMAGES && res.status === 200) {
      // the cut-outs the page asks for (all from the media CDN)
      const urls = [...new Set(String(res.body).match(/https:[^"'\s]+\/circularRamp\/[^"'\s?]+\.webp\?v=\d+/g) || [])].slice(0, 16)
      const t = Date.now()
      const imgs = http.batch(urls.map((u) => ['GET', u, null, { tags: { page: 'runway-image' } }]))
      imgs.forEach((r) => ok(r, 'runway image'))
      if (urls.length) runwayImages.add(Date.now() - t)
    }
  })
  sleep(2 + Math.random() * 3)

  group('runway (in-app navigation)', () => {
    const res = http.get(`${BASE}${p}/shop-by-outfit/${pick(OCCASIONS[gender])}.rsc`, { tags: { page: 'runway-rsc' } })
    ok(res, 'runway rsc')
    inAppNav.add(res.timings.duration)
  })
  sleep(2 + Math.random() * 3)

  group('shoe showroom', () => {
    const res = http.get(`${BASE}${SHOWROOMS[gender]}`, { tags: { page: 'showroom' } })
    ok(res, 'showroom')
    showroomPage.add(res.timings.duration)
  })
  sleep(1 + Math.random() * 2)
}
