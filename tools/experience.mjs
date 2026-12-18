import { chromium } from 'playwright-core'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import sharp from 'sharp'
import fs from 'node:fs'
const dir = 'artifacts/experience'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5255 } })
const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu'],
  ignoreDefaultArgs: ['--mute-audio'],
})
const p = await browser.newPage({ viewport: { width: 1720, height: 900 } })
const errors = []
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log(e.stack.slice(0, 300))
})
p.on('console', (e) => {
  if (e.type() === 'error') console.log(e.text().slice(0, 150))
})
const wait = (ms) => p.waitForTimeout(ms)
const key = async (k) => {
  await p.keyboard.press(k)
  await wait(300)
}
const shot = async (n) => {
  await wait(380)
  const b = await p.screenshot({ path: dir + '/' + n + '.png' })
  await sharp(b)
    .resize(1000)
    .jpeg({ quality: 92 })
    .toFile(dir + '/' + n + '.jpg')
  assert.ok((await sharp(b).stats()).entropy > 1.6)
  console.log(n)
}
try {
  await p.goto(server.resolvedUrls.local[0])
  await p.click('#play', { timeout: 25000 })
  await wait(1000)
  await key('q')
  await key('q')
  await shot('cockpit')
  assert.ok(await p.evaluate(() => xiang.status().cockpit))
  await key('q')
  await shot('plate')
  await key('f')
  await p.keyboard.down('w')
  await wait(1060)
  await p.keyboard.up('w')
  await shot('walk')
  await key('Space')
  assert.ok(await p.evaluate(() => xiang.state.y > 1.1))
  await wait(850)
  await key('q')
  assert.ok(await p.evaluate(() => xiang.status().eye))
  await key('q')
  await p.evaluate(() => {
    xiang.settings.zoom = 0.62
  })
  await p.mouse.move(736, 453)
  await wait(700)
  await shot('face')
  await key('F5')
  await key('Home')
  await key('F9')
  assert.ok(await p.evaluate(() => xiang.state.walk))
  await key('Home')
  await key('F11')
  await wait(600)
  await key('F11')
  await key('m')
  await p.click('#clock')
  await shot('clock')
  await key('m')
  await p.click('#garden')
  const tap = async (k) => {
    await p.click('[data-app="' + k + '"]', { timeout: 6000 })
    await wait(130)
  }
  await key('t')
  await shot('phone')
  for (const a of ['map', 'car', 'music', 'wallet', 'bag', 'contacts', 'guide', 'dispatch']) {
    await tap(a)
    await tap('home')
  }
  await tap('chat')
  await tap('accept')
  await tap('exit')
  await shot('entrance')
  await key('f')
  await shot('roof')
  assert.ok(await p.evaluate(() => xiang.state.y > 60))
  await key('n')
  await tap('snap')
  await p.waitForSelector('#gallery img', { timeout: 6000 })
  await shot('album')
  const data = await p.evaluate(async () =>
    Array.from(new Uint8Array(await (await fetch(document.querySelector('#gallery img').src)).arrayBuffer())),
  )
  const photo = Buffer.from(data)
  fs.writeFileSync(dir + '/photo.jpg', photo)
  assert.ok((await sharp(photo).stats()).entropy > 1.5)
  await tap('exit')
  assert.equal(await p.evaluate(() => xiang.game.job.p.life.story), 2)
  await key('f')
  assert.ok(await p.evaluate(() => xiang.state.y < 2))
  await key('t')
  await tap('city')
  await tap('tea')
  await tap('home')
  await tap('wallet')
  await shot('wallet')
  await tap('home')
  await tap('bag')
  await tap('wear')
  await tap('avatar')
  await tap('exit')
  await key('F5')
  await key('Home')
  await key('F9')
  assert.equal(await p.evaluate(() => xiang.game.job.p.coins), 148)
  assert.equal(await p.evaluate(() => xiang.game.job.p.life.story), 3)
  await shot('outfit')
  assert.deepEqual(errors, [])
  console.log('PASS')
} finally {
  await browser.close()
  await server.close()
}
