import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
const base = new URL('./', import.meta.url)
mkdirSync(new URL('../../artifacts/pc-review-21993d8/', base), { recursive: true })
const server = spawn(process.execPath, ['preview.mjs', '--test'], {
  cwd: fileURLToPath(base),
  stdio: ['ignore', 'pipe', 'inherit'],
  windowsHide: true,
})
const [out] = await once(server.stdout, 'data')
const url = out.toString().trim().split(/\s/)[0]
let browser, p
const fail = []
try {
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] })
  p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
  p.on('pageerror', (e) => {
    fail.push(e.message)
    console.error('error', e.message)
  })
  p.on('response', (r) => {
    if (r.status() >= 400 && !r.url().endsWith('favicon.ico')) console.error(r.status(), r.url())
  })
  await p.addInitScript(() => {
    window.vLog = []
    window.device = {
      id: 'Simulated Xbox',
      index: 0,
      connected: true,
      mapping: 'standard',
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
      axes: [0, 0, 0, 0],
      vibrationActuator: {
        effects: ['dual-rumble'],
        playEffect: (kind, opt) => {
          vLog.push([kind, opt])
          return Promise.resolve('complete')
        },
        reset: () => {
          vLog.push('stop')
          return Promise.resolve()
        },
      },
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => (device.connected ? [device] : []) })
  })
  await p.goto(url)
  const key = (s) => p.keyboard.press(s),
    sleep = (t) => p.waitForTimeout(t)
  const wait = (s, t = 5500) => p.waitForFunction(s, null, { timeout: t })
  const hold = async (i, v = 1, ms = 110) => {
    await p.evaluate(([i, v]) => (device.buttons[i].value = v), [i, v])
    await sleep(ms)
    await p.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
    )
  }
  const press = async (i) => {
    await hold(i)
    await hold(i, 0)
  }
  const shot = async (n) =>
    p.screenshot({
      path: fileURLToPath(new URL('../../artifacts/pc-review-21993d8/' + n + '.jpg', base)),
      quality: 94,
    })
  await wait('connected')
  await key('v')
  await key('y')
  await wait('document.querySelector(".drive.ready")', 50000)
  await p.evaluate(() => {
    window.g = document.querySelector('iframe').contentWindow.xiang
  })
  await wait('g.menu.active&&g.state.gear===1')
  await sleep(600)
  await hold(7)
  await wait('g.state.speed>10', 8000)
  await wait('vLog.some(t=>t[1]?.duration===96)')
  await shot('shift')
  await hold(7, 0)
  await hold(0)
  await wait('vLog.some(t=>t[1]?.duration===75&&t[1]?.weakMagnitude>.12)')
  await wait('Math.abs(g.state.speed)<.12')
  await hold(0, 0)
  console.log('PASS shift, handbrake, throttle', await p.evaluate(() => [g.state.x, g.state.z, vLog.length]))
  await press(15)
  await wait('g.settings.cameraCar===2')
  await press(4)
  await wait("phoneState==='pin'&&!g.menu.active")
  await press(4)
  await wait('!phoneState&&g.menu.active')
  await hold(4, 1, 430)
  await wait("phoneState==='peek'&&g.menu.active")
  await hold(4, 0)
  await hold(1, 1, 560)
  await hold(1, 0)
  await wait('g.state.walk')
  await press(2)
  await wait('!g.state.walk')
  await key('p')
  await wait('g.game.nearBike()')
  await sleep(250)
  await press(2)
  await wait("document.querySelector('#what').textContent.includes('确认解锁')", 1600)
  await press(2)
  await wait('g.state.bike', 5000)
  await hold(7, 1, 1000)
  await hold(7, 0)
  await hold(0)
  await wait('Math.abs(g.state.speed)<.14')
  await hold(0, 0)
  await shot('scoot')
  await hold(1, 1, 560)
  await hold(1, 0)
  await wait('g.state.walk')
  console.log('PASS phone, switch camera, leave, board, scan, ride, brake, return')
  await key('Home')
  await sleep(400)
  await p.evaluate(() => {
    window.beforeHits = g.state.hits
    vLog.length = 0
  })
  await p.keyboard.down('w')
  await p.keyboard.down('d')
  await wait('g.state.hits>beforeHits', 9000)
  await p.keyboard.up('d')
  await p.keyboard.up('w')
  await wait('vLog.some(t=>t[1]?.duration===144)')
  await key('Enter')
  await wait("!g.menu.active&&vLog.at(-1)==='stop'")
  await key('Enter')
  await wait('g.menu.active')
  await p.evaluate(() => (device.connected = false))
  await wait('!g.menu.active&&!connected')
  await key('Escape')
  await wait("page==='settings'&&!liveTrial&&sub==='haptic'&&!document.querySelector('iframe')")
  assert.deepEqual(fail, [])
  console.log('PASS physical collision signal, pause, resume, disconnect, exit')
} catch (e) {
  if (p) {
    console.log(
      await p.evaluate(() => [
        document.body.innerText.slice(0, 500),
        window.g?.mode(),
        window.g?.menu.page,
        window.g?.state.speed,
        window.g?.game.nearBike(),
        window.g?.state.hits,
        window.vLog?.slice(-4),
      ]),
    )
    await p.screenshot({ path: fileURLToPath(new URL('../../artifacts/pc-review-21993d8/failure.jpg', base)) })
  }
  throw e
} finally {
  await browser?.close()
  server.kill()
}
