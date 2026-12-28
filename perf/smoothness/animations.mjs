// Device smoothness test for the two animated sections: the Shop-by-Outfit
// runway and the footwear showroom. For each device profile (CPU and network
// slowed down like a real phone, tablet or laptop) it measures:
//   - how long until the animation is on screen, first visit and repeat visit
//   - frame timing while the user swipes / scrolls: dropped frames, worst frame
//
//   node perf/smoothness/animations.mjs                        # local build on :8787
//   BASE_URL=https://staging.example.com node perf/smoothness/animations.mjs
//   PROFILES=phone,laptop OCCASION=wedding node perf/smoothness/animations.mjs
//
// Needs Chrome (or CHROME_PATH). Results are printed and saved to perf/results/.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const BASE = (process.env.BASE_URL || 'http://127.0.0.1:8787').replace(/\/$/, '')
const OCCASION = process.env.OCCASION || 'winter'
/** Hosts to answer with a small placeholder image (e.g. a product CDN the test machine can't reach). */
const STUB_HOSTS = (process.env.STUB_HOSTS || '').split(',').filter(Boolean)
const EXTRA_ARGS = (process.env.CHROME_ARGS || '').split(' ').filter(Boolean)

const MB = 1024 * 1024
const PROFILES = {
  // mid-range Android phone on 4G
  phone: { viewport: { width: 390, height: 844 }, dpr: 3, mobile: true, cpu: 4, net: { latency: 70, down: 9 * MB / 8, up: 3 * MB / 8 } },
  // tablet on good Wi-Fi
  tablet: { viewport: { width: 820, height: 1180 }, dpr: 2, mobile: true, cpu: 2, net: { latency: 30, down: 30 * MB / 8, up: 10 * MB / 8 } },
  // laptop on broadband
  laptop: { viewport: { width: 1440, height: 900 }, dpr: 1, mobile: false, cpu: 1, net: { latency: 20, down: 50 * MB / 8, up: 20 * MB / 8 } },
}
const selected = (process.env.PROFILES || 'phone,tablet,laptop').split(',').filter((p) => PROFILES[p])

const PLACEHOLDER = Buffer.from(
  'UklGRiQAAABXRUJQVlA4IBgAAAAwAQCdASoBAAEAAwA0JaQAA3AA/vuUAAA=', 'base64') // 1×1 webp

/** Frame recorder injected into the page: rAF timestamps while a test step runs. */
const FRAME_RECORDER = () => {
  window.__frames = { on: false, t: [] }
  const tick = (now) => {
    if (window.__frames.on) window.__frames.t.push(now)
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}

function frameStats(times) {
  const d = times.slice(1).map((t, i) => t - times[i])
  if (!d.length) return { frames: 0 }
  const sorted = [...d].sort((a, b) => a - b)
  const budget = 1000 / 60
  return {
    frames: d.length,
    avgFps: Math.round(1000 / (d.reduce((a, b) => a + b, 0) / d.length)),
    dropped: d.filter((x) => x > budget * 1.5).length, // a frame that took > 25 ms
    droppedPct: +((100 * d.filter((x) => x > budget * 1.5).length) / d.length).toFixed(1),
    p95FrameMs: +sorted[Math.floor(sorted.length * 0.95)].toFixed(1),
    worstFrameMs: +sorted[sorted.length - 1].toFixed(1),
  }
}

async function newPage(browser, profile) {
  const p = PROFILES[profile]
  const context = await browser.newContext({
    viewport: p.viewport, deviceScaleFactor: p.dpr, isMobile: p.mobile, hasTouch: p.mobile,
    userAgent: p.mobile ? 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36' : undefined,
  })
  for (const host of STUB_HOSTS) {
    await context.route(`https://${host}/**`, (route) => route.fulfill({ status: 200, contentType: 'image/webp', body: PLACEHOLDER }))
  }
  await context.addInitScript(FRAME_RECORDER)
  const page = await context.newPage()
  const cdp = await context.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: p.cpu })
  await cdp.send('Network.enable')
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false, latency: p.net.latency, downloadThroughput: p.net.down, uploadThroughput: p.net.up,
  })
  return { context, page, cdp, p }
}

