// Exercise the game's native gamepad polling path with a browser fixture.
// No game state, focus, menu destination, or character position is injected.
import fs from 'node:fs'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const dir = 'artifacts/pad-lab'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5349 } })
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu'] })
try {
  const p = await browser.newPage({ viewport: { width: 1520, height: 862 } })
  p.setDefaultTimeout(6700)
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.addInitScript(() => {
    window.fixture = {
      id: 'Xbox Wireless Controller',
      connected: false,
      index: 0,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    }
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [window.fixture.connected ? window.fixture : null],
    })
  })
  const read = (fn) => p.evaluate(fn)
  const check = (fn) => p.waitForFunction(fn)
  const shot = async (name) => {
    await p.waitForTimeout(240)
    const details = await read(() => {
      const d = document.querySelector('#padTest')
      return [d.clientWidth, d.scrollWidth, d.clientHeight, d.scrollHeight].join(' ')
    })
    console.log(name, details)
    if (name !== 'problem') {
      const [w, sw, h, sh] = details.split(' ').map(Number)
      assert.ok(sw <= w + 1 && sh <= h + 1, 'clipped layout ' + name)
    }
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 94 })
  }
  const send = async (axes = [0, 0, 0, 0], values = {}, connected = true) => {
    await p.evaluate(
      ({ axes, values, connected }) => {
        const pad = window.fixture
        pad.axes = axes
        pad.connected = connected
        pad.buttons.forEach((b, i) => {
          b.value = values[i] || 0
        })
      },
      { axes, values, connected },
    )
    await read(
      () =>
        new Promise((ok) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))),
        ),
    )
    await p.waitForTimeout(70)
  }
  const tap = async (i) => {
    await send(undefined, { [i]: 1 })
    await send()
  }
  try {
    await p.goto(process.env.XIANG_PREVIEW || server.resolvedUrls.local[0])
    await p.waitForFunction(() => window.ready, undefined, { timeout: 46000 })
    await p.locator('[data-shell=padtest]').click()
    await check(() => document.querySelector('#padTest').open)
    await shot('waiting')
    await send(undefined, { 3: 1 })
    await send()
    await check(() => document.querySelector('#padTest.online'))
    const testAxes = [-0.72, -0.57, 0.5, 0.76]
    await send(testAxes, { 0: 1, 4: 1, 6: 0.38, 7: 0.82, 11: 1, 12: 1 })
    await check(() => document.querySelector('#pct7').innerText === '82%')
    const state = () =>
      read(() =>
        [0, 1].map((i) => {
          const point = document.getElementById('point' + i),
            knob = document.getElementById('knob' + i).transform.baseVal.consolidate().matrix
          return [
            Number(point.getAttribute('cx')),
            Number(point.getAttribute('cy')),
            knob.e,
            knob.f,
            document.getElementById('bearing' + i).textContent,
            document.getElementById('force' + i).textContent,
          ]
        }),
      )
    const a = await state()
    console.log('Stick vectors', JSON.stringify(a))
    for (const i of [0, 1])
      for (const j of [0, 1]) {
        assert.ok(Math.abs(a[i][j] - 98 * testAxes[2 * i + j]) < 0.01)
        assert.ok(Math.abs(a[i][j + 2] - 31 * testAxes[2 * i + j]) < 0.01)
      }
    assert.equal(a[0][4], '左上')
    assert.equal(a[1][4], '右下')
    assert.equal(await p.locator('[data-push].lit').count(), 6)
    await shot('live')
    await p.setViewportSize({ width: 844, height: 390 })
    await shot('compact')
    await p.setViewportSize({ width: 393, height: 852 })
    await shot('portrait')
    await p.setViewportSize({ width: 1640, height: 720 })
    for (const [x, y, dir] of [
      [0, -1, '上'],
      [1, 0, '右'],
      [0, 1, '下'],
      [-1, 0, '左'],
      [-1, 1, '左下'],
      [1, -1, '右上'],
    ]) {
      await send([x, y, x, y])
      for (const v of await state()) {
        assert.equal(v[4], dir)
        assert.ok(Math.hypot(v[2], v[3]) <= 31.001)
      }
    }
    await send([0.025, -0.023, 0, 0], Object.fromEntries(Array.from({ length: 16 }, (_, i) => [i, 1])))
    assert.equal(await p.locator('[data-push].lit').count(), 16)
    assert.equal((await state())[0][5], '输出 0%')
    await send()
    assert.equal(await p.locator('[data-push].lit').count(), 0)
    for (const v of await state()) assert.deepEqual(v.slice(0, 4), [0, 0, 0, 0])
    assert.equal(await read(() => xiang.menu.page), 'home')
    await send(testAxes, { 3: 1 })
    await send(undefined, {}, false)
    await check(() => !document.querySelector('#padTest.online'))
    for (const v of await state()) assert.deepEqual(v.slice(0, 4), [0, 0, 0, 0])
    await send()
    await send(undefined, { 1: 1 })
    await check(() => !document.getElementById('padTest').open)
    await send()
    assert.equal(await read(() => xiang.menu.page), 'home')
    await p.locator('[data-shell=controls]').click()
    await p.locator('[data-shell=gamepad]').click()
    await p.locator('[data-shell=padtest]').click()
    await send(testAxes, { 3: 1, 9: 1 })
    await p.keyboard.press('Escape')
    await check(() => !document.querySelector('#padTest').open)
    await send()
    assert.equal(await read(() => xiang.menu.page), 'gamepad')
    await shot('return')
    await p.locator('#applyPrefs').click()
    await send()
    for (let i = 0; i < 32; i++) {
      if (await read(() => document.activeElement.matches('[data-shell=padtest]'))) break
      await tap(13)
    }
    assert.equal(await read(() => document.activeElement.dataset.shell), 'padtest')
    await tap(0)
    assert.equal(await read(() => document.querySelector('#padTest').open), true)
    await p.locator('#padTestBack').click()
    await check(() => !document.querySelector('#padTest').open)
    await p.goto(server.resolvedUrls.local[0] + '?padtest=1')
    await p.waitForFunction(() => window.ready, undefined, { timeout: 46000 })
    await check(() => document.querySelector('#padTest')?.open)
    await p.keyboard.press('Escape')
    await check(() => !document.getElementById('padTest').open)
    assert.equal(await read(() => xiang.menu.page), 'home')
    assert.deepEqual(errors, [])
    assert.deepEqual(await read(() => window.xiangErrors), [])
    console.log(
      'PASS live axes, dead zone, all 16 buttons, stick presses, triggers, interruption, controller route, menu isolation, close',
    )
  } catch (e) {
    console.log('ERRORS', errors.slice(-3))
    await shot('problem')
    throw e
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
