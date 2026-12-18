import { preview } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const dir = 'artifacts/rtx/packs/'
fs.mkdirSync(dir, { recursive: true })
const app = await preview({ preview: { host: '127.0.0.1', port: 5355 } })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const p = await b.newPage({ viewport: { width: 1720, height: 840 } })
const errors = []
p.on('pageerror', (e) => {
  console.log(e.message.slice(0, 200))
  errors.push(e.message)
})
p.on('console', (e) => {
  if (e.type() === 'error' || /GPUValidation|ShaderModule|回退|贴图校验失败/.test(e.text())) {
    console.log(e.text().slice(0, 160))
    errors.push(e.text().slice(0, 180))
  }
})
const check = async (name) => {
  await p.waitForFunction(() => window.stats?.count > 6)
  const hit = await p.evaluate(() =>
    performance
      .getEntriesByType('resource')
      .map((e) => new URL(e.name).pathname)
      .filter((k) => k.match(/packs\/|people\/lod/)),
  )
  console.log(name, hit)
  return hit
}
const click = (k) => p.locator(k).first().click()
const home = (key) => click('[data-shell=' + key + ']')
const shot = async (name) => {
  await p.waitForTimeout(450)
  await p.screenshot({ path: dir + name + '.jpg', quality: 94 })
}
const toggle = (id) => click('[data-pack="xiang.' + id + '"]')
const save = async () => {
  await p.getByText('保存选择', { exact: true }).click()
  await p.reload()
}
try {
  await p.goto(app.resolvedUrls.local[0])
  assert((await check('first')).some((k) => k.includes('xiang.people')))
  await home('rtx')
  await shot('rtx')
  await home('packs')
  await toggle('ultra')
  assert.equal(await p.locator('[data-pack][aria-pressed=true]').count(), 5)
  await shot('packages')
  await save()
  let urls = await check('ultra')
  assert.equal(urls.filter((x) => x.includes('road4k')).length, 2)
  assert(urls.some((k) => k.includes('xiang.coupes')))
  await home('play')
  await p.waitForFunction(() => xiang.menu.active)
  await p.keyboard.down('w')
  await p.waitForFunction(() => xiang.state.speed > 3)
  await p.keyboard.up('w')
  await shot('ultra')
  await p.keyboard.press('Escape')
  await home('packs')
  await toggle('road2k')
  assert.equal(await p.locator('[data-pack="xiang.ultra"]').getAttribute('aria-pressed'), 'false')
  await save()
  urls = await check('2K')
  assert.equal(urls.filter((x) => x.includes('road2k')).length, 2)
  assert(!urls.some((x) => x.includes('road4k')))
  await home('packs')
  await p.getByText('标准包', { exact: true }).click()
  await save()
  urls = await check('standard')
  assert(urls.some((k) => k.includes('people/lod/')))
  assert(!urls.some((k) => k.includes('xiang.')))
  await home('play')
  await shot('standard')
  assert.equal(errors.length, 0)
  console.log('PASS')
} finally {
  await p.screenshot({ path: dir + 'last.jpg' }).catch(() => {})
  await b.close()
  app.httpServer.close()
}
