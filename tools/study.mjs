// Use a locally supplied photograph. The file stays in the temporary browser context.
import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import sharp from 'sharp'
import assert from 'node:assert/strict'
const filename = process.argv[2]
assert.ok(filename && fs.existsSync(filename), 'pass a local reference photograph')
const dir = 'artifacts/study'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5296 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 1560, height: 1164 } })
  await page.goto(server.resolvedUrls.local[0] + 'editor.html')
  const view = JSON.parse(
    process.env.XIANG_VIEW || '{"x":-106.3,"y":1.64,"z":73.8,"yaw":197.6,"pitch":21.75,"fov":32.5}',
  )
  const data = (await sharp(filename).resize(1560).jpeg({ quality: 94 }).toBuffer()).toString('base64')
  await page.evaluate(
    async ({ data, view }) => {
      const file = await (await fetch('data:image/jpeg;base64,' + data)).blob()
      await new Promise((resolve, reject) => {
        const r = indexedDB.open('xiang.photo', 1)
        r.onupgradeneeded = () => r.result.createObjectStore('local', { keyPath: 'id' })
        r.onsuccess = () => {
          const tx = r.result.transaction('local', 'readwrite')
          tx.objectStore('local').put({ name: 'Huang Xing', file, id: 'huang', camera: view })
          tx.oncomplete = () => {
            r.result.close()
            resolve()
          }
          tx.onabort = () => reject(tx.error)
        }
        r.onerror = () => reject(r.error)
      })
    },
    { data, view },
  )
  await page.goto(server.resolvedUrls.local[0] + '?compare=huang')
  await page.waitForFunction(() => window.stats?.count > 25 || window.xiangErrors?.length)
  console.log(view, await page.evaluate(() => window.xiangErrors))
  await page.evaluate(() => {
    xiang.opt.hour = 13.8
    xiang.opt.wet = 0
    xiang.opt.rain = 0
  })
  await page.waitForTimeout(1200)
  await page.screenshot({ path: dir + '/split.jpg', quality: 92 })
  await page.evaluate(() => {
    document.querySelector('img[alt="本机参考"]').parentElement.hidden = true
  })
  const shot = await page.screenshot({ path: dir + '/game.jpg', quality: 95 })
  await sharp(shot)
    .resize(780)
    .toFile(dir + '/check.jpg')
  assert.deepEqual(await page.evaluate(() => window.xiangErrors), [])
  fs.writeFileSync(dir + '/camera.json', JSON.stringify(view, null, 2))
} finally {
  await browser.close()
  server.httpServer.close()
}
