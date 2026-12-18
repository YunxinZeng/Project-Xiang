import { chromium } from 'playwright-core'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const server = await preview({ preview: { host: '127.0.0.1', port: 5299 } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu'],
  ignoreDefaultArgs: ['--mute-audio'],
})
try {
  const page = await browser.newPage()
  await page.goto(server.resolvedUrls.local[0])
  await page.click('#play')
  const cdp = await browser.newBrowserCDPSession()
  const report = {}
  async function probe(k) {
    if (k !== 'pause')
      await page.waitForFunction(
        () => xiang.menu.active && xiang.menu.audio.ctx.state === 'running' && stats.count > 10,
      )
    await page.waitForTimeout(600)
    const pids = (await cdp.send('SystemInfo.getProcessInfo')).processInfo.map((a) => String(a.id))
    const os = JSON.parse(
      execFileSync('py', ['-3.11', 'tools/peak.py', ...pids], { encoding: 'utf8', windowsHide: true }),
    )
    report[k] = {
      ...os,
      ...(await page.evaluate(() => ({
        state: xiang.menu.audio.ctx.state,
        mix: xiang.menu.audio.read(),
        mode: xiang.mode(),
      }))),
    }
    console.log(k, report[k])
  }
  await page.evaluate(() => {
    Object.assign(xiang.settings, { music: 0, ambient: 0, effects: 0 })
    xiang.menu.audio.apply()
  })
  await probe('motor')
  await page.keyboard.down('z')
  await probe('horn')
  await page.keyboard.up('z')
  await page.keyboard.press('Escape')
  await probe('pause')
  await page.click('#play')
  await page.evaluate(() => {
    Object.assign(xiang.settings, { vehicle: 0, ambient: 0.6 })
    xiang.menu.audio.apply()
  })
  await page.keyboard.press('y')
  await probe('rain')
  await page.evaluate(() => {
    Object.assign(xiang.settings, { ambient: 0, effects: 0.8 })
    xiang.menu.audio.apply()
  })
  await page.keyboard.press('f')
  await page.keyboard.down('w')
  await probe('steps')
  await page.keyboard.up('w')
  fs.writeFileSync('artifacts/audio.json', JSON.stringify(report, null, 2))
  assert.ok(
    ['motor', 'horn', 'rain', 'steps'].every((k) => report[k].matched > 0 && report[k].average > 0.001) &&
      report.motor.mix > 0.001 &&
      report.motor.maximum > 0.005 &&
      report.horn.maximum > report.motor.maximum &&
      report.pause.state === 'suspended' &&
      report.pause.maximum < 0.0001 &&
      report.rain.maximum > 0 &&
      report.steps.maximum > 0,
  )
} finally {
  await browser.close()
  await server.close()
}
