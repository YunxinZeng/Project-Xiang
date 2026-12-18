// Production desktop bundle with an isolated profile. Analog inputs drive Rapier, never teleport.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { preview } from 'vite'
import { chromium } from 'playwright-core'
const dir = 'artifacts/pc-release/'
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5492 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--mute-audio'] })
const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
p.setDefaultTimeout(8000)
const report = { chrome: browser.version(), errors: [] },
  get = (fn, arg) => p.evaluate(fn, arg),
  wait = (t) => p.waitForTimeout(t),
  until = (fn, timeout = 7000) => p.waitForFunction(fn, null, { timeout }),
  click = (s) => p.locator(s).first().click()
const shot = async (name) => {
  await wait(180)
  await p.screenshot({ path: dir + name + '.jpg', quality: 94 })
}
const set = async (i, n) => {
  await get(
    ([i, n]) => {
      pad.buttons[i].pressed = n > 0.5
      pad.buttons[i].value = n
    },
    [i, n],
  )
  await wait(95)
}
const tap = async (i, ms = 0) => {
  await set(i, 1)
  if (ms) await wait(ms)
  await set(i, 0)
}
p.on('pageerror', (e) => report.errors.push(e.message))
try {
  await p.addInitScript(() => {
    window.pulses = []
    window.pad = {
      index: 0,
      id: 'Xbox 360 Controller',
      connected: true,
      mapping: 'standard',
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })),
      vibrationActuator: {
        async playEffect(name, data) {
          pulses.push([name, data])
        },
        async reset() {
          pulses.push(['reset'])
        },
      },
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] })
  })
  await p.goto(server.resolvedUrls.local[0])
  await until(() => window.ready && stats.count > 2, 60000)
  report.renderer = await get(() => [stats.backend, xiang.textureReport()])
  if (!process.argv.includes('--race')) {
    await until(() => document.querySelector('#arrival video')?.currentTime > 0.2)
    await shot('intro')
    await p.keyboard.press('Escape')
    await until(() => !document.querySelector('#arrival'))
    await shot('menu')
    await click('[data-shell=gamepad]')
    await shot('pad')
    // Swap the two shoulders, verify an unapplied draft, save, and restore the layout.
    await click('[data-do=bind4]')
    await click('[data-do=bind5]')
    await click('[data-do=answer1]')
    assert.notEqual(await get(() => xiang.settings.classicBinds.phone), 5)
    await p.keyboard.press('s')
    await until(() => JSON.parse(localStorage.getItem('xiang.settings.2')).controls.classicBinds.phone === 5)
    await p.keyboard.press('r')
    await click('[data-do=answer1]')
    await p.keyboard.press('s')
    await until(() => JSON.parse(localStorage.getItem('xiang.settings.2')).controls.classicBinds.phone === 4)
    report.swap = true
    await click('[data-do=tabcamera]')
    await shot('camera')
    await click('[data-do=tabgamepad]')
    await click('[data-do=mode1]')
    await shot('walk')
    await click('[data-do=mode2]')
    await shot('bike')
    await click('[data-do=haptic]')
    await click('[data-do=pulse]')
    await shot('rumble')
    await wait(750)
    await click('[data-do=back]')
    await click('[data-do=back]')
    report.pulses = await get(() => pulses.slice())
    assert(report.pulses.some(([k, d]) => k === 'dual-rumble' && d.strongMagnitude > 0 && d.weakMagnitude > 0))
    assert.equal(report.pulses.at(-1)[0], 'reset')
    await click('#play')
    await wait(300)
    await shot('drive')
    await tap(4)
    await until(() => xiang.menu.page === 'phone')
    await shot('phone')
    await tap(1)
    await until(() => xiang.menu.active)
    await set(4, 1)
    await wait(280)
    await until(() => !document.querySelector('#districtScan').hidden)
    await tap(2)
    await shot('scan')
    await tap(5)
    await set(4, 0)
    await until(() => xiang.menu.active && document.querySelector('#districtScan').hidden)
    await tap(3, 375)
    await until(() => document.querySelector('.toolRing'))
    await get(() => {
      pad.axes[0] = 0.85
      pad.axes[1] = -0.5
    })
    await until(() => document.activeElement.dataset.quick === 'bag')
    await shot('wheel')
    await get(() => {
      pad.axes[0] = pad.axes[1] = 0
    })
    await tap(1)
    await until(() => xiang.menu.active)
    await tap(1, 480)
    await until(() => xiang.state.walk)
    await wait(900)
    await tap(2)
    await until(() => !xiang.state.walk)
    await wait(800)
    await p.keyboard.press('Tab')
    await until(() => xiang.menu.page === 'phone')
    await p.keyboard.press('Escape')
    await until(() => xiang.menu.active)
    await p.keyboard.down('Tab')
    await wait(400)
    assert(await get(() => !document.querySelector('#districtScan').hidden))
    await p.keyboard.up('Tab')
    await until(() => document.querySelector('#districtScan').hidden)
    report.controls = true
  } else {
    await get(() => xiang.menu.skipIntro())
    await click('#play')
  }
  if (!process.argv.includes('--ui')) {
    // Empty road for reproducibility. Start at the actual spawn point through the jobs menu.
    if (!process.argv.includes('--traffic')) await get(() => Object.assign(xiang.opt, { traffic: 0, crowd: 0 }))
    report.city = await get(() => [xiang.opt.traffic, xiang.opt.crowd])
    await p.keyboard.press('j')
    await click('[data-job=start5]')
    await until(() => xiang.game.job.current()?.id === 'dusk')
    await wait(1100)
    report.waitTime = await get(() => xiang.game.job.p.active.time)
    await shot('gate')
    const trace = await get(
      () =>
        new Promise((resolve, reject) => {
          const line = [
            [-125.9, -129],
            [-124.89, -119.52],
            [-126.73, -35.98],
            [-127.77, 27.11],
            [-128.51, 62.56],
            [-152.64, 60.3],
            [-163.99, 59.13],
            [-205.58, 54.88],
            [-283, 47.62],
            [-390, 37],
            [-595, 19],
          ]
          const log = [],
            start = performance.now()
          let i = 1,
            last = -1
          const frame = () => {
            const { x, z, speed: v, yaw, hits } = xiang.state,
              a = xiang.game.job.p.active
            const d = ([u, w]) => Math.hypot(x - u, z - w)
            if (!a || performance.now() - start > 60000) {
              removeEventListener('xiang-frame', frame)
              pad.axes[0] = pad.buttons[6].value = pad.buttons[7].value = 0
              if (a) reject(Error(JSON.stringify([log.at(-1), a, x, z])))
              else resolve(log)
              return
            }
            if (last !== a.i) {
              last = a.i
              log.push([a.i, a.time, x, z, v, hits])
            }
            if (i < line.length - 1 && d(line[i]) < Math.max(3, v * 0.26)) i++
            const [u, w] = line[i - 1],
              [p, q] = line[i],
              dx = p - u,
              dz = q - w
            const t = Math.max(0, Math.min(1, ((x - u) * dx + (z - w) * dz) / (dx * dx + dz * dz)))
            let b = u + t * dx,
              c = w + t * dz,
              r = 6 + Math.abs(v) * 0.63
            for (let j = i; j < line.length; j++) {
              const [e, f] = line[j],
                l = Math.hypot(e - b, f - c)
              if (l >= r) {
                b += ((e - b) * r) / l
                c += ((f - c) * r) / l
                break
              }
              b = e
              c = f
              r -= l
            }
            const angle = Math.atan2(b - x, z - c) - yaw,
              err = Math.atan2(Math.sin(angle), Math.cos(angle))
            const target = Math.min(
              25 / (1 + Math.abs(err) * 2.4),
              i <= 4 ? Math.sqrt(36 + 15 * Math.max(0, d(line[4]) - 16)) : 25,
            )
            const axis = (n, dead) => Math.sign(n) * (dead + (1 - dead) * Math.min(1, Math.abs(n)))
            const gas = axis((target - v) * 0.8, xiang.settings.triggerDead)
            pad.axes[0] = axis(err * 2.55, xiang.settings.deadzone)
            pad.buttons[6].value = Math.max(0, -gas)
            pad.buttons[7].value = Math.max(0, gas)
          }
          addEventListener('xiang-frame', frame)
        }),
    )
    report.crossings = trace
    await shot(process.argv.includes('--traffic') ? 'dusk-traffic' : 'dusk')
    report.result = await get(() => [
      document.querySelector('#title').textContent,
      document.querySelector('#menuBody').innerText,
      xiang.game.job.p.best.dusk,
      xiang.state.x,
      xiang.state.z,
      xiang.state.hits,
    ])
    assert.equal(trace.length, 6)
    assert(report.result[2] > 0)
    assert.equal(report.waitTime, 0)
  }
  assert.deepEqual(await get(() => window.xiangErrors), [])
  assert.deepEqual(report.errors, [])
  report.passed = true
} catch (e) {
  report.failure = [
    String(e),
    await get(() => [
      document.body.dataset.page,
      document.body.dataset.device,
      document.querySelector('#message').textContent,
      window.xiangErrors,
    ]).catch(() => null),
  ]
  await shot('pc-failed').catch(() => {})
  throw e
} finally {
  console.log(report)
  fs.writeFileSync(
    dir +
      (process.argv.includes('--traffic')
        ? 'traffic'
        : process.argv.includes('--race')
          ? 'route'
          : process.argv.includes('--ui')
            ? 'ui'
            : 'pc') +
      '.json',
    JSON.stringify(report, null, 2),
  )
  await browser.close()
  await server.close()
}
