// Real in-world movement via keyboard. Only read state to time stopping, never reposition the player.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { answers, shifts } from '../src/missions/careers.ts'
const server = await preview({ preview: { host: '127.0.0.1', port: 5395 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const out = 'artifacts/shifts'
fs.mkdirSync(out, { recursive: true })
const roles = process.argv.slice(2)
const report = []
try {
  for (const [i, work] of shifts.entries()) {
    if (roles.length && !roles.includes(String(i))) continue
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    p.setDefaultTimeout(4400)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    const shot = (k) => p.screenshot({ path: out + '/' + i + '-' + k + '.jpg', quality: 90 })
    const tap = (k) => p.keyboard.press(k)
    const wait = (ms) => p.waitForTimeout(ms)
    const ready = (fn) => p.waitForFunction(fn)
    const click = (s) => p.locator(s).first().click()
    const job = (k) => click('[data-job=' + k + ']')
    const status = () =>
      p.evaluate(() => {
        const { state: s, menu, game } = window.xiang
        return [
          s.x,
          s.z,
          s.speed,
          s.bike,
          s.walk,
          menu.page,
          game.job.p.active?.i,
          game.job.p.coins,
          document.getElementById('quest').textContent,
          ...window.xiangErrors,
        ]
      })
    try {
      await p.goto(server.resolvedUrls.local[0])
      await p.waitForFunction(() => window.ready, undefined, { timeout: 35000 })
      await click('[data-shell=careers]')
      if (!i) await shot('select')
      await job('role' + i)
      await ready(() => window.xiang.menu.active)
      await wait(450)
      console.log('start', i, await status())
      await shot('start')
      await tap('e')
      await job('answer' + ((answers[i][0] + 1) % 3))
      await p.waitForSelector('.retry')
      assert.equal((await status())[7], 0)
      await job('answer' + answers[i][0])
      await ready(() => window.xiang.game.job.p.active.i === 1 && window.xiang.menu.active)
      if (!i) {
        await tap('e')
        await p.waitForSelector('[data-job=unlock]')
        await shot('code')
        await job('unlock')
        await ready(() => window.xiang.state.bike && window.xiang.menu.active)
        await wait(400)
        await shot('ride')
      }
      const driving = work.travel !== 'walk'
      await p.keyboard.down('w')
      await p.waitForFunction(
        (driving) => {
          const { state: s, game } = window.xiang
          const [x, z] = game.job.target()
          return Math.hypot(s.x - x, s.z - z) < (driving ? (s.speed * s.speed) / 29 + 0.9 : 1.45)
        },
        driving,
        { timeout: 12100 },
      )
      await p.keyboard.up('w')
      if (driving) await p.keyboard.down('Space')
      await ready(() => Math.abs(window.xiang.state.speed) < 0.29)
      if (driving) await p.keyboard.up('Space')
      await wait(200)
      console.log('arrive', i, await status())
      await shot('arrive')
      await tap('e')
      await job('answer' + answers[i][1])
      await ready(() => window.xiang.game.job.p.wins === 1)
      assert.equal((await status())[7], work.pay)
      await shot('settle')
      await job('continue')
      if (!i) {
        await tap('f')
        await ready(() => window.xiang.state.walk && !window.xiang.state.bike)
        await shot('dismount')
      }
      assert.deepEqual(errors, [])
      report.push([i, true, await status()])
    } catch (e) {
      console.error(i, e.message.slice(0, 198), await status().catch(() => null), errors.slice(0, 2))
      await shot('failure').catch(() => {})
      report.push([i, false])
      process.exitCode = 1
    } finally {
      await p.close()
      fs.writeFileSync(out + '/report' + roles.join('') + '.json', JSON.stringify(report))
    }
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
