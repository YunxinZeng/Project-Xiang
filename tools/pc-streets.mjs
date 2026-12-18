// Two isolated runs of the exact same camera fixtures. No source image is drawn into the scene.
// node tools/pc-streets.mjs [prior dist path] [optional comma-separated views]
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { preview } from 'vite'
const target = process.argv[2] || 'dist',
  views = (process.argv[3] || 'ifs,hx,hxStreet,hxPlaza,tree,people').split(',')
const dir = 'artifacts/pc-release/streets/' + (target === 'dist' ? 'after/' : 'before/')
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ build: { outDir: target }, preview: { host: '127.0.0.1', port: 5468 } })
const b = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] })
try {
  const report = { version: b.version(), errors: [], data: {} }
  function log(k, data) {
    console.log(k, data.sample)
    report.data[k] = data
    fs.writeFileSync(dir + 'art.json', JSON.stringify(report, null, 2))
    assert.deepEqual(data.errors, [])
    assert.deepEqual(report.errors, [])
  }
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } })
  p.on('pageerror', (e) => report.errors.push(e.message))
  const get = (fn, arg) => p.evaluate(fn, arg),
    until = (fn, timeout) => p.waitForFunction(fn, null, { timeout }),
    shot = async (name) => {
      await p.waitForTimeout(250)
      await p.screenshot({ path: dir + name + '.jpg', quality: 94 })
    }
  await p.addInitScript(() =>
    localStorage.setItem('xiang.visual.packs.v1', JSON.stringify(['xiang.people', 'xiang.ultra'])),
  )
  // Bootstrap IndexedDB on the local origin without warming the map or altering the user's photo library.
  await p.goto(new URL('content/missions.json', server.resolvedUrls.local[0]).href)
  const poses = {
    ifs: [-127, 2.1, 67, 50, 20, 55, 11, 0.08],
    west: [-123, 1.7, -44, 90, 18, 63, 17.5, 0.74],
    hx: [-109.2, 23, 54, 188, -23, 47, 20, 0.65],
    hxStreet: [-112, 1.65, 98, 187, 3, 57, 20, 0.65],
    hxPlaza: [-124, 5.5, 210, 181, -4, 58, 20, 0.65],
    tree: [-129, 1.7, -122, 216, 18, 58, 11, 0.12],
    tower: [-330, 196, 516, 42, -7, 54, 17.6, 0.74],
    eye: [-109, 1.65, 66, 180, 9, 60, 11.4, 0.15],
    south: [-37, 2.2, 61, 310, 20, 63, 12, 0.12],
    people: [-137, 1.6, -116, 187, 0, 42, 15.6, 0.43],
    avenue: [-121, 16, -8, 180, -11, 46, 18.1, 0.64],
  }
  const url = server.resolvedUrls.local[0]
  await get(
    (poses) =>
      new Promise((resolve, reject) => {
        let req = indexedDB.open('xiang.photo', 1)
        req.onupgradeneeded = () => req.result.createObjectStore('local', { keyPath: 'id' })
        req.onsuccess = () => {
          let db = req.result,
            t = db.transaction('local', 'readwrite')
          for (const [id, [x, y, z, yaw, pitch, fov]] of Object.entries(poses))
            t.objectStore('local').put({
              id,
              file: new Blob(['<svg xmlns="http://www.w3.org/2000/svg"/>'], { type: 'image/svg+xml' }),
              camera: { x, y, z, yaw, pitch, fov },
            })
          t.oncomplete = () => {
            db.close()
            resolve(true)
          }
          t.onerror = reject
        }
      }),
    poses,
  )
  for (const [id, pose] of Object.entries(poses)) {
    if (!views.includes(id)) continue
    await p.goto(url + '?compare=' + id)
    await until(() => window.ready && stats.count >= 2, 48000)
    await get(([hour, wet]) => {
      Object.assign(xiang.opt, { hour, wet, rain: 0 })
      xiang.settings.capture = false
      xiang.menu.resume()
      document.querySelector('img[alt="本机参考"]').parentElement.remove()
      document.querySelector('#ui').style.display = 'none'
      document.querySelector('#padHint').style.display = 'none'
    }, pose.slice(-2))
    await until(() => stats.count > 65, 25000)
    if (!report.config) report.config = await get(() => [stats.backend, xiang.textureReport(), xiang.opt])
    const sample = await get(
      () =>
        new Promise((resolve) => {
          const list = [],
            t0 = performance.now()
          let t = t0
          const next = () => {
            let now = performance.now()
            list.push([
              now - t,
              stats.cpuMs,
              stats.gpuMs,
              stats.draw,
              stats.tri,
              xiang.traffic.count.detailedWalkers,
            ])
            t = now
            if (list.length === 90) {
              removeEventListener('xiang-frame', next)
              resolve({
                fps: +(90000 / (now - t0)).toFixed(1),
                median: list[0].map((_, i) => list.map((l) => l[i]).sort((a, b) => a - b)[45]),
                p95: list.map((l) => l[0]).sort((a, b) => a - b)[85],
              })
            }
          }
          addEventListener('xiang-frame', next)
        }),
    )
    await shot(id)
    log(id, {
      sample,
      ...(await get((pose) => {
        const { traffic } = xiang
        return {
          pose,
          people: traffic.count.people,
          within25: traffic.walkers.filter((w) => w.live && Math.hypot(w.p[0] - pose[0], w.p[1] - pose[2]) < 25)
            .length,
          enhanced: traffic.count.detailedWalkers,
          errors: window.xiangErrors,
        }
      }, pose)),
    })
  }
} finally {
  await b.close()
  await server.close()
}
