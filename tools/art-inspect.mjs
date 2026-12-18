// Local, non-gameplay art inspection. Pose the camera for a single frame in the running renderer.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { chromium } from 'playwright-core'
import sharp from 'sharp'
const dir = 'artifacts/art-inspect'
fs.mkdirSync(dir, { recursive: true })
const server = await createServer({ server: { host: '127.0.0.1', port: 5376, hmr: false } })
await server.listen()
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
const errors = []
p.on('pageerror', (e) => {
  console.log(e.message)
  errors.push(e.message)
})
p.on('console', (e) => {
  if (e.type() === 'error') errors.push(e.text().slice(0, 210))
})
try {
  await p.goto(server.resolvedUrls.local[0])
  await p.click('#play', { timeout: 40000 })
  await p.waitForTimeout(900)
  await p.evaluate(async () => {
    window.art = await import('/src/render/render.ts')
    xiang.opt.hour = 16.6
  })
  async function capture(name, eye, at, fov) {
    await p.evaluate(
      ({ eye, at, fov }) => {
        const { camera } = window.art
        const original = camera.updateProjectionMatrix
        window.restoreLens = () => {
          camera.updateProjectionMatrix = original
        }
        camera.updateProjectionMatrix = function () {
          this.position.set(...eye)
          this.lookAt(...at)
          this.fov = fov
          original.call(this)
        }
      },
      { eye, at, fov },
    )
    await p.waitForTimeout(420)
    const data = await p.evaluate(async () => {
      const { renderer } = window.art
      await new Promise((res, reject) => {
        const timeout = setTimeout(() => reject(Error('No game frame received within 8s')), 8000)
        window.addEventListener(
          'xiang-frame',
          () => {
            clearTimeout(timeout)
            res(true)
          },
          { once: true },
        )
      })
      const data = renderer.domElement.toDataURL('image/png').split(',')[1]
      window.restoreLens()
      return data
    })
    const b = Buffer.from(data, 'base64')
    fs.writeFileSync(dir + '/' + name + '.png', b)
    const img = sharp(b)
    assert.ok((await img.stats()).entropy > 1.35)
    await img
      .resize(800)
      .jpeg({ quality: 94 })
      .toFile(dir + '/' + name + '.jpg')
    console.log(name)
  }
  const facesOnly = process.argv.includes('--faces')
  if (!facesOnly) {
    await p.keyboard.press('j')
    await p.click('[data-job="car1"]')
    await p.click('[data-shell="home"]')
    await p.click('#play')
    await p.waitForTimeout(750)
    await capture('taxi', [-131.35, 1.64, -132.96], [-125.9, 0.83, -129.12], 31)
    await p.keyboard.press('Escape')
    await p.waitForTimeout(650)
    const perf = process.argv.includes('--art-only')
      ? null
      : await p.evaluate(async () => {
          const { renderer } = window.art
          const frames = async () => {
            const d = []
            for (let i = 0; i < 5; i++) {
              await new Promise((r) => window.addEventListener('xiang-frame', r, { once: true }))
              d.push([renderer.info.render.drawCalls, renderer.info.render.triangles])
            }
            return d
          }
          const normal = await frames()
          const sun = window.art.scene.children.find((c) => c.isDirectionalLight)
          const old = sun.shadow.autoUpdate
          sun.shadow.autoUpdate = true
          const forced = await frames()
          sun.shadow.autoUpdate = old
          return { normal, forced }
        })
    console.log('paused', JSON.stringify(perf))
    if (perf) fs.writeFileSync(dir + '/paused-shadow.json', JSON.stringify(perf))
    const npc = await p.evaluate(() => {
      const car = xiang.traffic.cars
        .filter((c) => c.live && c.id % 6 === 0)
        .map((c) => ({ p: c.unit.rigid.translation(), a: c.yaw }))
        .sort((a, b) => Math.hypot(a.p.x + 126, a.p.z + 129) - Math.hypot(b.p.x + 126, b.p.z + 129))[0]
      if (!car) return
      const { x, z } = car.p,
        a = car.a
      return {
        eye: [x - 4.85 * Math.cos(a) - 4.4 * Math.sin(a), 1.57, z - 4.85 * Math.sin(a) + 4.4 * Math.cos(a)],
        at: [x, 0.9, z],
      }
    })
    if (npc) await capture('traffic', npc.eye, npc.at, 35)
    if (perf) assert.ok(perf.normal[4][1] < perf.forced[4][1])
    await p.click('#play')
  }
  for (const avatar of [0, 1]) {
    await p.evaluate(async (avatar) => {
      const { dress } = await import('/src/traffic/people.ts')
      await dress(avatar)
      xiang.settings.avatar = avatar
      xiang.reset([-101, -54], Math.PI / 2, true)
    }, avatar)
    await p.waitForTimeout(650)
    await capture('person-' + avatar, [-99.75, 1.58, -53.47], [-101, 1.46 - avatar * 0.082, -54], 31)
    await capture('jacket-' + avatar, [-102.5, 1.65, -54.59], [-101, 1.31 - avatar * 0.082, -54], 35)
  }
  if (!facesOnly) {
    await capture('lobby', [-95, 2.34, -45], [-80, 3.25, -44], 41)
    await capture('mall', [-137, 7, -59], [-78, 17, -44], 44)
    await capture('towers', [367, 214, 501], [96, 174, -28], 45)
  }
  const share = await p.evaluate(() => {
    const meshes = []
    window.art.scene.traverseVisible((n) => {
      if (n.isSkinnedMesh) meshes.push(n.geometry)
    })
    return {
      residents: meshes.length,
      positionBuffers: new Set(meshes.map((m) => m.attributes.position)).size,
      colors: new Set(meshes.map((m) => m.attributes.color)).size,
      backend: stats.backend,
      errors: window.xiangErrors,
    }
  })
  console.log(share)
  assert.ok(share.positionBuffers <= 3 && share.residents > 0)
  assert.deepEqual(share.errors, [])
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
