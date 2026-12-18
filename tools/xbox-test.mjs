import fs from 'node:fs'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import sharp from 'sharp'
const dir = 'artifacts/xbox'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5389 } })
const browser = await chromium.launch({
  channel: process.argv.includes('--edge') ? 'msedge' : 'chrome',
  args: ['--enable-gpu'],
})
try {
  const p = await browser.newPage({ viewport: { width: 3428, height: 1274 } })
  const errors = []
  p.setDefaultTimeout(8500)
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.pad = {
      index: 0,
      connected: true,
      id: 'XInput STANDARD GAMEPAD',
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, (_, i) => ({ value: Number(i === 3) })),
      axes: [0, 0, 0, 0],
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad.connected ? window.pad : null] })
  })
  const read = (fn) => p.evaluate(fn)
  const wait = (ms) => p.waitForTimeout(ms)
  const check = async (fn) => {
    try {
      await p.waitForFunction(fn)
    } catch (e) {
      console.log(
        'Failed',
        String(fn),
        await read(() => [
          xiang.menu.page,
          document.activeElement.outerHTML.slice(0, 90),
          document.body.dataset.device,
          document.body.dataset.legend,
          window.xiangErrors?.slice(0, 1),
        ]),
      )
      await shot('failed')
      throw e
    }
  }
  const fire = async (i, value) => {
    await p.evaluate(
      ([i, v]) => {
        window.pad.buttons[i].value = v
      },
      [i, value],
    )
    await read(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
    )
    await wait(90)
  }
  const tap = async (i) => {
    await fire(i, 1)
    await fire(i, 0)
  }
  const shot = async (name) => {
    await wait(420)
    const img = await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
    for (const [area, sel] of [
      ['buttons', '#keys'],
      ['top', '#ui header nav'],
      ['menu', '#padHint'],
    ]) {
      const b = await p.locator(sel).boundingBox()
      if (!b || b.width < 1) continue
      const left = Math.max(0, Math.floor(b.x) - 12),
        top = Math.max(0, Math.floor(b.y) - 12)
      const { width: w, height: h } = p.viewportSize()
      await sharp(img)
        .extract({
          left,
          top,
          width: Math.min(w - left, Math.ceil(b.width) + 24),
          height: Math.min(h - top, Math.ceil(b.height) + 24),
        })
        .png()
        .toFile(dir + '/' + name + '-' + area + '.png')
    }
  }
  const previewURL = process.env.XIANG_PREVIEW || server.resolvedUrls.local[0]
  await p.goto(previewURL)
  await p.waitForFunction(() => window.ready, undefined, { timeout: 50000 })
  await check(() => document.body.dataset.device === 'pad')
  await wait(620)
  await fire(3, 0)
  console.log('First focus', await read(() => document.activeElement.outerHTML.slice(0, 112)))
  assert.equal(await read(() => xiang.menu.page), 'home')
  await tap(0)
  await check(() => xiang.menu.active)
  await check(() => document.querySelector('#keys .pk-rt'))
  const labels = () => read(() => Array.from(document.querySelectorAll('#keys kbd'), (b) => b.textContent))
  assert.deepEqual(await labels(), ['RT', 'LT', 'A', 'Y'])
  await shot('wide-drive')
  await tap(3)
  await check(() => xiang.state.walk)
  await shot('wide-walk')
  assert.equal(await p.locator('#touch').isVisible(), false)
  assert.equal(await p.locator('.dash').isVisible(), false)
  assert.ok((await labels()).includes('Y'))
  await tap(9)
  await check(() => xiang.menu.page === 'home')
  await shot('wide-pause')
  await p.evaluate(() => document.querySelector('[data-shell=controls]').click())
  await wait(365)
  await tap(5)
  await check(() => xiang.menu.page === 'keyboard')
  await tap(5)
  await check(() => xiang.menu.page === 'gamepad')
  await shot('settings')
  await p.evaluate(() => document.querySelector('[data-pad-bind=F]').click())
  await tap(2)
  await check(() => xiang.settings.padBinds.F === 2 && xiang.settings.padBinds.Interact === 3)
  await p.evaluate(() => document.querySelector('#applyPrefs').click())
  await wait(280)
  await tap(9)
  await check(() => xiang.menu.active)
  await check(() => document.querySelector('#keys [data-action=F] .pk-x'))
  await tap(2)
  await check(() => !xiang.state.walk)
  await shot('swap')
  await tap(9)
  await p.evaluate(() => xiang.menu.open('gamepad'))
  await wait(290)
  await p.evaluate(() => document.querySelector('#xboxPreset').click())
  await tap(0)
  await check(
    () => xiang.menu.page === 'home' && xiang.settings.padLayout === 'xbox' && !xiang.settings.padBinds.F,
  )
  await tap(9)
  await check(() => xiang.menu.active)
  await fire(7, 0.7)
  await check(() => xiang.state.speed > 1)
  await fire(7, 0)
  await fire(6, 1)
  await check(() => xiang.state.speed < 0)
  await fire(6, 0)
  await fire(0, 1)
  await check(() => Math.abs(xiang.state.speed) < 0.1)
  await fire(0, 0)
  await p.setViewportSize({ width: 844, height: 390 })
  await wait(520)
  await shot('compact')
  assert.equal(await p.locator('#keys').isVisible(), true)
  await p.evaluate(() => {
    window.pad.connected = false
  })
  await check(() => document.body.dataset.device !== 'pad')
  assert.deepEqual(errors, [])
  assert.deepEqual(await read(() => window.xiangErrors), [])
  console.log(
    'PASS discovery, standard position legends, menus, remap X/Y, restore Xbox, RT throttle, LT brake & reverse, A stop, compact HUD, disconnect',
  )
} finally {
  await browser.close()
  server.httpServer.close()
}