/** Close the "open in app" prompt phones may show, so it doesn't cover the animation. */
async function dismissAppPrompt(page) {
  const later = page.getByText('Continue on web')
  if (await later.count() && await later.first().isVisible()) await later.first().click()
}

async function record(page, run) {
  await page.evaluate(() => { window.__frames.t = []; window.__frames.on = true })
  await run()
  const t = await page.evaluate(() => { window.__frames.on = false; return window.__frames.t })
  return frameStats(t)
}

/** A horizontal swipe: touch on phones/tablets, mouse drag on laptops. */
async function swipe(page, cdp, p, box, dx) {
  const y = box.y + box.height * 0.55
  const x0 = box.x + box.width / 2 + (dx < 0 ? box.width * 0.2 : -box.width * 0.2)
  const steps = 10
  if (p.mobile) {
    const at = (x) => [{ x, y, id: 1, radiusX: 4, radiusY: 4, force: 1 }]
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(x0) })
    for (let i = 1; i <= steps; i++) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(x0 + (dx * i) / steps) })
      await page.waitForTimeout(16)
    }
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  } else {
    await page.mouse.move(x0, y)
    await page.mouse.down()
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(x0 + (dx * i) / steps, y)
      await page.waitForTimeout(16)
    }
    await page.mouse.up()
  }
}

async function runway(browser, profile) {
  const { context, page, cdp, p } = await newPage(browser, profile)
  const prefix = process.env.GENDER === 'women' ? '/women' : ''
  const url = `${BASE}${prefix}/shop-by-outfit/${OCCASION}`
  const visit = async () => {
    const t0 = Date.now()
    await page.goto(url, { waitUntil: 'commit' })
    await page.waitForSelector('.rw.is-revealed', { timeout: 30000 })
    const shownMs = Date.now() - t0
    const looks = await page.evaluate(() => ({
      looks: document.querySelectorAll('.rw__actors [data-rw-model]:not([data-rw-clone])').length,
      sharp: document.querySelectorAll('.rw__actors img.is-decoded').length,
      all: document.querySelectorAll('.rw__actors img').length,
    }))
    return { shownMs, ...looks }
  }
  const first = await visit()
  await dismissAppPrompt(page)
  const stage = await page.locator('.rw__stage').boundingBox()
  await page.waitForTimeout(1200) // let the intro settle
  const swipes = await record(page, async () => {
    for (let i = 0; i < 6; i++) {
      await swipe(page, cdp, p, stage, i % 3 === 2 ? 0.3 * stage.width : -0.3 * stage.width)
      await page.waitForTimeout(650)
    }
  })
  const repeat = await visit() // same browser: images now come from its cache
  await context.close()
  return { first, repeat, swipes }
}

