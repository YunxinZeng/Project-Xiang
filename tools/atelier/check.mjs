// Fresh Chromium profile; input is Playwright keyboard, not device validation.
import fs from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const flags = process.argv.slice(2),
  gl = flags.includes('--gl'),
  low = flags.includes('--lod'),
  video = flags.includes('--video')
const id = (gl ? 'gl' : 'gpu') + (low ? '-mobile' : '-pc')
const dir = 'artifacts/atelier/' + id + '/'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5367 } })
const b = await chromium.launch({
  channel: 'chrome',
  args: ['--enable-gpu', '--disable-background-timer-throttling'],
})
const p = await b.newPage({ viewport: { width: 1536, height: 864 }, acceptDownloads: true })
const errors = [],
  frames = []
p.setDefaultTimeout(10500)
p.on('pageerror', (e) => {
  errors.push(e.message)
  console.log('PAGE', e.message.slice(0, 220))
})
p.on('console', (e) => {
  if (e.type() === 'error' || /回退|THREE\.|validation error/.test(e.text())) {
    console.log(e.type(), e.text().slice(0, 250))
    if (e.type() === 'error' || e.text().includes('回退')) errors.push(e.text().slice(0, 300))
  }
})
const wait = (n) => p.waitForTimeout(n),
  key = (k) => p.keyboard.press(k),
  click = (s) => p.locator(s).first().click(),
  check = (f) => p.waitForFunction(f)
