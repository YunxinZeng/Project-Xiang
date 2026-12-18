// Change-specific browser checks. The parking run starts on the normal spawn with real input.
// Later reset() calls stage still photography only and never supply a mission result.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import sharp from 'sharp'
const gl = process.argv.includes('--gl')
const dir = 'artifacts/district-' + (gl ? 'gl' : 'gpu')
fs.mkdirSync(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5367, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const p = await browser.newPage({ viewport: { width: gl ? 1138 : 1440, height: gl ? 711 : 900 }, hasTouch: gl })
const errs = []
p.on('pageerror', (e) => {
  errs.push(e.message)
  console.log(String(e).slice(0, 220))
})
p.on('console', (e) => {
  if (e.type() === 'error') console.log(e.text().slice(0, 270))
})
p.setDefaultTimeout(12000)
const wait = (ms) => p.waitForTimeout(ms)
const key = async (k) => {
  await p.keyboard.press(k)
  await wait(180)
}
async function shot(name) {
  await wait(250)
  const b = await p.screenshot({ path: dir + '/' + name + '.png' })
  await sharp(b)
    .resize(920)
    .jpeg({ quality: 92 })
    .toFile(dir + '/' + name + '.jpg')
  console.log(name)
}
const job = async (id) => p.click('[data-job="' + id + '"]')
const sample = () =>
  p.evaluate(() => ({
    model: xiang.state.model,
    at: [xiang.state.x, xiang.state.z],
    speed: xiang.state.speed,
    mission: xiang.game.job.p.active,
    best: xiang.game.job.p.best,
    coins: xiang.game.job.p.coins,
    ui: xiang.menu.page,
    quest: document.querySelector('#quest').textContent,
  }))
try {
  await p.goto(server.resolvedUrls.local[0] + (gl ? '?backend=webgl2' : ''))
  await p.waitForFunction(() => window.ready || window.xiangErrors?.length, undefined, { timeout: 60000 })
  console.log(await p.evaluate(() => [window.ready, window.stats?.backend, window.xiangErrors]))
  await p.click('#play')
  await wait(850)
  if (!gl) {
    await key('j')
    await job('car2')
    assert.equal((await sample()).model, 0)
    await job('board')
    await job('start4')
    const start = await sample()
    console.log('start', start)
    assert.equal(start.mission.id, 'parking')
    await p.keyboard.down('w')
    await p.waitForFunction(() => xiang.state.z > -116)
    await p.keyboard.up('w')
    await shot('approach')
    const near = await sample()
    console.log('near', near)
    await p.waitForFunction(
      () => xiang.state.z + 99 + xiang.state.speed ** 2 / 28 + xiang.state.speed * 0.05 >= 0,
    )
    await p.keyboard.down('Space')
    await p.waitForFunction(() => Math.abs(xiang.state.speed) < 0.15)
    await p.keyboard.up('Space')
    console.log('stop', await sample())
    await shot('hold')
    await p.waitForFunction(() => !xiang.game.job.p.active)
    const result = await sample()
    console.log('finish', result)
    assert.ok(result.best.parking > 0 && result.coins > start.coins)
    await shot('paid')
    await job('board')
    await job('car2')
    assert.equal((await sample()).model, 2)
    await p.click('[data-shell="home"]')
    await p.click('#play')
    await shot('touring')
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('xiang.slots.2'))[0])
    assert.equal(saved.model, 2)
    assert.equal(saved.progress.best.parking, result.best.parking)
    fs.writeFileSync(
      dir + '/parking.json',
      JSON.stringify({ start, near, result, saved: saved.model }, null, 2),
    )
  } else {
    await key('t')
    for (const [w, h] of [
      [1138, 711],
      [982, 552],
      [874, 402],
    ]) {
      await p.setViewportSize({ width: w, height: h })
      await wait(250)
      const report = await p.evaluate(() => {
        const parent = document.querySelector('#phone .phoneBody').getBoundingClientRect()
        const items = Array.from(document.querySelectorAll('#phone .apps button'))
        return {
          count: items.length,
          missing: items
            .filter((el) => {
              const b = el.getBoundingClientRect()
              return (
                b.top < parent.top - 1 ||
                b.bottom > parent.bottom + 1 ||
                b.right > parent.right + 1 ||
                b.left < parent.left - 1 ||
                b.height <= 0 ||
                b.width <= 0
              )
            })
            .map((el) => el.textContent),
        }
      })
      console.log(w, h, report)
      await shot('phone-' + h)
      assert.deepEqual(report, { count: 12, missing: [] })
    }
    await p.tap('[data-app="bag"]')
    await wait(200)
    assert.equal(await p.locator('#phone .apps').count(), 0)
    await p.setViewportSize({ width: 1138, height: 711 })
    await p.evaluate(() => xiang.menu.resume())
  }
  for (const [name, at, yaw, hour, avatar] of [
    ['street', [-120, 108], Math.PI + 0.036, 14.1, 0],
    ['gate', [-130, 239], -1.57, 16.3, 1],
    ['clock', [-144, -885], 0.042, 9.25, 1],
    ['late', [-144, -885], 0.042, 16.7, 0],
  ]) {
    await p.evaluate(
      ({ at, yaw, hour, avatar }) => {
        xiang.settings.avatar = avatar
        xiang.opt.hour = hour
        xiang.reset(at, yaw, true)
      },
      { at, yaw, hour, avatar },
    )
    await wait(540)
    await shot(name)
  }
  const summary = await p.evaluate(() => ({ backend: stats.backend, errors: window.xiangErrors }))
  assert.deepEqual(summary.errors, [])
  assert.deepEqual(errs, [])
  console.log('PASS', summary)
} catch (e) {
  console.log(await sample().catch(() => null))
  await shot('failed').catch(() => {})
  throw e
} finally {
  await browser.close()
  await server.close()
}
