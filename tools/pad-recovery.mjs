// Real game, simulated Gamepad API. Run --baseline against the previous local build.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const before = process.argv.includes('--baseline')
const served = process.argv.includes('--live') || before
const server = served ? null : await preview({ preview: { host: '127.0.0.1', port: 5368 } })
const base = server ? server.resolvedUrls.local[0] : 'http://127.0.0.1:5198/'
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-gpu'] })
const folder = 'artifacts/pad-recovery'
fs.mkdirSync(folder, { recursive: true })
try {
  const p = await browser.newPage({ viewport: { width: 1440, height: 800 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.setDefaultTimeout(5000)
  await p.addInitScript(() => {
    const make = (index, id) => ({
      index,
      id,
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 18 }, () => ({ value: 0 })),
    })
    window.usb = make(0, 'Idle receiver')
    window.bt = make(2, 'Xbox Wireless Controller')
    Object.defineProperty(navigator, 'getGamepads', {
      value: () => [usb.connected ? usb : null, null, bt.connected ? bt : null],
    })
  })
  const tick = async (fn) => {
    if (fn) await p.evaluate(fn)
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))),
        ),
    )
  }
  const wait = (fn) => p.waitForFunction(fn)
  const start = async (opts = '') => {
    await p.goto(base + opts)
    await p.waitForFunction(() => window.ready && !document.getElementById('loading'), undefined, {
      timeout: 40000,
    })
    await tick()
  }
  await start('?padtest=1')
  await tick(() => {
    bt.axes = [0.78, -0.31, -0.79, 0.4]
    bt.buttons[7].value = 0.66
  })
  const result = await p.evaluate(() => [
    document.getElementById('padStatus').innerText,
    document.getElementById('ax0').innerText,
    document.getElementById('pct7').innerText,
  ])
  console.log('Idle slot 1, input on slot 3', result)
  assert.equal(result[1], before ? '0.000' : '+0.780')
  assert.equal(result[2], before ? '0%' : '66%')
  await p.screenshot({ path: folder + (before ? '/before' : '/after') + '.jpg' })
  await tick(() => {
    usb.connected = false
    bt.axes = [0, 0, 0.6, 0]
    bt.buttons[17].value = 1
    bt.buttons[7].value = 0
  })
  await p.keyboard.press('Escape')
  await tick()
  await tick(() => {
    bt.buttons[0].value = 1
  })
  await tick(() => {
    bt.buttons[0].value = 0
  })
  console.log('A with stuck axis and extra button', await p.evaluate(() => xiang.menu.page))
  assert.equal(await p.evaluate(() => xiang.menu.active), !before)
  if (!before) {
    await tick(() => {
      bt.buttons[7].value = 0.8
    })
    await wait(() => xiang.state.speed > 1)
    assert.equal(await p.evaluate(() => xiang.controls.read(0).rx), 0)
    await tick(() => {
      bt.buttons[9].value = 1
    })
    await tick(() => {
      bt.buttons[9].value = 0
    })
    await wait(() => xiang.menu.page === 'home')
    await tick(() => {
      bt.buttons[9].value = 1
    })
    await tick(() => {
      bt.buttons[9].value = 0
    })
    await wait(() => xiang.menu.active)
    assert.equal(await p.evaluate(() => xiang.controls.read(0).throttle), 0)
    await tick(() => {
      bt.buttons[7].value = 0
      bt.axes = [0, 0, 0, 0]
    })
    await tick(() => {
      bt.buttons[7].value = 0.7
      bt.axes = [0, 0, -0.74, 0.2]
    })
    assert.ok(await p.evaluate(() => xiang.controls.read(0).throttle > 0.6 && xiang.controls.read(0).rx < -0.5))
    await tick(() => {
      bt.connected = false
    })
    assert.ok(await p.evaluate(() => xiang.controls.read(0).throttle === 0 && xiang.controls.read(0).rx === 0))
    await tick(() => {
      bt.buttons[3].value = 1
      bt.connected = true
    })
    assert.ok(await p.evaluate(() => !xiang.state.walk && xiang.controls.read(0).throttle === 0))
    await tick(() => {
      bt.buttons[3].value = 0
      bt.buttons[7].value = 0
      bt.axes = [0, 0, 0, 0]
    })
    await tick(() => {
      bt.buttons[0].value = 1
    })
    await wait(() => Math.abs(xiang.state.speed) < 0.1)
    await tick(() => {
      bt.buttons[0].value = 0
    })
    await tick(() => {
      bt.buttons[3].value = 1
    })
    await wait(() => xiang.state.walk)
    await tick(() => {
      bt.buttons[3].value = 0
    })
    await p.addInitScript(() =>
      localStorage.setItem(
        'xiang.settings.2',
        JSON.stringify({
          controls: { deviceMode: 'keyboard', padIndex: 0, padBinds: { F: 2, Interact: 3 }, deadzone: 0.2 },
        }),
      ),
    )
    await start('?padtest=1')
    await tick(() => {
      bt.buttons[0].value = 1
    })
    assert.match(await p.locator('#padStatus').innerText(), /锁定键鼠.*Idle receiver/)
    await p.locator('#padAuto').click()
    await tick(() => {
      bt.buttons[0].value = 0
    })
    await tick(() => {
      bt.axes[1] = -0.9
    })
    await wait(() => document.querySelector('#padStatus').textContent.includes('Xbox'))
    const prefs = await p.evaluate(() => JSON.parse(localStorage.getItem('xiang.settings.2')).controls)
    assert.equal(prefs.deviceMode, 'auto')
    assert.equal(prefs.padIndex, -1)
    assert.equal(prefs.deadzone, 0.2)
    assert.equal(prefs.padBinds.F, 2)
    console.log(
      'PASS RT resume, disconnect, reconnect guard, right stick recovery, Y exit, unlock with custom binds',
    )
  }
  assert.deepEqual(errors, [])
  assert.deepEqual(await p.evaluate(() => window.xiangErrors), [])
} finally {
  await browser.close()
  server?.httpServer.close()
}
