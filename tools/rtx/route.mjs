import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { createServer } from 'node:http'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const [mode = 'probe', count = '6'] = process.argv.slice(2)
assert(['probe', 'sr', 'dlaa', 'standard', 'ultra'].includes(mode))
const cold = process.argv.includes('--cold')
const capture = ['probe', 'sr', 'dlaa'].includes(mode),
  frames = Number(count)
const width = mode === 'probe' ? 1280 : mode === 'sr' ? 2293 : 3440,
  height = mode === 'probe' ? 720 : mode === 'sr' ? 960 : 1440
assert(Number.isInteger(frames) && frames > 0 && frames <= (capture ? 24 : 36000))
const dir = 'artifacts/rtx/' + mode + (cold ? '-cold' : process.argv.includes('--trace') ? '-trace' : '') + '/'
fs.mkdirSync(dir, { recursive: true })
const token = randomBytes(16).toString('hex')
const server = await preview({ preview: { host: '127.0.0.1', port: 5387 } })
const origin = server.resolvedUrls.local[0].slice(0, -1)
const sink = createServer(async (req, res) => {
  const match = req.url.match(/^\/([a-f0-9]+)\/(\d+)\/(motion|hdr|camera)$/)
  if (
    !match ||
    match[1] !== token ||
    req.headers.origin !== origin ||
    req.method !== 'POST' ||
    Number(match[2]) >= frames
  ) {
    res.writeHead(403)
    res.end()
    return
  }
  const chunks = []
  let len = 0
  for await (const c of req) {
    len += c.length
    if (len > width * height * 8) {
      res.writeHead(413)
      res.end()
      return
    }
    chunks.push(c)
  }
  fs.writeFileSync(dir + match[2] + '.' + match[3], Buffer.concat(chunks))
  res.writeHead(200, { 'Access-Control-Allow-Origin': origin })
  res.end()
})
await new Promise((r) => sink.listen(0, '127.0.0.1', r))
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--disable-background-timer-throttling'],
})
const p = await b.newPage({ viewport: { width, height }, deviceScaleFactor: 1 })
let errors = 0
p.on('pageerror', (e) => {
  if (errors++ < 3) console.error(e.message.slice(0, 480))
})
p.on('console', (e) => {
  if (
    (e.type() === 'error' || /GPUValidation|ShaderModule|not valid|Error while/.test(e.text())) &&
    errors++ < 5
  )
    console.error(e.text().slice(0, 500))
})
p.setDefaultTimeout(30000)
try {
  if (mode === 'ultra')
    await p.addInitScript(() => localStorage.setItem('xiang.visual.packs.v1', JSON.stringify(['xiang.ultra'])))
  if (mode === 'standard') await p.addInitScript(() => localStorage.setItem('xiang.visual.packs.v1', '[]'))
  await p.addInitScript(() => {
    window.addEventListener(
      'xiang-frame',
      () => {
        window.firstScene = performance.now()
      },
      { once: true },
    )
  })
  await p.goto(origin + (capture ? '/?rtxLab=capture' : cold ? '/?residentWarmup=0' : '/'))
  await p.waitForFunction(() => window.ready && window.stats.count > 2)
  await p.locator('[data-shell=play]').first().click()
  await p.waitForFunction(() => xiang.menu.active)
  await p.evaluate(() => {
    Object.assign(xiang.settings, { dynamic: 0, frameLimit: 0 })
    Object.assign(xiang.opt, { hour: 16.7, cycle: 0, rain: 0, wet: 0.21 })
  })
  await p.waitForTimeout(1500)
  console.log(
    mode,
    await p.evaluate(() => [
      stats.backend,
      window.nativeCapture?.status(),
      xiang.opt.scale,
      xiang.opt.quality,
      xiang.opt.traffic,
      stats.gpuMs,
    ]),
  )
  if (capture) {
    if (mode === 'probe') {
      await p.keyboard.press('f')
      await p.waitForFunction(() => xiang.state.walk)
      await p.waitForTimeout(1800)
    }
    await p.keyboard.down('w')
    await p.waitForFunction(() => xiang.state.speed > 1.2)
    await p.evaluate(
      ([port, t, n]) => window.nativeCapture.start(port, t, n),
      [sink.address().port, token, frames],
    )
    await p.waitForFunction(
      (n) => window.nativeCapture.status().saved === n || window.nativeCapture.status().failed,
      frames,
      { timeout: 80000 },
    )
    const info = await p.evaluate(() => window.nativeCapture.status())
    console.log(info)
    assert.equal(info.failed, '')
    const meta = Array.from({ length: frames }, (_, i) => JSON.parse(fs.readFileSync(dir + i + '.camera')))
    for (const m of meta) assert(m.width === width && m.height === height)
    fs.writeFileSync(
      dir + 'sequence.txt',
      [
        width,
        height,
        mode === 'probe' ? 1920 : 3440,
        mode === 'probe' ? 1080 : 1440,
        frames,
        ...meta.map((m) => [m.near, m.far, ...m.jitter, +m.reset].join(' ')),
      ].join('\n'),
    )
  } else {
    await p.keyboard.down('w')
    const metrics = await p.evaluate(
      (n) =>
        new Promise((resolve) => {
          let last = performance.now()
          const rows = []
          function record(e) {
            const now = performance.now()
            const { gpuMs, cpuMs, draw, tri } = e.detail
            rows.push([
              now - last,
              cpuMs,
              gpuMs,
              draw,
              tri,
              xiang.state.x,
              xiang.state.z,
              xiang.state.speed,
              ...e.detail.stages,
              xiang.traffic.count.detailedWalkers,
            ])
            last = now
            if (rows.length >= n || xiang.state.z >= 0) {
              window.removeEventListener('xiang-frame', record)
              resolve({
                rows,
                firstSceneMs: window.firstScene,
                buffer: [world.width, world.height],
                opt: xiang.opt,
                assets: performance
                  .getEntriesByType('resource')
                  .map((e) => new URL(e.name).pathname)
                  .filter((k) => k.includes('/packs/') || k.includes('/people/')),
              })
            }
          }
          window.addEventListener('xiang-frame', record)
        }),
      frames,
    )
    const summary = {}
    for (const [i, key] of ['interval', 'cpu', 'gpu'].entries()) {
      const vs = metrics.rows
        .map((row) => row[i])
        .filter((x) => x > 0)
        .sort((a, b) => a - b)
      const q = (pct) => vs[Math.floor(pct * vs.length)]
      summary[key] = {
        samples: vs.length,
        avg: vs.reduce((a, x) => a + x, 0) / vs.length,
        p50: q(0.5),
        p95: q(0.95),
        p99: q(0.99),
        over50: vs.filter((x) => x > 50).length,
      }
    }
    assert.deepEqual(metrics.buffer, [width, height])
    const peak = Math.max(...metrics.rows.map((r) => r[13]))
    console.log(metrics.buffer, 'firstSceneMs', metrics.firstSceneMs, 'maxDetailed', peak, summary)
    fs.writeFileSync(dir + 'route.json', JSON.stringify({ summary, ...metrics }, null, 1))
  }
  await p.keyboard.up('w')
  await p.screenshot({ path: dir + 'route.jpg', quality: 92 })
  assert.equal(errors, 0)
} finally {
  await b.close()
  sink.close()
  server.httpServer.close()
}
