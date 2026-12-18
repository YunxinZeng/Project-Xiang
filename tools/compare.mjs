import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import fs from 'node:fs'
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
const results = []
try {
  for (const [version, outDir] of [
    ['0.2.0', 'artifacts/web020/dist'],
    ['0.3.0', 'dist'],
  ]) {
    assert.ok(fs.existsSync(outDir + '/index.html'), 'Unpack v0.2 Windows-Web into artifacts/web020 first')
    const server = await preview({ build: { outDir }, preview: { host: '127.0.0.1', port: 5286 } })
    const p = await browser.newPage({ viewport: { width: 3440, height: 1440 }, deviceScaleFactor: 1 })
    try {
      await p.goto(server.resolvedUrls.local[0])
      await p.click('#play')
      assert.equal(await p.evaluate(() => !!xiang.textureReport), version === '0.3.0')
      await p.waitForTimeout(3500)
      const data = await p.evaluate(
        () =>
          new Promise((resolve) => {
            const f = [],
              c = [],
              g = [],
              begin = performance.now()
            const quantile = (a, q) => (a.length ? a.sort((a, b) => a - b)[Math.floor(a.length * q)] : null)
            function collect({ detail: s }) {
              f.push(s.delta)
              c.push(s.cpuMs)
              if (s.gpuMs) g.push(s.gpuMs)
              if (performance.now() - begin < 10000) return
              removeEventListener('xiang-frame', collect)
              const sum = (a) => a.reduce((v, b) => v + b, 0)
              const bottom = f
                .slice()
                .sort((a, b) => b - a)
                .slice(0, Math.ceil(f.length / 100))
              resolve({
                frames: f.length,
                fps: (1000 * f.length) / sum(f),
                low: (1000 * bottom.length) / sum(bottom),
                cpuMedian: quantile(c, 0.5),
                gpuMedian: quantile(g, 0.5),
                p95: quantile(f, 0.95),
                buffer: [world.width, world.height],
                quality: xiang.opt.quality,
                draw: s.draw,
                tri: s.tri,
                bytes: s.bytes,
                backend: s.backend,
                z: xiang.state.z,
                speed: xiang.state.speed,
                errors: window.xiangErrors,
              })
            }
            addEventListener('xiang-frame', collect)
          }),
      )
      assert.equal(data.quality, 2)
      assert.deepEqual(data.buffer, [3440, 1440])
      assert.deepEqual(data.errors, [])
      assert.ok(Math.abs(data.z + 129) < 0.5)
      results.push({ version, ...data })
      console.log(version, data.fps, data.cpuMedian, data.gpuMedian)
    } finally {
      await p.close()
      await server.close()
    }
  }
  fs.writeFileSync('artifacts/compare.json', JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
