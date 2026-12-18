import fs from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'
import sharp from 'sharp'
const server = await createServer({ server: { port: 5369, host: '127.0.0.1', hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const p = await browser.newPage({ viewport: { width: 1138, height: 711 }, hasTouch: true })
const dir = 'artifacts/clock-tour'
fs.mkdirSync(dir, { recursive: true })
const errors = []
p.on('pageerror', (e) => {
  console.log(e.message)
  errors.push(e.message)
})
p.setDefaultTimeout(8000)
const tap = async (s) => {
  await p.tap(s)
  await p.waitForTimeout(250)
}
const app = (id) => tap('[data-app="' + id + '"]')
const read = () =>
  p.evaluate(() => ({
    coins: xiang.game.job.p.coins,
    hour: xiang.opt.hour,
    page: xiang.menu.page,
    progress: xiang.game.job.p.life?.clockShots,
    shots: document.querySelectorAll('#gallery img').length,
    errors: window.xiangErrors,
  }))
const shot = async (name) => {
  await p.waitForTimeout(300)
  const b = await p.screenshot({ path: dir + '/' + name + '.png' })
  await sharp(b)
    .resize(850)
    .jpeg({ quality: 93 })
    .toFile(dir + '/' + name + '.jpg')
  console.log(name, await read())
}
try {
  await p.goto(server.resolvedUrls.local[0] + '?backend=webgl2')
  await p.waitForFunction(() => window.ready, undefined, { timeout: 43000 })
  await tap('#play')
  if (!process.argv.includes('--sites')) {
    const phone = () => tap('[data-k="phone"]')
    const result = []
    await phone()
    await app('guide')
    await app('do:clock')
    await shot('overview')
    for (const step of [0, 1]) {
      if (step) {
        await tap('#weather')
        await tap('#weather')
      }
      await phone()
      await app('photo')
      await app('zoom')
      await app('zoom')
      const session = await p.context().newCDPSession(p)
      const touch = (type, x) =>
        session.send('Input.dispatchTouchEvent', { type, touchPoints: x == null ? [] : [{ x, y: 224 }] })
      await touch('touchStart', 456)
      await touch('touchMove', 472)
      await touch('touchEnd')
      await session.detach()
      await shot(step ? 'morning' : 'evening')
      await app('snap')
      await p.waitForSelector('#gallery img')
      const state = await read()
      result.push(state)
      console.log(state)
      assert.equal(state.progress, step ? 3 : 2)
      assert.equal(state.shots, step + 1)
      assert.equal(state.coins, step ? 105 : 15)
      await app('exit')
    }
    await phone()
    await app('guide')
    await shot('collection')
    assert.match(await p.locator('.phoneBody').innerText(), /已收稿/)
    const save = await p.evaluate(() => JSON.parse(localStorage.getItem('xiang.slots.2'))[0].progress)
    assert.equal(save.life.clockShots, 3)
    assert.equal(save.coins, 105)
    fs.writeFileSync(dir + '/reward.json', JSON.stringify(result, null, 2))
    await app('exit')
  }
  // Only these optional architecture and wardrobe inspections use a staged position.
  for (const [name, at, yaw, avatar] of [
    ['station', [-141, -193], Math.PI - 0.1, 1],
    ['monument', [-105.5, 70], Math.PI + 0.23, 0],
    ['west', [-98, -43], Math.PI / 2, 1],
  ]) {
    await p.evaluate(
      ({ at, yaw, avatar }) => {
        xiang.settings.avatar = avatar
        xiang.reset(at, yaw, true)
      },
      { at, yaw, avatar },
    )
    await p.waitForTimeout(450)
    await shot(name)
  }
  assert.deepEqual((await read()).errors, [])
  assert.deepEqual(errors, [])
  console.log('PASS')
} catch (e) {
  console.log(await read().catch(() => null))
  await shot('error').catch(() => {})
  throw e
} finally {
  await browser.close()
  await server.close()
}
