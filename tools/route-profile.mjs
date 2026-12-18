import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
const label = process.argv[2]
assert.match(label, /^[a-z0-9-]+$/)
const dir = 'artifacts/profile-' + label
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5356 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  const p = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    deviceScaleFactor: 1,
  })
  p.on('pageerror', (e) => console.log(String(e).slice(0, 190)))
  await p.addInitScript(() => {
    window.journal = []
    window.long = []
    let last = 0
    const raf = (t) => {
      if (last && window.trace) window.journal.push([t, t - last])
      last = t
      requestAnimationFrame(raf)
    }
    requestAnimationFrame(raf)
    if (PerformanceObserver.supportedEntryTypes.includes('longtask'))
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) window.long.push([e.startTime, e.duration])
      }).observe({ type: 'longtask', buffered: true })
    window.addEventListener('xiang-frame', ({ detail: s }) => {
      if (window.trace)
        window.trace.push({
          t: performance.now(),
          dt: s.delta,
          cpu: s.cpuMs,
          gpu: s.gpuMs,
          draw: s.draw,
          tri: s.tri,
          bytes: s.bytes,
          z: xiang.state.z,
          actors: xiang.traffic.count.people,
          cars: xiang.traffic.count.cars,
          phase: window.phase,
          parts: s.stages ?? null,
        })
    })
  })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.ready, undefined, { timeout: 60000 })
  const load = await p.evaluate(() => ({
    ready: performance.now(),
    assets: performance
      .getEntriesByType('resource')
      .filter((v) => /glb|ktx2|xiang.json/.test(v.name))
      .map((r) => [r.name.split('/').pop(), r.startTime, r.duration, r.transferSize]),
  }))
  await p.tap('#play')
  const setup = await p.evaluate(() => {
    xiang.settings.dynamic = false
    xiang.settings.frameLimit = 60
    xiang.settings.cameraCar = 1
    Object.assign(xiang.opt, { hour: 17.52, rain: 0, wet: 0.74, cycle: 0 })
    document.querySelector('#quality').selectedIndex = 2
    document.querySelector('#quality').dispatchEvent(new Event('change'))
    return {
      detail: xiang.textureReport(),
      backend: stats.backend,
      viewport: [innerWidth, innerHeight, devicePixelRatio],
      fov: xiang.opt.fov,
      buffer: [world.width, world.height],
      q: xiang.opt.quality,
      cars: xiang.opt.traffic,
      people: xiang.opt.crowd,
      hour: xiang.opt.hour,
      rain: xiang.opt.rain,
      wet: xiang.opt.wet,
      camera: xiang.settings.cameraCar,
    }
  })
  await p.waitForTimeout(1400)
  const cdp = await p.context().newCDPSession(p)
  async function press(s) {
    const b = await p.locator(s).boundingBox()
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: b.x + b.width * 0.5, y: b.y + b.height * 0.5 }],
    })
  }
  const up = () => cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  await p.evaluate(() => {
    window.trace = []
    window.phase = 'idle'
  })
  await p.waitForTimeout(1450)
  for (let i = 0; i < (label.includes('long') ? 24 : 3); i++) {
    await p.evaluate((i) => {
      xiang.action('R')
      window.phase = 'start' + i
    }, i)
    await p.waitForTimeout(350)
    await p.evaluate((i) => {
      window.phase = 'drive' + i
    }, i)
    await press('[data-hold=KeyW]')
    await p
      .waitForFunction(() => xiang.state.z > -31, undefined, { timeout: 7100 })
      .catch(async () =>
        console.log(
          'drive limit',
          i,
          await p.evaluate(() => [xiang.state.z, xiang.state.speed, xiang.state.damage]),
        ),
      )
    await up()
    await press('[data-hold=Service]')
    await p
      .waitForFunction(() => Math.abs(xiang.state.speed) < 0.16, undefined, { timeout: 5000 })
      .catch(() => console.log('brake limit', i))
    await up()
    await p.waitForTimeout(350)
  }
  const data = await p.evaluate(() => {
    const samples = window.trace
    window.trace = null
    return { samples, long: window.long, raf: window.journal, errors: window.xiangErrors }
  })
  const quant = (v) => {
    const a = v.filter((n) => Number.isFinite(n)).sort((a, b) => a - b)
    return a.length
      ? Object.fromEntries([0.5, 0.95, 0.99, 1].map((q) => [q, +a[Math.floor((a.length - 1) * q)].toFixed(2)]))
      : null
  }
  const rows = data.samples,
    intervals = rows.map((v) => v.dt)
  const summary = {
    label,
    hash: createHash('sha256').update(fs.readFileSync('dist/index.html')).digest('hex'),
    setup,
    load,
    frames: rows.length,
    seconds: intervals.reduce((a, b) => a + b) / 1000,
    raf: quant(data.raf.map((r) => r[1])),
    dt: quant(intervals),
    main: quant(rows.map((r) => r.cpu)),
    gpu: quant(rows.map((r) => r.gpu)),
    draw: quant(rows.map((r) => r.draw)),
    tri: quant(rows.map((r) => r.tri)),
    over33: intervals.filter((x) => x > 33.34).length,
    over100: intervals.filter((x) => x > 100).length,
    over50: intervals.filter((x) => x > 50).length,
    worst: [...rows].sort((a, b) => b.dt - a.dt).slice(0, 7),
  }
  fs.writeFileSync(dir + '/frames.json', JSON.stringify(data))
  fs.writeFileSync(dir + '/summary.json', JSON.stringify(summary, null, 2))
  console.log({ ...summary, worst: undefined, load: load.ready })
  await p.evaluate(() => xiang.action('R'))
  await p.waitForTimeout(380)
  await p.screenshot({ path: dir + '/drive.jpg' })
  await p.tap('#board')
  await p.waitForTimeout(600)
  const issue = await p.evaluate(() => ({
    mode: xiang.mode(),
    quest: document.querySelector('#quest').textContent,
    dash: document.querySelector('.dash')?.getBoundingClientRect().width,
    buttons: [...document.querySelectorAll('#pedals button')]
      .filter((b) => b.offsetWidth)
      .map((b) => [b.textContent, b.offsetWidth, b.offsetHeight]),
  }))
  console.log(issue)
  fs.writeFileSync(dir + '/walk.json', JSON.stringify(issue))
  await p.screenshot({ path: dir + '/walk.jpg' })
  assert.deepEqual(data.errors, [])
} finally {
  await browser.close()
  server.httpServer.close()
}