async function showroom(browser, profile) {
  const { context, page, cdp, p } = await newPage(browser, profile)
  const url = `${BASE}${process.env.GENDER === 'women' ? '/women/category/Footwear' : '/category/Shoes'}`
  const visit = async () => {
    const t0 = Date.now()
    await page.goto(url, { waitUntil: 'commit' })
    await page.waitForLoadState('load', { timeout: 60000 })
    // shown once its photos have arrived: phones/tablets show them as images,
    // wide screens draw them on the 3D wall (a canvas) once all are in
    const wall = p.viewport.width >= 1024
    let shownMs = 0
    await page.waitForFunction((wall) => {
      const shoes = performance.getEntriesByType('resource').filter((e) => e.name.includes('/shoeShowroom/'))
      if (!shoes.length) return false
      if (wall) {
        const quiet = performance.now() - Math.max(...shoes.map((e) => e.responseEnd)) > 400
        return !!document.querySelector('canvas') && quiet
      }
      const imgs = [...document.querySelectorAll('img')].filter((i) => i.currentSrc.includes('/shoeShowroom/'))
      return imgs.length > 0 && imgs.every((i) => i.complete && i.naturalWidth)
    }, wall, { timeout: 45000, polling: 100 })
    shownMs = Date.now() - t0 - (wall ? 400 : 0)
    const info = await page.evaluate(() => ({
      photos: performance.getEntriesByType('resource').filter((e) => e.name.includes('/shoeShowroom/')).length,
      webgl: !!document.querySelector('canvas'),
    }))
    return { shownMs, ...info }
  }
  const first = await visit()
  await dismissAppPrompt(page)
  await page.waitForTimeout(1500)
  const vp = p.viewport
  const box = { x: 0, y: vp.height * 0.25, width: vp.width, height: vp.height * 0.5 }
  const interaction = await record(page, async () => {
    if (p.mobile) {
      for (let i = 0; i < 4; i++) { await swipe(page, cdp, p, box, -0.45 * vp.width); await page.waitForTimeout(700) }
    } else {
      // move across the wall (hover highlights) and scroll a little
      for (let i = 0; i <= 30; i++) { await page.mouse.move(vp.width * (0.1 + 0.8 * (i / 30)), vp.height * 0.5); await page.waitForTimeout(30) }
      await page.mouse.wheel(0, 400); await page.waitForTimeout(600)
      await page.mouse.wheel(0, -400); await page.waitForTimeout(600)
    }
  })
  const repeat = await visit()
  await context.close()
  return { first, repeat, interaction }
}

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  channel: process.env.CHROME_PATH ? undefined : 'chrome',
  args: ['--no-sandbox', ...EXTRA_ARGS],
})
const probe = await browser.newPage()
const renderer = await probe.evaluate(() => {
  const gl = document.createElement('canvas').getContext('webgl')
  const ext = gl && gl.getExtension('WEBGL_debug_renderer_info')
  return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown'
})
await probe.close()
const softwareGpu = /swiftshader|llvmpipe|software/i.test(renderer)
console.log(`graphics: ${renderer}`)
if (softwareGpu) console.log('  ⚠ no GPU on this machine: frame rates below are a worst case (load times are still valid)')
const results = { base: BASE, occasion: OCCASION, at: new Date().toISOString(), renderer, softwareGpu, profiles: {} }
for (const profile of selected) {
  results.profiles[profile] = { runway: await runway(browser, profile), showroom: await showroom(browser, profile) }
  const r = results.profiles[profile]
  console.log(`\n${profile.toUpperCase()}  (CPU ÷${PROFILES[profile].cpu}, ${Math.round((PROFILES[profile].net.down * 8) / MB)} Mbps)`)
  console.log(`  runway   first ${r.runway.first.shownMs} ms (${r.runway.first.sharp}/${r.runway.first.all} images in) · repeat ${r.runway.repeat.shownMs} ms`)
  console.log(`           swiping: ${r.runway.swipes.avgFps} fps, ${r.runway.swipes.dropped} dropped of ${r.runway.swipes.frames} (${r.runway.swipes.droppedPct}%), p95 ${r.runway.swipes.p95FrameMs} ms, worst ${r.runway.swipes.worstFrameMs} ms`)
  console.log(`  showroom first ${r.showroom.first.shownMs} ms (${r.showroom.first.photos} photos, ${r.showroom.first.webgl ? '3D wall' : 'mobile stage'}) · repeat ${r.showroom.repeat.shownMs} ms`)
  console.log(`           interacting: ${r.showroom.interaction.avgFps} fps, ${r.showroom.interaction.dropped} dropped of ${r.showroom.interaction.frames} (${r.showroom.interaction.droppedPct}%), p95 ${r.showroom.interaction.p95FrameMs} ms, worst ${r.showroom.interaction.worstFrameMs} ms`)
}
await browser.close()
const dir = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'results')
fs.mkdirSync(dir, { recursive: true })
const file = path.join(dir, `smoothness-${results.at.replace(/[:.]/g, '-')}.json`)
fs.writeFileSync(file, JSON.stringify(results, null, 2))
console.log(`\nsaved ${file}`)
