import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const server = await preview({ preview: { host: '127.0.0.1', port: 5260 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const result = []
try {
  for (const gl of [false, true]) {
    const p = await browser.newPage({ viewport: { width: 1280, height: 720 } })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message.slice(0, 100))
    })
    p.on('console', (m) => {
      if (m.type() === 'error' || m.text().includes('fallback')) {
        console.log(m.text().slice(0, 250))
        errors.push(m.text().slice(0, 150))
      }
    })
    await p.goto(server.resolvedUrls.local[0] + (gl ? '?backend=webgl2' : ''))
    await p.click('#play', { timeout: 20000 })
    await p.waitForFunction(() => window.stats?.count > 15)
    await p.keyboard.press('F3')
    await p.locator('#s-sharp').fill('0.2')
    await p.waitForTimeout(1200)
    await p.keyboard.press('F3')
    await p.waitForTimeout(700)
    const sample = await p.evaluate(() => ({
      backend: stats.backend,
      ...xiang.textureReport(),
      errors: xiangErrors,
    }))
    console.log(sample)
    result.push(sample)
    await p.screenshot({ path: 'artifacts/display-' + sample.backend + '.jpg' })
    assert.deepEqual(errors, [])
    assert.equal(sample.source, 'KTX2')
    assert.equal(sample.mips, 11)
    await p.close()
  }
  fs.writeFileSync('artifacts/display.json', JSON.stringify(result, null, 2))
} finally {
  await browser.close()
  await server.close()
}
