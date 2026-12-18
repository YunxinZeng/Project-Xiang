import { chromium } from 'playwright-core'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import sharp from 'sharp'
const dir = 'artifacts/studio'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { port: 5398, host: '127.0.0.1' } })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  const page = await b.newPage({ viewport: { width: 1366, height: 768 } })
  page.setDefaultTimeout(8000)
  page.on('pageerror', (e) => console.error(e.message))
  const click = (sel) => page.locator(sel).first().click()
  const shot = async (key) => page.screenshot({ path: dir + '/' + key + '.jpg', quality: 91 })
  await page.goto(server.resolvedUrls.local[0])
  await page.waitForFunction(() => window.ready, undefined, { timeout: 36000 })
  await page.waitForTimeout(700)
  await shot('home')
  for (const hero of [true, false]) {
    const role = hero ? 'creator' : 'garage'
    await click('[data-shell=' + role + ']')
    const tiles = []
    for (let j = 0; j < 10; j++) {
      if (hero && j % 2) await click('[data-look=pick1]')
      if (hero && !(j % 2)) await click('[data-look=pick0]')
      await click('[data-look=pick' + (hero ? j : j + 3) + ']')
      await page.locator('[data-look=apply]:enabled').waitFor()
      await page.waitForTimeout(j ? 330 : 1050)
      const img = await shot(role + j)
      const width = hero ? 300 : 420,
        height = hero ? 400 : 288
      const input = await sharp(img)
        .extract(
          hero
            ? { left: 650, top: 0, width: 576, height: 768 }
            : { left: 420, top: 95, width: 938, height: 644 },
        )
        .resize(width, height)
        .png()
        .toBuffer()
      tiles.push({ input, left: (j % 5) * width, top: Math.floor(j / 5) * height })
      console.log(role, j, await page.locator('[data-look=apply]').innerText())
    }
    await sharp({
      create: { width: hero ? 1500 : 2100, height: hero ? 800 : 576, channels: 3, background: '#061324' },
    })
      .composite(tiles)
      .jpeg({ quality: 91 })
      .toFile(dir + '/' + role + '.jpg')
    if (hero) {
      await click('[data-look=zoom]')
      await page.waitForTimeout(400)
      await shot('face')
      const file = page.waitForEvent('filechooser')
      await click('[data-look=photo]')
      await (await file).setFiles(dir + '/home.jpg')
      await page.waitForSelector('html.user-portrait', { state: 'attached' })
    }
    await click('[data-look=apply]')
    await page.waitForFunction(() => window.xiang.menu.active)
    assert.equal(
      await page.evaluate((hero) => (hero ? window.xiang.settings.avatar : window.xiang.sim.state.model), hero),
      hero ? 9 : 12,
    )
    await page.evaluate(() => window.xiang.menu.pause())
  }
  await page.evaluate(() => window.xiang.action('bag'))
  const file = page.waitForEvent('filechooser')
  await click('[data-app=wallpaper]')
  await (await file).setFiles(dir + '/home.jpg')
  await page.waitForSelector('html.user-wallpaper', { state: 'attached' })
  await page.reload()
  await page.waitForFunction(() => window.ready, undefined, { timeout: 36000 })
  await page.waitForSelector('html.user-wallpaper.user-portrait', { state: 'attached' })
  assert.equal(await page.evaluate(() => window.xiang.settings.avatar), 9)
  await page.evaluate(() => window.xiang.action('phone'))
  await page.waitForTimeout(300)
  await shot('phone')
  assert.deepEqual(await page.evaluate(() => window.xiangErrors), [])
  console.log('Local image reload and avatar choice passed')
} finally {
  await b.close()
  server.httpServer.close()
}
