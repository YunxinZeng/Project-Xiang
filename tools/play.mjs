import { chromium } from 'playwright-core'
import { preview } from 'vite'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import sharp from 'sharp'
const gl = process.argv.includes('--gl')
const kind = process.argv.includes('--soak')
  ? 'soak'
  : process.argv.includes('--contact')
    ? 'contact'
    : process.argv.includes('--editor')
      ? 'editor'
      : process.argv.includes('--jobs')
        ? 'jobs'
        : gl
          ? 'gl'
          : 'gpu'
const server = await preview({ preview: { host: '127.0.0.1', port: 5217 } })
const browser = await chromium.launch({
  channel: process.env.XIANG_BROWSER || 'chrome',
  headless: true,
  args: process.env.XIANG_SOFTWARE
    ? ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']
    : ['--enable-gpu'],
})
const report = { errors: [], kind }
fs.mkdirSync('artifacts', { recursive: true })
async function run() {
  const page = await browser.newPage({
    viewport: process.env.XIANG_SOFTWARE ? { width: 640, height: 360 } : { width: 1536, height: 864 },
  })
  page.on('pageerror', (e) => {
    report.errors.push(e.message)
    console.error(e.stack?.slice(0, 450))
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      report.errors.push(m.text().slice(0, 400))
      console.error(m.text().slice(0, 400))
    }
  })
  const url = server.resolvedUrls.local[0] + (gl ? '?backend=webgl2' : '')
  const wait = (ms) => page.waitForTimeout(ms)
  const shot = async (name) => {
    await page.screenshot({ path: 'artifacts/' + kind + '-' + name + '.png' })
    const file = sharp('artifacts/' + kind + '-' + name + '.png')
    const { entropy } = await file.stats()
    assert.ok(entropy > 2, 'blank scene')
    await file
      .resize(1080)
      .jpeg({ quality: 90 })
      .toFile('artifacts/' + kind + '-' + name + '.jpg')
  }
  if (kind === 'editor') {
    await page.goto(url + 'editor.html')
    await page.waitForSelector('#height')
    await shot('workshop')
    const bounds = await page.locator('#city').boundingBox()
    await page.mouse.click(bounds.x + bounds.width * 0.5 + 130, bounds.y + bounds.height * 0.5 + 45)
    assert.equal(await page.inputValue('#height'), '60')
    await page.click('#building')
    await page.fill('#height', '23')
    await page.fill('#x', '-166')
    await page.fill('#shop', '自测样例')
    await page.click('#apply')
    assert.equal(await page.inputValue('#height'), '23')
    await page.click('#undo')
    assert.equal(await page.inputValue('#height'), '12')
    await page.click('#redo')
    const buffer = Buffer.from(new Float32Array([-1, 0, 1, 1, 0, -1, 0, 2, 0]).buffer)
    const model = {
      asset: { version: '2.0' },
      scene: 0,
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [
        { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-1, 0, -1], max: [1, 2, 1] },
      ],
      bufferViews: [{ buffer: 0, byteLength: 36 }],
      buffers: [{ uri: 'data:application/octet-stream;base64,' + buffer.toString('base64'), byteLength: 36 }],
    }
    await page.setInputFiles('#model', {
      name: 'sample.gltf',
      mimeType: 'model/gltf+json',
      buffer: Buffer.from(JSON.stringify(model)),
    })
    await page.waitForSelector('#clear', { timeout: 4000 })
    // Also exercise a binary container with a proper BIN chunk.
    delete model.buffers[0].uri
    const raw = JSON.stringify(model)
    const json = Buffer.from(raw.padEnd(Math.ceil(raw.length / 4) * 4, ' '))
    const words = (...values) => Buffer.from(new Uint32Array(values).buffer)
    const glb = Buffer.concat([
      words(0x46546c67, 2, json.length + buffer.length + 28, json.length, 0x4e4f534a),
      json,
      words(buffer.length, 0x004e4942),
      buffer,
    ])
    await page.setInputFiles('#model', { name: 'geometry.glb', mimeType: 'model/gltf-binary', buffer: glb })
    await page.waitForFunction(() => localStorage.getItem('xiang.district.1')?.includes('Z2xURg'), null, {
      timeout: 3500,
    })
    report.models = ['gltf', 'glb']
    const download = page.waitForEvent('download')
    await page.click('#save')
    const file = await download
    await file.saveAs('artifacts/block.json')
    await page.click('#road')
    await page.fill('#lanes', '3')
    await page.fill('#width', '10.5')
    await page.click('#apply')
    await page.click('#place')
    await page.selectOption('#kind', 'barrier')
    await page.click('#apply')
    await shot('edit')
    await page.setInputFiles('#import', 'artifacts/block.json')
    await page.waitForSelector('#height')
    await page.click('#photoBox summary')
    await page.fill('#credit', '自动化测试 · 本项目实时帧，仅用于验证切换')
    await page.setInputFiles('#photo', 'artifacts/street.jpg')
    await page.click('#gallery a')
    await page.waitForFunction(() => window.stats?.count > 30, null, { timeout: 40000 })
    await page.locator('input[type=range]:visible').last().fill('42')
    report.data = await page.evaluate(() => ({
      building: xiang.data.city.buildings.at(-1).h,
      credit: document.querySelector('img')?.naturalWidth,
      errors: xiangErrors,
    }))
    console.log(report.data)
    assert.equal(report.data.building, 23)
    assert.ok(report.data.credit > 0)
    await shot('compare')
    assert.deepEqual(report.errors, [])
    return
  }
  await page.goto(url)
  const ready = () => page.waitForFunction(() => window.stats?.count >= 8, null, { timeout: 60000 })
  await ready()
  if (process.env.XIANG_SOFTWARE) {
    report.backend = await page.evaluate(() => stats.backend)
    assert.equal(report.backend, 'WebGL2')
    await page.click('#play')
    await page.waitForFunction(() => stats.count > 13)
    await shot('ci')
    assert.deepEqual(report.errors, [])
    return
  }
  if (kind === 'soak') {
    const cdp = await page.context().newCDPSession(page)
    await page.click('#play')
    report.samples = []
    for (let i = 0; i < Number(process.env.XIANG_LOOPS || 5); i++) {
      for (const key of ['jump5', 'jump1', 'jump3', 'R']) {
        await page.evaluate((k) => xiang.action(k), key)
        await wait(Number(process.env.XIANG_HOLD_MS || 5000))
        await cdp.send('HeapProfiler.collectGarbage')
        const { usedSize } = await cdp.send('Runtime.getHeapUsage')
        const s = await page.evaluate(() => ({
          ...stats,
          colliders: xiang.sim.world.colliders.len(),
          hits: xiang.state.hits,
          errors: xiangErrors,
          people: xiang.traffic.count.people,
        }))
        report.samples.push({ i, key, usedSize, ...s })
        assert.deepEqual(s.errors, [])
        if (key === 'R') console.log(i, s.count, s.bytes, usedSize, s.colliders)
      }
    }
    const cycles = report.samples.filter((a) => a.key === 'R')
    assert.ok(cycles.at(-1).usedSize < cycles[0].usedSize + 24 * 1048576)
    assert.ok(cycles.at(-1).bytes < cycles[0].bytes + 25 * 1048576)
    assert.ok(cycles.at(-1).colliders <= cycles[0].colliders + 12)
    assert.deepEqual(report.errors, [])
    return
  }
  if (kind === 'contact') {
    await page.click('#play')
    await wait(1000)
    await page.keyboard.press('F3')
    for (const s of ['colliders', 'network', 'source']) await page.check('#' + s)
    await wait(900)
    await shot('wire')
    for (const s of ['shadow', 'ao', 'bloom', 'reflection']) {
      await page.uncheck('#fx-' + s)
      await wait(440)
    }
    await shot('plain')
    for (const s of ['shadow', 'ao', 'bloom', 'reflection']) {
      await page.check('#fx-' + s)
      await wait(280)
    }
    await page.uncheck('#network')
    await page.click('#panel .close')
    await page.click('#play')
    await wait(260)
    assert.equal(await page.evaluate(() => xiang.menu.active), true)
    await page.evaluate(() => {
      const { traffic, state } = xiang
      const a = traffic.walkers[0],
        p = [state.x - 0.22, state.z + 10]
      a.unit.spawn(p)
      a.p = p
      a.prev = p
      a.s = { ...a.s, a: p, b: [p[0], p[1] + 18], dx: 0, dz: 1, l: 18 }
      a.o = 0
      a.t = 0
      a.dir = 1
      a.v = 0.1
    })
    await page.keyboard.down('w')
    await page
      .waitForFunction(() => xiang.state.pedHits > 0, null, { timeout: 5800 })
      .catch(async (e) => {
        await shot('fail')
        console.log(
          await page.evaluate(() => [xiang.state, xiang.traffic.walkers[0].p, xiang.menu.page, xiangErrors]),
        )
        throw e
      })
    await page.keyboard.up('w')
    report.hit = await page.evaluate(() => ({
      state: xiang.state,
      counts: xiang.traffic.count,
      live: xiang.traffic.walkers[0].unit.rigid.isEnabled(),
      audio: xiang.menu.audio.read(),
    }))
    await shot('hit')
    console.log(report.hit)
    assert.ok(report.hit.live && report.hit.state.damage > 0 && report.hit.state.pedHits > 0)
    await wait(1900)
    report.recovery = await page.evaluate(() => ({ mode: xiang.traffic.walkers[0].mode, errors: xiangErrors }))
    assert.notEqual(report.recovery.mode, 'recover')
    assert.deepEqual(report.recovery.errors, [])
    assert.deepEqual(report.errors, [])
    return
  }
  if (process.argv.includes('--jobs')) {
    await page.click('#play')
    const key = (k) => page.keyboard.press(k)
    const state = () =>
      page.evaluate(() => ({
        p: xiang.game.job.p,
        z: xiang.state.z,
        x: xiang.state.x,
        walk: xiang.state.walk,
        park: !!xiang.game.park,
        page: xiang.menu.page,
        model: xiang.state.model,
      }))
    await key('f')
    await wait(500)
    report.exit = await state()
    assert.ok(report.exit.walk && report.exit.park)
    await shot('walk')
    await key('f')
    await wait(300)
    assert.ok(!(await state()).walk)
    await page.evaluate(() => {
      xiang.opt.traffic = 0
      xiang.opt.crowd = 0
    })
    report.jobs = []
    // 短程计时、解放西路夜奔、配送、巡游接送。
    const plans = [
      { timed: true, goals: [{ z: 9 }] },
      { timed: true, goals: [{ z: 54 }, { x: -205, z: 55, west: true }, { x: -281, z: 47, west: true }] },
      { goals: [{ z: -113 }, { z: -36 }] },
      { goals: [{ z: -95 }, { z: 8 }] },
    ]
    for (let i = 0; i < plans.length; i++) {
      if (i) {
        await page.click('[data-job=continue]')
        await key('Home')
      }
      await key('j')
      await page.click('[data-job=start' + i + ']')
      for (const goal of plans[i].goals) {
        await page.keyboard.down('w')
        // 计时赛含路口转向：在页面内逐帧打方向与点刹，模拟玩家过弯。
        if (plans[i].timed)
          await page.evaluate(() => {
            window.__steer = setInterval(() => {
              const t = xiang.game.job.target(),
                s = xiang.state,
                set = (code, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
              if (!t || !xiang.menu.active) {
                for (const c of ['KeyA', 'KeyD', 'Space']) set(c, false)
                return
              }
              const want = Math.atan2(t[0] - s.x, s.z - t[1]),
                d = want - s.yaw,
                e = Math.atan2(Math.sin(d), Math.cos(d)),
                hard = Math.abs(e) > 0.55 && s.speed > 12
              set('KeyD', e > 0.12)
              set('KeyA', e < -0.12)
              set('Space', hard)
              set('KeyW', !hard)
            }, 40)
          })
        await page
          .waitForFunction(
            ({ goal, timed }) =>
              !xiang.game.job.p.active ||
              (goal.west
                ? xiang.state.x - (xiang.state.speed ** 2 / 30) * Math.sin(xiang.state.yaw) <= goal.x + 3
                : timed
                  ? xiang.state.z >= goal.z - 2
                  : xiang.state.z + xiang.state.speed ** 2 / 30 >= goal.z - 2),
            { goal, timed: !!plans[i].timed },
            { timeout: 26000 },
          )
          .finally(async () => {
            await page.evaluate(() => {
              clearInterval(window.__steer)
              for (const code of ['KeyA', 'KeyD', 'Space', 'KeyW'])
                window.dispatchEvent(new KeyboardEvent('keyup', { code }))
            })
          })
        await page.keyboard.up('w')
        if (!plans[i].timed) {
          await page.keyboard.down('Space')
          await page.waitForFunction(() => Math.abs(xiang.state.speed) < 0.2)
          await page.keyboard.up('Space')
          console.log('stop', goal.z, await state())
          if (i === 3) await shot('taxi')
          await key('e')
        }
      }
      await wait(250)
      report.jobs.push(await state())
      console.log(report.jobs.at(-1))
      assert.equal(report.jobs.at(-1).p.wins, i + 1)
      assert.equal(report.jobs.at(-1).p.streak, i + 1)
    }
    const coins = report.jobs.at(-1).p.coins
    assert.ok(coins >= 640 && coins <= 1000, 'medal and combo payout out of range: ' + coins)
    assert.ok(report.jobs[0].p.best.sprint > 0)
    await shot('reward')
    await page.reload()
    await ready()
    await page.click('[data-shell=saves]')
    await page.click('[data-job=load0]')
    await wait(400)
    report.restore = await state()
    assert.equal(report.restore.p.coins, coins)
    assert.equal(report.restore.p.streak, 4)
    assert.equal(report.restore.model, 1)
    await key('m')
    await page.click('[data-k=jump3]')
    await key('e')
    await wait(200)
    assert.equal((await state()).p.coins, coins + 35)
    await page.evaluate(() => {
      xiang.opt.crowd = 15
    })
    await page.evaluate(() => {
      xiang.opt.crowd = 15
    })
    await page.waitForFunction(() => xiang.traffic.walkers.some((w) => w.live))
    await page.evaluate(() => {
      const { traffic, state } = xiang
      const a = traffic.walkers.find((w) => w.live)
      const p = [state.x, state.z - 2]
      a.unit.spawn(p)
      a.prev = a.p = p
    })
    await key('e')
    await wait(280)
    assert.equal(await page.textContent('#title'), '街坊 · 你好')
    await shot('dialog')
    await page.click('[data-job=taiping]')
    await wait(320)
    report.dialog = await page.evaluate(() => xiang.status().destination)
    assert.equal(report.dialog, 5)
    assert.deepEqual(report.errors, [])
    console.log('jobs passed')
    return
  }
  await shot('home')
  report.backend = await page.evaluate(() => stats.backend)
  assert.equal(report.backend, gl ? 'WebGL2' : 'WebGPU')
  await page.click('#fullbtn')
  await wait(350)
  report.full = await page.evaluate(() => !!document.fullscreenElement)
  if (report.full) await page.keyboard.press('Alt+Enter')
  await page.click('#play')
  await wait(650)
  const probe = () =>
    page.evaluate(() => ({
      yaw: xiang.status().view,
      locked: !!document.pointerLockElement,
      page: xiang.menu.page,
      audio: xiang.menu.audio?.ctx.state,
      rms: xiang.menu.audio?.read(),
      z: xiang.state.z,
      count: xiang.traffic.count,
      errors: window.xiangErrors,
      stats,
    }))
  report.start = await probe()
  assert.ok(report.full && report.start.locked && report.start.audio === 'running')
  await page.mouse.move(460, 300)
  await page.mouse.move(647, 310, { steps: 5 })
  await wait(350)
  report.mouse = await probe()
  assert.ok(Math.abs(report.mouse.yaw - report.start.yaw) > 0.1)
  await page.keyboard.down('z')
  await wait(400)
  report.horn = await probe()
  await page.keyboard.up('z')
  assert.ok(report.horn.rms > 0)
  await page.keyboard.press('Escape')
  await wait(450)
  report.pause = await probe()
  await page.keyboard.down('w')
  await wait(300)
  await page.keyboard.up('w')
  assert.equal((await probe()).z, report.pause.z)
  assert.ok(!report.pause.locked && report.pause.audio === 'suspended')
  assert.equal(report.pause.page, 'home')
  await page.click('[data-shell=controls]')
  await page.locator('[data-key=sensitivity]').fill('1.42')
  await page.click('[data-shell=home]')
  await page.click('#play')
  await wait(400)
  await page.keyboard.down('w')
  await wait(1600)
  await page.keyboard.up('w')
  report.driving = await probe()
  await shot('drive')
  assert.ok(report.driving.z > report.start.z + 1)
  await page.keyboard.press('m')
  await wait(400)
  await shot('nav')
  assert.equal((await probe()).page, 'M')
  await page.reload()
  await ready()
  report.saved = await page.evaluate(() => xiang.settings.sensitivity)
  assert.equal(report.saved, 1.42)
  console.log(JSON.stringify(report).slice(0, 2100))
  assert.equal(report.errors.length, 0)
}
try {
  await run()
} finally {
  fs.writeFileSync('artifacts/' + kind + '-test.json', JSON.stringify(report, null, 2))
  await browser.close()
  await server.close()
}
