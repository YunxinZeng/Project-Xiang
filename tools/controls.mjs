import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 5324 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const report = { errors: [] }
try {
  for (const touch of [false, true]) {
    const p = await browser.newPage({
      hasTouch: touch,
      isMobile: touch,
      viewport: touch ? { width: 874, height: 402 } : { width: 1720, height: 720 },
    })
    p.on('pageerror', (e) => report.errors.push(e.message))
    await p.goto(server.resolvedUrls.local[0])
    const tap = async (sel) => {
      const node = p.locator(sel).first()
      if (touch) await node.tap({ timeout: 7000 })
      else await node.click({ timeout: 7000 })
    }
    await p.waitForSelector('#play', { timeout: 30000 })
    await tap('[data-shell=controls]')
    if (!touch) {
      await tap('[data-tab][data-shell=keyboard]')
      await tap('[data-bind=phone]')
      await p.keyboard.press('l')
      await tap('#applyPrefs')
      await p.reload()
      await p.click('#play')
      await p.keyboard.press('l')
      await p.waitForSelector('.device', { timeout: 5000 })
      await p.keyboard.press('l')
      await p.keyboard.press('F11')
      await p.waitForFunction(() => !!document.fullscreenElement)
      await p.keyboard.press('F11')
      await p.waitForFunction(() => !document.fullscreenElement)
      report.keyboard = await p.evaluate(() => ({
        gamepads: navigator.getGamepads().filter(Boolean).length,
        phone: xiang.settings.binds.phone,
        aspect: innerWidth / innerHeight,
      }))
      await p.close()
      continue
    }
    const cdp = await p.context().newCDPSession(p)
    const event = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
    async function xy(sel, id) {
      const b = await p.locator(sel).boundingBox()
      assert.ok(
        b && b.x >= 0 && b.y >= 0 && b.x + b.width <= 874 && b.y + b.height <= 402,
        sel + ' ' + JSON.stringify(b),
      )
      return { x: b.x + b.width / 2, y: b.y + b.height / 2, id }
    }
    report.mobile = []
    for (const n of [0, 1, 2]) {
      await tap('[data-tab][data-shell=touch]')
      await p.locator('[data-pref=steering]').selectOption(String(n))
      await tap('#applyPrefs')
      await tap('#play')
      await p.waitForTimeout(430)
      const gas = await xy('[data-hold=KeyW]', 1)
      const turn = await xy(n === 0 ? '[data-hold=KeyD]' : '#stickArea', 2)
      if (n === 2) turn.y -= 32
      const camera = { x: 424, y: 187, id: 3 }
      const initial = await p.evaluate(() => xiang.status().view)
      await event('touchStart', [gas, turn, camera])
      await p.waitForTimeout(130)
      await event('touchMove', [
        gas,
        n === 0 ? turn : { ...turn, x: turn.x + 30, y: turn.y + (n === 2 ? 32 : 0) },
        { ...camera, x: camera.x + 78 },
      ])
      await p.waitForTimeout(630)
      const a = await p.evaluate(() => ({
        turn: xiang.state.turn,
        speed: xiang.state.speed,
        view: xiang.status().view,
      }))
      await event('touchCancel', [])
      await p.waitForTimeout(700)
      const released = await p.evaluate(() => ({ turn: xiang.state.turn, speed: xiang.state.speed }))
      console.log(n, a, released)
      report.mobile.push({ n, initial, a, released })
      assert.ok(a.turn > 0.12 && a.speed > 1 && Math.abs(a.view - initial) > 0.1)
      assert.ok(Math.abs(released.turn) < 0.05 && released.speed < a.speed + 0.8)
      await p.screenshot({ path: 'artifacts/controls-' + n + '.jpg' })
      const brake = await xy('[data-hold=Space]', 4)
      await event('touchStart', [brake])
      await p.waitForFunction(() => Math.abs(xiang.state.speed) < 0.15, null, { timeout: 5000 })
      await event('touchEnd', [])
      await tap('[data-k=Pause]')
      await tap('[data-shell=controls]')
    }
    await tap('[data-shell=home]')
    await tap('#play')
    await tap('[data-k=phone]')
    for (const [width, height] of [
      [667, 320],
      [780, 360],
      [874, 402],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(380)
      const clips = await p.evaluate(() => {
        const area = document.querySelector('.phoneBody').getBoundingClientRect()
        return [...document.querySelectorAll('.apps button')]
          .filter((b) => {
            const box = b.getBoundingClientRect()
            return (
              box.bottom > area.bottom + 1 ||
              box.right > area.right + 1 ||
              box.top < area.top ||
              box.left < area.left ||
              b.scrollWidth > b.clientWidth + 1
            )
          })
          .map((b) => b.dataset.app)
      })
      assert.deepEqual(clips, [], 'all apps visible on ' + width + 'x' + height)
    }
    await p.screenshot({ path: 'artifacts/controls-phone.jpg' })
    await tap('[data-app=guide]')
    await p.waitForSelector('[data-app=photo]')
    await tap('[data-app=home]')
    await tap('[data-app=exit]')
    await tap('[data-k=F]')
    await p.waitForFunction(() => xiang.state.walk)
    await tap('[data-hold=Space]')
    await p.waitForFunction(() => xiang.state.y > 1.15, null, { timeout: 2200 })
    report.touchJump = true
  }
  assert.deepEqual(report.errors, [])
  console.log('PASS')
} finally {
  fs.writeFileSync('artifacts/controls.json', JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
