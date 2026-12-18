import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { createServer, preview } from 'vite'
import sharp from 'sharp'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
const args = process.argv.slice(2),
  bench = args.includes('--bench'),
  prod = bench || args.includes('--prod'),
  quick = args.includes('--quick')
fs.mkdirSync('artifacts', { recursive: true })
const server = prod
  ? await preview({ preview: { host: '127.0.0.1', port: 5185 } })
  : await createServer({ server: { host: '127.0.0.1', port: 5180 } })
if (!prod) await server.listen()
const browser = await chromium.launch({
  channel: process.env.XIANG_BROWSER || 'chrome',
  headless: true,
  args: ['--disable-background-timer-throttling', '--enable-gpu'],
})
const report = {
  date: new Date().toISOString(),
  version: browser.version(),
  prod,
  images: {},
  checks: {},
  errors: [],
  runs: [],
}
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 840 } })
  let count = 0
  page.on('console', (m) => {
    if (count++ < 25) console.log(m.type(), m.text().slice(0, 380))
    if (m.type() === 'error') report.errors.push(m.text().slice(0, 400))
  })
  page.on('pageerror', (e) => {
    console.log('ERROR', e.stack?.slice(0, 600))
    report.errors.push(e.message)
  })
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#play', { timeout: 60000 })
  await page.waitForFunction(() => window.stats?.count > 12, null, { timeout: 45000 })
  report.toFrame12 = await page.evaluate(() => performance.now())
  report.adapter = await page.evaluate(async () => {
    const a = await navigator.gpu?.requestAdapter({ powerPreference: 'high-performance' })
    return [a?.info.vendor, a?.info.architecture, a?.info.description]
  })
  const wait = (ms) => page.waitForTimeout(ms)
  const state = () => page.evaluate(() => ({ ...xiang.state, ...xiang.status(), mode: xiang.mode(), stats }))
  const press = async (k) => {
    await page.keyboard.press(k)
    await wait(500)
  }
  async function screenshot(name) {
    const file = 'artifacts/' + name + '.png'
    await page.screenshot({ path: file })
    const source = sharp(file),
      { width, height } = await source.metadata()
    const { channels, entropy, sharpness } = await source
      .extract({
        left: Math.round(0.2 * width),
        top: Math.round(0.2 * height),
        width: Math.round(0.6 * width),
        height: Math.round(0.55 * height),
      })
      .png()
      .toBuffer()
      .then((v) => sharp(v).stats())
    const mean = channels.slice(0, 3).map((c) => +c.mean.toFixed(1)),
      contrast = channels.slice(0, 3).map((c) => +c.stdev.toFixed(1))
    report.images[name] = { width, height, mean, contrast, entropy, sharpness }
    await sharp(file)
      .resize({ width: Math.min(width, 1160) })
      .jpeg({ quality: 92 })
      .toFile('artifacts/' + name + '.jpg')
    assert.ok(contrast.some((v) => v > 8) && entropy > 2, 'blank ' + name)
  }
  async function measure(label, width, height, quality) {
    await page.setViewportSize({ width, height })
    if (quality !== undefined)
      await page.selectOption('#quality', { index: quality }, { force: true, timeout: 1500 }).catch(() =>
        page.evaluate((i) => {
          const e = document.getElementById('quality')
          e.selectedIndex = i
          e.dispatchEvent(new Event('change'))
        }, quality),
      )
    await wait(2700)
    const active = await page.evaluate(() => xiang.opt.quality)
    assert.equal(active, quality)
    if (label === 'drive-rain') {
      await page.evaluate(() => {
        xiang.opt.rain = 0.77
        xiang.opt.wet = 1
        xiang.action('R')
        xiang.action('AUX')
      })
    }
    const beginning = await state()
    const result = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const f = [],
            gpu = [],
            cpu = []
          const end = performance.now() + 8500
          function cb(e) {
            const s = e.detail
            f.push(s.delta)
            cpu.push(s.cpuMs)
            if (s.gpuMs) gpu.push(s.gpuMs)
            if (performance.now() >= end) {
              removeEventListener('xiang-frame', cb)
              const total = f.reduce((s, t) => s + t, 0)
              const q = (a, k) => a.sort((a, b) => a - b)[Math.floor(k * a.length)]
              resolve({
                fps: (1000 * f.length) / total,
                low:
                  1000 /
                  (f
                    .slice()
                    .sort((a, b) => b - a)
                    .slice(0, Math.ceil(f.length / 100))
                    .reduce((a, b) => a + b) /
                    Math.ceil(f.length / 100)),
                count: f.length,
                ms: total / f.length,
                p95: q(f, 0.95),
                p99: q(f, 0.99),
                cpuMedian: q(cpu, 0.5),
                gpuMedian: gpu.length ? q(gpu, 0.5) : null,
                tri: s.tri,
                draw: s.draw,
                bytes: s.bytes,
                backend: s.backend,
                buffer: [world.width, world.height],
              })
            }
          }
          addEventListener('xiang-frame', cb)
        }),
    )
    const after = await state()
    const displacement = Math.hypot(after.x - beginning.x, after.z - beginning.z)
    if (label === 'drive-rain') assert.ok(displacement > 30)
    report.runs.push({ label, width, height, quality, displacement, ...result })
    console.log(label, result)
    await screenshot(label)
  }
  console.log(report.adapter, await state())
  if (bench) {
    await measure('ultra', 3440, 1440, 2)
    await measure('desktop', 1920, 1080, 1)
    await measure('mobile-low', 844, 390, 0)
    await measure('drive-rain', 3440, 1440, 2)
    if (fs.existsSync('docs/phase2/before.json')) {
      const old = JSON.parse(fs.readFileSync('docs/phase2/before.json'))
      for (const sample of report.runs) {
        const prev = old.runs.find((a) => a.label === sample.label)
        if (prev && prev.backend === sample.backend && old.adapter.join() === report.adapter.join()) {
          sample.memoryChange = sample.bytes / prev.bytes - 1
          sample.p95Change = sample.p95 / prev.p95 - 1
          if (sample.memoryChange > 0.35 || sample.p95Change > 0.6)
            report.errors.push('frame/memory regression ' + sample.label)
          sample.fpsChange = sample.fps / prev.fps - 1
          if (sample.fpsChange < -0.25) report.errors.push('FPS regression >25% ' + sample.label)
        }
      }
    }
  } else {
    await wait(1900)
    await screenshot('street')
    console.log(await state())
    await press('b')
    await wait(1400)
    await screenshot('towers')
    await press('y')
    await wait(750)
    await screenshot('night')
    await press('Home')
    await wait(850)
    await screenshot('rain')
    await press('y')
    await wait(600)
    await screenshot('sun')
    const rainFrame = PNG.sync.read(fs.readFileSync('artifacts/rain.png'))
    const sunFrame = PNG.sync.read(fs.readFileSync('artifacts/sun.png'))
    let diff = 0
    for (let i = 0; i < sunFrame.data.length; i += 16) {
      diff += Math.abs(sunFrame.data[i + 1] - rainFrame.data[i + 1])
    }
    report.checks.weatherDifference = diff / Math.ceil(sunFrame.data.length / 16)
    assert.ok(report.checks.weatherDifference > 12, 'rain and daylight did not change the rendered scene')
    if (!quick) {
      const a = await state()
      await page.keyboard.down('w')
      await wait(1850)
      await page.keyboard.up('w')
      const b = await state()
      console.log('drive', b)
      assert.ok(b.z > a.z + 2)
      await page.keyboard.down('Space')
      await page.waitForFunction(() => Math.abs(xiang.state.speed) < 0.2)
      await page.keyboard.up('Space')
      await press('f')
      await page.keyboard.down('w')
      await wait(1100)
      await page.keyboard.up('w')
      const c = await state()
      console.log('walk', c)
      assert.ok(c.mode === '步行' && c.z > b.z + 1)
      await press('x')
      await press('b')
      assert.equal((await state()).mode, '步行')
      const initial = await page.evaluate(() => xiang.settings.cameraWalk)
      await press('q')
      assert.notEqual(await page.evaluate(() => xiang.settings.cameraWalk), initial)
      report.checks.controls = [b.z - a.z, c.z - b.z, '步行切换人称']
      await press('F3')
      await screenshot('panel')
      await press('Escape')
      await press('m')
      await screenshot('navigation')
      await page.click('[data-k=jump3]')
      await wait(900)
      await screenshot('pozi')
      await page.evaluate(() => {
        xiang.opt.traffic = 0
        xiang.opt.crowd = 0
        xiang.reset([-99, 0], Math.PI / 2)
      })
      await page.keyboard.down('w')
      await wait(4150)
      await page.keyboard.up('w')
      const crash = await state()
      console.log('wall', crash)
      assert.ok(crash.hits > 0 && crash.x < -74 && crash.x > -84)
      report.checks.wall = crash
      await press('Home')
      await press('m')
      await page.click('[data-k=go2]')
      await press('g')
      for (let i = 0; i < 13; i++) {
        await wait(4000)
        const s = await state()
        console.log('auto', s.x, s.z, s.speed, s.remaining, s.auto, s.arrived, s.hits)
        if (!s.auto) break
      }
      const end = await state()
      report.checks.auto = end
      assert.ok(end.arrived && Math.hypot(end.x + 390, end.z - 37) < 12, 'autopilot did not arrive')
      await screenshot('arrival')
      await press('m')
      await page.click('[data-k=jump1]')
      await wait(1400)
      await screenshot('wuyi')
      await press('m')
      await page.click('[data-k=jump5]')
      await wait(1150)
      await screenshot('taiping')
      await page.evaluate(() => {
        xiang.action('R')
        xiang.opt.traffic = 0
      })
      await page.mouse.move(519, 354)
      await page.mouse.down()
      await page.mouse.move(725, 320, { steps: 5 })
      await page.mouse.up()
      await wait(200)
      const rotated = await state()
      assert.ok(Math.abs(rotated.view - rotated.yaw) > 0.25)
      await screenshot('orbit')
      // Synthetic standard-mapping state. No claim of a physical gamepad test.
      await page.evaluate(() => {
        const buttons = Array.from({ length: 17 }, (_, i) => ({ value: i === 7 ? 1 : 0 }))
        const pad = { connected: true, axes: [0, 0, 0, 0], buttons }
        Object.defineProperty(navigator, 'getGamepads', { configurable: true, value: () => [pad] })
      })
      await wait(180)
      assert.equal(
        await page.evaluate(() => xiang.controls.read(0).throttle),
        0,
        'held RT on connection must be neutralized',
      )
      await page.evaluate(() => {
        navigator.getGamepads()[0].buttons[7].value = 0
      })
      await wait(180)
      await page.evaluate(() => {
        navigator.getGamepads()[0].buttons[7].value = 1
      })
      await wait(1250)
      const pad = await state()
      assert.ok(pad.speed > 3)
      report.checks.simulatedPadSpeed = pad.speed
      await page.evaluate(() => {
        delete navigator.getGamepads
        xiang.action('R')
      })
      const session = await page.context().newCDPSession(page)
      await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 })
      await page.setViewportSize({ width: 844, height: 390 })
      // Launch a separate touch profile. A single synthetic touch must never steal PC controls.
      await page.reload()
      await page.locator('#play').waitFor({ timeout: 60000 })
      await page.locator('#play').evaluate((b) => b.click())
      await page.waitForFunction(() => window.ready && stats.count > 10)
      assert.equal(await page.evaluate(() => document.body.dataset.device), 'touch')
      await page.evaluate(() => {
        const q = document.getElementById('quality')
        q.selectedIndex = 0
        q.dispatchEvent(new Event('change'))
      })
      await wait(1300)
      const rect = await page.locator('[data-hold=KeyW]').boundingBox()
      assert.ok(rect)
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: rect.x + 10, y: rect.y + 10 }],
      })
      await wait(1100)
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      const mobile = await state()
      assert.ok(mobile.speed > 2)
      report.checks.emulatedTouchSpeed = mobile.speed
      await screenshot('touch')
      report.checks.multi = []
      for (const { width, height, name } of JSON.parse(fs.readFileSync('tests/profiles.json', 'utf8')).filter(
        (p) => p.touch,
      )) {
        await page.setViewportSize({ width, height })
        await page.evaluate(() => xiang.action('R'))
        await wait(850)
        const start = await state()
        // The floating joystick is intentionally absent until touchStart. Steer, look and accelerate independently.
        const stick = await page.locator('#stickArea').boundingBox()
        const pedal = await page.locator('[data-hold=KeyW]').boundingBox()
        assert.ok(stick && pedal)
        const finger = (x, y, id) => ({ x, y, id })
        const send = (type, dx) =>
          session.send('Input.dispatchTouchEvent', {
            type,
            touchPoints: [
              finger(stick.x + stick.width * 0.45 + (dx ? 15 : 0), stick.y + stick.height * 0.54, 1),
              finger(width * 0.46 + dx, height * 0.55, 2),
              finger(pedal.x + pedal.width * 0.5, pedal.y + pedal.height * 0.5, 3),
            ],
          })
        await send('touchStart', 0)
        await wait(150)
        await send('touchMove', 98)
        await wait(1150)
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
        const s = await state()
        const sample = { name, width, height, speed: s.speed, yaw: s.view - start.view }
        report.checks.multi.push(sample)
        console.log(sample)
        assert.ok(s.speed > 2 && Math.abs(sample.yaw) > 0.15)
        await screenshot('touch-' + width)
      }
      await page.setViewportSize({ width: 390, height: 844 })
      await wait(400)
      await screenshot('portrait')
      await page.evaluate(() => {
        const q = document.getElementById('quality')
        q.selectedIndex = 2
        q.dispatchEvent(new Event('change'))
      })
      await wait(1100)
      await screenshot('restored')
    }
  }
  report.errors.push(...(await page.evaluate(() => window.xiangErrors)))
  assert.equal(report.errors.length, 0)
  console.log('PASS')
} finally {
  fs.writeFileSync('artifacts/' + (bench ? 'performance' : 'checks') + '.json', JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