async function shot(name, ms = 200) {
  await wait(ms)
  const data = await p.evaluate(() => ({
    page: xiang.menu.page,
    avatar: xiang.settings.avatar,
    walk: xiang.state.walk,
    speed: xiang.state.speed,
    eye: xiang.status().eye,
    position: [xiang.state.x, xiang.state.z],
    rain: xiang.opt.rain,
    hour: xiang.opt.hour,
    crouch: xiang.state.crouch,
    air: xiang.state.airborne,
    triangles: stats.tri,
    draw: stats.draw,
    backend: stats.backend,
    detail: xiang.traffic.count,
    errors: window.xiangErrors,
    buffer: [world.width, world.height],
  }))
  frames.push({ name, ...data })
  console.log(name, data.backend, data.walk, data.speed.toFixed(1), data.triangles, data.page)
  await p.screenshot({ path: dir + name + '.jpg', quality: 96 })
}
async function start() {
  if (!video) return
  await p.evaluate(() => {
    const r = (window.recorder = new MediaRecorder(world.captureStream(30), {
      mimeType: 'video/webm;codecs=vp9',
      videoBitsPerSecond: 14900000,
    }))
    window.blocks = []
    r.ondataavailable = (e) => {
      if (e.data.size) window.blocks.push(e.data)
    }
    r.start(500)
  })
}
async function end(name) {
  if (!video) return
  const downloading = p.waitForEvent('download')
  await p.evaluate(() => {
    const r = window.recorder
    r.onstop = () => {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob(window.blocks, { type: 'video/webm' }))
      a.download = 'game.webm'
      a.click()
      r.stream.getTracks().forEach((t) => t.stop())
    }
    r.stop()
  })
  await (await downloading).saveAs(dir + name + '.webm')
}
try {
  await p.goto(
    server.resolvedUrls.local[0] + '?' + (gl ? 'backend=webgl2&' : '') + (low ? 'characterLOD=mobile' : ''),
  )
  await p.waitForFunction(() => window.ready, undefined, { timeout: 46000 })
  await wait(500)
  await click('[data-shell=creator]')
  await click('[data-look=pick1]')
  await click('[data-look=pick9]')
  await p.waitForSelector('[data-look=apply]:enabled')
  await shot('creator', 690)
  await click('[data-look=zoom]')
  await shot('portrait', 440)
  await click('[data-look=apply]')
  await check(() => xiang.menu.active && xiang.settings.avatar === 9)
  await p.evaluate(() => Object.assign(xiang.opt, { hour: 12.4, rain: 0, wet: 0.08 }))
  await shot('car', 920)
  // Warm the destination shaders before measuring the real-time transition.
  if (video) {
    await key('f')
    await check(() => xiang.state.walk)
    await wait(1490)
    await key('f')
    await check(() => !xiang.state.walk)
    await wait(1400)
  }
  await start()
  await wait(570)
  await key('f')
  await check(() => xiang.state.walk)
  await shot('exit', 610)
  await shot('day', 980)
  await key('f')
  await check(() => !xiang.state.walk)
  await shot('enter', 530)
  await wait(1000)
  await p.keyboard.down('w')
  await check(() => xiang.state.speed > 1)
  await shot('drive', 520)
  await p.keyboard.up('w')
  await p.keyboard.down('Space')
  await check(() => Math.abs(xiang.state.speed) < 0.18)
  await p.keyboard.up('Space')
  await wait(650)
  await key('f')
  await check(() => xiang.state.walk)
  await wait(1540)
  await end('seat')
  await key('q')
  await check(() => xiang.status().eye)
  await shot('first')
  await key('q')
  await check(() => !xiang.status().eye)
  await key('t')
  await check(() => xiang.menu.page === 'phone')
  await shot('phone')
  await key('Escape')
  await check(() => xiang.menu.active)
  await key('c')
  await check(() => xiang.state.crouch)
  await shot('crouch', 600)
  await key('c')
  await check(() => !xiang.state.crouch)
  await p.evaluate(() => {
    xiang.settings.zoom = 0.65
  })
  await wait(700)
  await start()
  await wait(570)
  await p.keyboard.down('w')
  await check(() => xiang.state.speed > 1.3)
  await shot('walk', 1540)
  await wait(800)
  await key('ShiftLeft')
  await check(() => xiang.state.speed > 4.1)
  await shot('run', 986)
  await wait(750)
  await key('Space')
  await check(() => xiang.state.airborne)
  await shot('jump', 125)
  await wait(1490)
  await p.keyboard.up('w')
  await wait(930)
  await p.keyboard.down('d')
  await wait(500)
  await p.keyboard.up('d')
  await wait(680)
  await end('stride')
  await key('n')
  await click('[data-app=flip]')
  await shot('selfie', 610)
  for (const [tag, hour, rain] of [
    ['sunset', 17.98, 0],
    ['rain', 14.7, 1],
    ['night', 21.3, 0.15],
  ]) {
    await p.evaluate(([hour, rain]) => Object.assign(xiang.opt, { hour, rain, wet: rain }), [hour, rain])
    await shot(tag, 710)
  }

  await key('Escape')
  await p.waitForSelector('.apps [data-app=map]')
  await key('Escape')
  await check(() => xiang.menu.active)
  await p.evaluate(() => {
    // Place only the player near an existing live pedestrian, never replace the actor or collision rig.
    const w = xiang.traffic.walkers.find((w) => w.live && w.mode === 'walk')
    if (!w) throw Error('no live pedestrian')
    const [x, z] = w.p
    Object.assign(xiang.opt, { hour: 13.3, rain: 0, wet: 0 })
    xiang.reset([x + Math.sin(w.a) * 3.9, z - Math.cos(w.a) * 3.9], w.a + Math.PI, true)
    xiang.settings.cameraWalk = 1
  })
  await check(() => xiang.traffic.count.detailedWalkers > 0)
  await shot('npc', 490)
  await key('q')
  await key('e')
  await shot('reach', 310)
  await p.evaluate(() => {
    xiang.settings.jacket = 1
  })
  await shot('jacket', 370)
  assert(await p.evaluate(() => document.querySelector('#portrait img').naturalWidth > 0))
  assert.equal(frames[0].backend, gl ? 'WebGL2' : 'WebGPU')
  assert.deepEqual(errors, [])
  assert.deepEqual(await p.evaluate(() => window.xiangErrors), [])
} finally {
  fs.writeFileSync(dir + 'report.json', JSON.stringify({ frames, errors }, null, 2))
  await p.screenshot({ path: dir + 'last.jpg' }).catch(() => {})
  await b.close()
  server.httpServer.close()
}
