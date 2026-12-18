import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import sharp from 'sharp'
const args = process.argv.slice(2)
const dir = 'artifacts/turntable'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5379 } })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
  p.on('pageerror', (e) => console.error(e.message.slice(0, 200)))
  p.on('console', (e) => {
    if (e.type() === 'error') console.error(e.text().slice(0, 250))
  })
  await p.goto(server.resolvedUrls.local[0])
  await p.waitForFunction(() => window.ready, undefined, { timeout: 32000 })
  const click = async (k) => p.evaluate((k) => document.querySelector('[data-look="' + k + '"]').click(), k)
  for (const key of args) {
    const i = +key.slice(1),
      hero = key[0] === 'p'
    await p.evaluate((hero) => window.xiang.action(hero ? 'creator' : 'garage'), hero)
    if (hero) await click('pick' + (i % 2))
    await click('pick' + i)
    await p.waitForSelector('[data-look=apply]:enabled')
    const shot = async (name) => {
      await p.waitForTimeout(330)
      const data = await p.screenshot()
      await sharp(data)
        .extract({
          left: hero ? 636 : 450,
          top: hero ? 0 : 105,
          width: hero ? 610 : 990,
          height: hero ? 900 : 690,
        })
        .jpeg({ quality: 95 })
        .toFile(dir + '/' + key + '-' + name + '.jpg')
      console.log(key, name)
    }
    await p.waitForTimeout(520)
    await shot('body')
    if (hero) {
      await click('zoom')
      await shot('face')
    }
    const turn = hero ? 'turnL' : 'turnR'
    await click(turn)
    if (hero) await click(turn)
    await shot('side')
    if (hero) await click('zoom')
    else await click(turn)
    await click(turn)
    await click(turn)
    await shot('back')
  }
} finally {
  await b.close()
  server.httpServer.close()
}
