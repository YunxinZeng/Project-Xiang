// Packaged Web build only. Use a fresh browser context, tap map buttons and hold the actual joystick.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import path from 'node:path'
const dir = 'artifacts/west-clearance'
fs.mkdirSync(dir, { recursive: true })
const root = path.resolve(process.argv[2] || '.')
const server = spawn(process.execPath, ['tools/serve.mjs'], {
  cwd: root,
  windowsHide: true,
  env: { ...process.env, XIANG_PORT: '0' },
})
let browser
try {
  const [line] = await once(server.stdout, 'data', { signal: AbortSignal.timeout(7000) })
  const url = String(line).match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
  const p = await browser.newPage({ hasTouch: true, viewport: { width: 1138, height: 711 } })
  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
  })
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text().slice(0, 165))
  })
  p.setDefaultTimeout(12000)
  const ctl = await p.context().newCDPSession(p)
  const tap = async (s) => {
    await p.tap(s)
    await p.waitForTimeout(300)
  }
  const samples = []
  const sample = async (name) => {
    const result = await p.evaluate(() => ({
      at: [xiang.state.x, xiang.state.y, xiang.state.z],
      walk: xiang.state.walk,
      speed: xiang.state.speed,
      backend: window.stats.backend,
      warning: xiangErrors,
    }))
    samples.push({ name, ...result })
    console.log(name, result)
    await p.screenshot({ path: dir + '/' + name + '.png' })
    return result
  }
  const stick = async (down) => {
    const b = await p.locator('#joystick').boundingBox()
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2
    if (down) {
      await ctl.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] })
      await ctl.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y - 41 }] })
    } else await ctl.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
  }
  try {
    await p.goto(url + '?backend=webgl2')
    await p.waitForFunction(() => window.ready, undefined, { timeout: 50000 })
    await tap('#play')
    await tap('[data-k="M"]')
    await tap('#garden')
    const start = await sample('approach')
    assert.ok(start.walk)
    await stick(true)
    await p.waitForFunction(() => xiang.state.x > -81.5)
    await p.waitForTimeout(900)
    await stick(false)
    const door = await sample('door')
    assert.ok(door.at[0] < -80.5 && door.at[0] > -81.51)
    await tap('[data-k="Interact"]')
    const roof = await sample('terrace')
    assert.ok(roof.at[1] > 60)
    await stick(true)
    await p.waitForFunction(() => xiang.state.x < -49)
    await stick(false)
    await p.waitForTimeout(350)
    const clear = await sample('walkway')
    assert.ok(clear.at[1] > 60 && clear.at[0] < -49)
    assert.deepEqual(clear.warning, [])
    assert.deepEqual(errors, [])
    console.log('PASS')
  } catch (e) {
    await sample('failure').catch(() => {})
    throw e
  } finally {
    fs.writeFileSync(dir + '/report.json', JSON.stringify({ samples, errors }, null, 2))
  }
} finally {
  await browser?.close()
  server.kill()
}
