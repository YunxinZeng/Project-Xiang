// End-to-end check of the standalone production server in the delivery folder.
import { chromium } from 'playwright-core'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import assert from 'node:assert/strict'
import { writeFileSync, mkdirSync } from 'node:fs'
const local = spawn(process.execPath, ['tools/serve.mjs'], {
  windowsHide: true,
  env: { ...process.env, XIANG_PORT: '0' },
  stdio: ['ignore', 'pipe', 'inherit'],
})
let browser
try {
  const [chunk] = await once(local.stdout, 'data')
  const url = chunk.toString().match(/http:\/\/127\.0\.0\.1:\d+\//)[0]
  browser = await chromium.launch({
    channel: process.env.XIANG_BROWSER || 'chrome',
    headless: true,
    args: ['--enable-gpu'],
  })
  const p = await browser.newPage({ viewport: { width: 1560, height: 920 } })
  const errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  await p.goto(url)
  await p.waitForFunction(() => window.stats?.count > 90)
  await p.click('#play')
  await p.keyboard.down('w')
  await p.waitForTimeout(1300)
  await p.keyboard.up('w')
  const result = await p.evaluate(() => ({
    backend: window.stats.backend,
    speed: xiang.state.speed,
    count: stats.count,
    errors: window.xiangErrors,
  }))
  assert.ok(result.speed > 2)
  assert.deepEqual(result.errors, [])
  assert.deepEqual(errors, [])
  mkdirSync('artifacts', { recursive: true })
  await p.screenshot({ path: 'artifacts/installed.png' })
  writeFileSync('artifacts/installed.json', JSON.stringify(result))
  console.log('Installed server passed', result)
} finally {
  await browser?.close()
  local.kill()
}
