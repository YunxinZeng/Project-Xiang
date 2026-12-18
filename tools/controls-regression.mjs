import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const path = 'artifacts/edges05/'
fs.mkdirSync(path, { recursive: true })
const live = process.argv.includes('--live')
const server = live ? null : await preview({ preview: { host: '127.0.0.1', port: 5392 } })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const p = await b.newPage({ hasTouch: true, viewport: { width: 1112, height: 512 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.setDefaultTimeout(6000)
await p.addInitScript(() => {
  window.testPad = {
    connected: false,
    index: 0,
    id: 'unknown',
    buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    axes: [0, 0, 0, 0],
  }
  Object.defineProperty(navigator, 'getGamepads', {
    value: () => (window.testPad.connected ? [window.testPad] : []),
  })
})
const cdp = await p.context().newCDPSession(p)
const send = (type, ...points) =>
  cdp.send('Input.dispatchTouchEvent', {
    type: 'touch' + type,
    touchPoints: points.map(([x, y], id) => ({ x, y, id })),
  })
const wait = async (ms = 210) => p.waitForTimeout(ms)
const shot = async (name) => {
  await wait(340)
  await p.screenshot({ path: path + name + '.jpg' })
}
const tap = async (s) => {
  await p.locator(s).first().tap()
  await wait()
}
const ev = (fn, arg) => p.evaluate(fn, arg)
const check = async (fn, name) => {
  await p.waitForFunction(fn)
  console.log('PASS', name)
}
try {
  await p.goto(live ? 'http://127.0.0.1:5198/' : server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.ready, undefined, { timeout: 40000 })
  await shot('home')
  await tap('[data-shell=monument]')
  await check(
    () => xiang.state.walk && Math.abs(xiang.state.z - 70) < 2 && !document.querySelector('#board').offsetWidth,
    'bronze entry, no phantom board',
  )
  await shot('bronze')
  await tap('#weather')
  await shot('bronze-rain')
  await tap('[data-k=Pause]')
  await tap('[data-shell=clock]')
  await check(() => xiang.state.z < -870, 'clock entry')
  await shot('clock')
  await tap('[data-k=phone]')
  await shot('phone')
  await tap('[data-app=dock-photo]')
  await tap('[data-app=snap]')
  await check(() => document.querySelector('#gallery img')?.naturalWidth > 200, 'game camera JPEG')
  await tap('[data-app^="remove:"]')
  await tap('[data-app^="delete:"]')
  await check(() => document.querySelector('#gallery')?.textContent.includes('还没有'), 'isolated photo delete')
  await tap('[data-app=exit]')
  await tap('.radar')
  await tap('[data-level="0"]')
  await shot('earth')
  await tap('[data-level="1"]')
  await shot('world')
  const rect = await p.locator('#full').boundingBox(),
    x = rect.x + rect.width / 2,
    y = rect.y + rect.height / 2
  await send('Start', [x - 18, y])
  await send('Start', [x - 18, y], [x + 18, y])
  await send('Move', [x - 96, y], [x + 96, y])
  await send('End')
  await check(() => document.querySelector('#atlas').dataset.level === '2', 'pinch to Local')
  await shot('local')
  await tap('#routes .close')
  await tap('#play')
  await tap('[data-k=settings]')
  await tap('[data-shell=touch]')
  await tap('#editLayout')
  const before = await p.locator('#brake').boundingBox()
  await send('Start', [before.x + 22, before.y + 22])
  await send('Move', [755, 330])
  await send('End')
  await tap('#keepLayout')
  assert.ok(await ev(() => xiang.settings.buttonPos.brake?.[0] > 50))
  await tap('[data-shell=home]')
  await tap('#play')
  await shot('saved')
  await p.reload()
  await p.waitForFunction(() => window.ready, undefined, { timeout: 40000 })
  await tap('#play')
  await check(() => xiang.settings.buttonPos.brake?.[0] > 50, 'drag persisted')
  await tap('[data-k=settings]')
  await tap('[data-shell=touch]')
  await tap('#resetPrefs')
  await tap('#applyPrefs')
  await tap('#play')
  assert.ok(await ev(() => !xiang.settings.buttonPos.brake))
  for (const [width, height] of [
    [844, 390],
    [1280, 800],
    [1366, 768],
    [2100, 900],
  ]) {
    await p.setViewportSize({ width, height })
    await wait()
    const bad = await ev(() =>
      Array.from(document.querySelectorAll('#touch button,header button,.radar'))
        .filter((el) => el.offsetWidth)
        .filter((el) => {
          const r = el.getBoundingClientRect(),
            hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
          return r.x < 0 || r.y < 0 || r.right > innerWidth || r.bottom > innerHeight || !el.contains(hit)
        })
        .map((el) => el.outerHTML.slice(0, 60)),
    )
    console.log(width, height, bad)
    assert.deepEqual(bad, [])
    await shot('screen-' + width)
  }
  await p.setViewportSize({ width: 1112, height: 512 })
  await wait()
  const gas = await p.locator('.gas').boundingBox()
  await send('Start', [gas.x + 16, gas.y + 16])
  await check(() => xiang.controls.held('KeyW'), 'gas held')
  await ev(() => {
    testPad.buttons[3].value = 1
    testPad.connected = true
  })
  await check(
    () =>
      !xiang.controls.held('KeyW') &&
      !xiang.state.walk &&
      document.body.dataset.device === 'pad' &&
      !document.querySelector('#touch').offsetWidth,
    'connect release + hotkey suppression',
  )
  await send('End')
  await ev(() => {
    testPad.buttons[3].value = 0
  })
  await wait()
  await ev(() => {
    testPad.buttons[7].value = 1
  })
  await check(() => xiang.controls.read(0).throttle > 0, 'analog trigger')
  await ev(() => {
    testPad.connected = false
  })
  await check(
    () => document.body.dataset.device === 'touch' && xiang.controls.read(0).throttle === 0,
    'pad disconnect',
  )
  await send('Start', [gas.x + 20, gas.y + 22])
  await ev(() => window.dispatchEvent(new Event('orientationchange')))
  await send('Cancel')
  assert.equal(await ev(() => xiang.controls.read(0).throttle), 0)
  await tap('[data-k=settings]')
  await tap('[data-shell=keyboard]')
  await tap('[data-bind=F]')
  await p.keyboard.press('u')
  await check(() => xiang.settings.binds.F === 'KeyU', 'remap')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Escape')
  await p.keyboard.press('Enter')
  await check(
    () => xiang.menu.active && document.querySelector('#keys').textContent.includes('U下车'),
    'prompt remapped',
  )
  await p.keyboard.down('Space')
  await p.waitForFunction(() => Math.abs(xiang.state.speed) < 0.2)
  await p.keyboard.up('Space')
  await p.keyboard.press('f')
  await wait()
  assert.ok(!(await ev(() => xiang.state.walk)))
  await p.keyboard.press('u')
  await check(() => xiang.state.walk, 'remapped control')
  await p.keyboard.down('w')
  await ev(() => window.dispatchEvent(new Event('blur')))
  await check(() => !xiang.controls.held('KeyW') && !xiang.menu.active, 'blur release')
  assert.deepEqual(errors, [])
  assert.deepEqual(await ev(() => window.xiangErrors), [])
  console.log('PASS all')
} catch (e) {
  console.log(
    'failed at',
    await ev(() => [
      xiang.menu.page,
      xiang.mode(),
      document.body.dataset.device,
      document.activeElement.outerHTML.slice(0, 100),
      window.xiangErrors,
    ]),
    errors,
  )
  await shot('error')
  throw e
} finally {
  await b.close()
  server?.httpServer.close()
}
