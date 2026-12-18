import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const gl = process.argv.includes('--gl')
const dir = 'artifacts/street-art' + (gl ? '-gl' : '')
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5390 } })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
  p.setDefaultTimeout(8900)

  const errors = []
  p.on('pageerror', (e) => {
    errors.push(e.message)
    console.error(e.message.slice(0, 180))
  })
  p.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(0, 200))
  })
  const wait = (ms) => p.waitForTimeout(ms),
    check = (fn) => p.waitForFunction(fn)
  const click = (sel) => p.locator(sel).first().click(),
    key = (k) => p.keyboard.press(k)
  const shot = async (name) => {
    await p.screenshot({ path: dir + '/' + name + '.jpg', quality: 95 })
    console.log(
      name,
      await p.evaluate(() => {
        const { state: s, settings, menu, opt } = window.xiang
        return [
          settings.avatar,
          s.model,
          s.walk,
          s.bike,
          +s.speed.toFixed(2),
          menu.page,
          Math.round(opt.hour),
        ].join(' ')
      }),
    )
  }
  await p.goto(server.resolvedUrls.local[0] + (gl ? '?backend=webgl2' : ''))
  await p.waitForFunction(() => window.ready, undefined, { timeout: 36000 })
  await click('[data-shell=creator]')
  await click('[data-look=pick1]')
  await click('[data-look=pick7]')
  await click('[data-look=apply]:enabled')
  await check(() => window.xiang.menu.active && window.xiang.settings.avatar === 7)
  await key('Escape')
  await click('[data-shell=clock]')
  await check(() => window.xiang.state.walk && window.xiang.menu.active)
  await wait(790)
  await key('y')
  await wait(1040)
  await shot('tower')
  await key('y')
  await wait(1130)
  await p.keyboard.down('w')
  await wait(800)
  await shot('walk')
  await key('ShiftLeft')
  await check(() => window.xiang.state.speed > 4.1)
  await wait(275)
  await shot('run')
  await p.keyboard.up('w')
  await wait(530)
  await key('n')
  await click('[data-app=flip]')
  await wait(770)
  await shot('selfie')
  await p.evaluate(() => window.xiang.menu.pause())
  await click('[data-shell=scooter]')
  await check(() => window.xiang.state.walk && window.xiang.menu.active)
  await key('e')
  await click('[data-job=unlock]')
  await check(() => window.xiang.state.bike)
  await p.keyboard.down('w')
  await check(() => window.xiang.state.speed > 2.8)
  await shot('scooter')
  await p.keyboard.up('w')
  await p.keyboard.down('Space')
  await check(() => Math.abs(window.xiang.state.speed) < 0.1)
  await p.keyboard.up('Space')
  await key('f')
  await check(() => window.xiang.state.walk)
  await key('Escape')
  await click('[data-shell=garage]')
  await click('[data-look=pick9]')
  await click('[data-look=apply]:enabled')
  await check(() => window.xiang.state.model === 9 && !window.xiang.state.walk && window.xiang.menu.active)
  await wait(720)
  await p.keyboard.down('w')
  await check(() => window.xiang.state.speed > 5)
  await shot('drive')
  for (let j = 0; j < 4 && !(await p.evaluate(() => window.xiang.status().cockpit)); j++) await key('q')
  await check(() => window.xiang.status().cockpit)
  await wait(630)
  assert.equal(await p.locator('.dash').isVisible(), false)
  await shot('cockpit')
  await p.keyboard.up('w')
  await key('q')
  await key('y')
  await key('y')
  await key('y')
  await wait(1300)
  await shot('rain')
  assert.deepEqual(errors, [])
  assert.deepEqual(await p.evaluate(() => window.xiangErrors), [])
} finally {
  await b.close()
  server.httpServer.close()
}
