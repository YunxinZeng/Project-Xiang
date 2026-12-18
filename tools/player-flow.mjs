// Input-only acceptance. Never teleport or write game state. Pad is a browser API fixture.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import { preview } from 'vite'
import assert from 'node:assert/strict'
const label = process.argv[2] || 'controls',
  dir = 'artifacts/flow-' + label
fs.mkdirSync(dir, { recursive: true })
const server = await preview({ preview: { host: '127.0.0.1', port: 5371 } })
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu'] })
try {
  for (const d of process.argv.slice(3).length ? process.argv.slice(3) : ['touch', 'keyboard', 'pad']) {
    const touch = d === 'touch',
      pad = d === 'pad'
    const p = await browser.newPage({
      hasTouch: touch,
      viewport: touch ? { width: 1112, height: 512 } : { width: 1366, height: 768 },
    })
    const result = [],
      errors = []
    p.setDefaultTimeout(6200)
    p.on('pageerror', (e) => errors.push(String(e)))
    const cdp = await p.context().newCDPSession(p)
    const wait = (ms) => p.waitForTimeout(ms)
    const ev = (fn, arg) => p.evaluate(fn, arg)
    const check = async (fn, msg) => {
      await p.waitForFunction(fn, undefined, { timeout: 6100 })
      result.push(msg)
      console.log(d, msg)
    }
    const shot = async (name) => p.screenshot({ path: dir + '/' + d + '-' + name + '.jpg' })
    const point = async (sel) => {
      const b = await p.locator(sel).first().boundingBox()
      assert.ok(b?.width, 'hidden ' + sel)
      return [b.x + b.width * 0.5, b.y + b.height * 0.5]
    }
    const finger = async (type, ...points) =>
      cdp.send('Input.dispatchTouchEvent', {
        type: 'touch' + type,
        touchPoints: points.map(([x, y], id) => ({ x, y, id })),
      })
    const set = async (button, v = 1) => {
      await ev(
        ([b, v]) => {
          window.controller.buttons[b].value = v
        },
        [button, v],
      )
      await ev(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => ok(true)))))
      await wait(38)
    }
    const btn = async (i) => {
      await set(i)
      await set(i, 0)
    }
    const axes = async (a) => {
      await ev((a) => {
        window.controller.axes = a
      }, a)
      await wait(120)
    }
    async function choose(sel) {
      if (pad) {
        for (let i = 0; i < 50; i++) {
          if (await ev((s) => document.activeElement.matches(s), sel)) {
            await btn(0)
            await wait(140)
            return
          }
          await btn(13)
        }
        throw Error('focus unreachable ' + sel)
      }
      if (touch) await p.locator(sel).first().tap()
      else await p.locator(sel).first().click()
      await wait(155)
    }
    const key = async (k, i, sel) => {
      if (pad) await btn(i)
      else if (touch) await choose(sel)
      else await p.keyboard.press(k)
      await wait(205)
    }
    const board = () => key('f', 3, '#board')
    const pause = () => key('Escape', 9, '[data-k=Pause]')
    async function hold(on, k, i, sel) {
      if (pad) await set(i, Number(on))
      else if (touch) {
        if (on) await finger('Start', await point(sel))
        else await finger('End')
      } else await p.keyboard[on ? 'down' : 'up'](k)
    }
    try {
      if (pad)
        await p.addInitScript(() => {
          window.navlog = []
          for (const type of ['click', 'focusin', 'blur', 'pointerdown'])
            window.addEventListener(
              type,
              (e) => window.navlog.push([type, e.target.id, e.target.dataset?.shell]),
              true,
            )
          window.controller = {
            connected: true,
            id: 'XInput STANDARD GAMEPAD',
            mapping: 'standard',
            index: 0,
            axes: [0, 0, 0, 0],
            buttons: Array.from({ length: 17 }, (_, i) => ({ value: Number(i === 0) })),
          }
          Object.defineProperty(navigator, 'getGamepads', { value: () => [window.controller] })
        })
      await p.goto(server.resolvedUrls.local[0] + (label.includes('gl2') ? '?backend=webgl2' : ''))
      await p.waitForFunction(() => window.ready, undefined, { timeout: 45000 })
      await wait(640)
      if (pad) {
        await check(
          () => xiang.menu.page === 'home' && document.body.dataset.device === 'pad',
          'discovery consumed',
        )
        await set(0, 0)
        await wait(160)
      }
      if (d === 'keyboard') await p.keyboard.press('Enter')
      else await choose('#play')
      await check(() => xiang.menu.active, 'enter')
      await wait(650)
      await shot('drive')
      await board()
      await check(() => xiang.state.walk && !document.querySelector('.dash').offsetWidth, 'walk HUD')
      const v0 = await ev(() => xiang.status().view)
      if (touch) {
        assert.ok(!/\bF\b/.test(await p.innerText('#quest')))
        const hot = await p.locator('#stickArea').boundingBox()
        for (const fx of [0.13, 0.52, 0.86]) {
          const x = hot.x + hot.width * fx,
            y = hot.y + hot.height * 0.6
          await finger('Start', [x, y])
          await wait(48)
          const b = await p.locator('#joystick').boundingBox()
          assert.ok(Math.hypot(x - b.x - b.width / 2, y - b.y - b.height / 2) < 2)
          await finger('Move', [x, y - 235])
          await wait(115)
          assert.ok(await ev(() => xiang.state.speed > 1))
          await finger('End')
        }
        result.push('3 origins + beyond zone')
        const a = [124, 402],
          b = [635, 263],
          c = await point('#brake')
        await finger('Start', a)
        await finger('Start', a, b)
        await finger('Start', a, b, c)
        await finger('Move', [124, 335], [704, 253], c)
        await wait(140)
        await check(
          () => xiang.state.airborne && xiang.state.speed > 1 && xiang.controls.looking,
          'simultaneous move/look/jump',
        )
        await shot('walk')
        await finger('Cancel')
        await check(
          () =>
            !xiang.controls.looking &&
            !xiang.controls.held('Space') &&
            !xiang.state.airborne &&
            Math.abs(xiang.state.speed) < 0.1,
          'cancel neutral',
        )
      } else if (pad) {
        await axes([0, -0.82, 0.72, 0])
        await axes([0, 0, 0, 0])
        await shot('walk')
      } else {
        await p.mouse.move(500, 312)
        await p.mouse.move(558, 337, { steps: 4 })
        await p.keyboard.down('w')
        await wait(200)
        await p.keyboard.up('w')
        await shot('walk')
      }
      await wait(255)
      assert.ok(Math.abs((await ev(() => xiang.status().view)) - v0) > 0.02, 'no look')
      await key('c', 1, '[data-k=crouch]')
      await check(() => xiang.state.crouch, 'crouch')
      await board()
      await check(() => !xiang.state.walk && document.querySelector('.dash').offsetWidth, 'board')
      const throttle = (on) => hold(on, 'w', 7, '[data-hold=KeyW]')
      const brake = (on) => hold(on, 'Space', 0, '#brake')
      await throttle(true)
      await wait(470)
      await check(() => xiang.state.speed > 0.4, 'drive')
      await throttle(false)
      await brake(true)
      await check(() => Math.abs(xiang.state.speed) < 0.15, 'brake')
      await brake(false)
      await key('t', 5, '[data-k=phone]')
      await check(() => xiang.menu.page === 'phone', 'phone')
      await shot('phone')
      await choose('.apps [data-app=map]')
      await choose('[data-app="do:M"]')
      await check(() => xiang.menu.page === 'M', 'map')
      await shot('map')
      await choose('[data-k=go0]')
      await check(
        () => xiang.menu.active && xiang.status().destination === 0 && xiang.status().remaining > 0,
        'navigate',
      )
      await pause()
      await check(() => xiang.menu.page === 'home', 'pause')
      await choose('[data-shell=controls]')
      await wait(200)
      await shot('settings')
      await choose('[data-pref=hints]')
      await choose('#applyPrefs')
      await check(
        () => JSON.parse(localStorage.getItem('xiang.settings.2')).controls.hints === false,
        'save controls',
      )
      await choose('[data-shell=saves]')
      await check(() => xiang.menu.page === 'custom', 'saves')
      await key('Escape', 1, '[data-shell=home]')
      await choose('#play')
      await key('j', 12, '[data-k=missions]')
      await choose('[data-job=start4]')
      await check(() => xiang.game.job.current()?.id === 'parking', 'start parking')
      await throttle(true)
      await check(() => xiang.state.z > -116, 'approach')
      await throttle(false)
      await p.waitForFunction(
        () => xiang.state.z + 99 + xiang.state.speed ** 2 / 28 + xiang.state.speed * 0.05 >= 0,
      )
      await brake(true)
      await check(() => Math.abs(xiang.state.speed) < 0.16, 'stop')
      await brake(false)
      await check(() => xiang.game.job.p.best.parking > 0 && xiang.game.job.p.coins > 0, 'parking paid')
      await shot('paid')
      await choose('[data-job=continue]')
      await pause()
      await choose('[data-shell=exitGame]')
      await check(() => xiang.menu.page === 'end' && !!localStorage.getItem('xiang.slots.2'), 'save and exit')
      assert.deepEqual(errors, [])
      assert.deepEqual(await ev(() => window.xiangErrors), [])
    } catch (e) {
      process.exitCode = 1
      errors.push(e.message.slice(0, 290))
      const state = await ev(() => [
        xiang.menu.page,
        document.activeElement.outerHTML.slice(0, 148),
        document.body.dataset.device,
        window.navlog?.slice(-8),
        xiang.mode(),
        xiang.state.z,
        xiang.state.speed,
        document.querySelector('#quest').textContent,
        window.xiangErrors,
      ]).catch(() => null)
      console.log(d, 'FAIL', errors, state)
      await shot('failure').catch(() => {})
    } finally {
      fs.writeFileSync(dir + '/' + d + '.json', JSON.stringify({ d, result, errors }))
      await p.close()
    }
  }
} finally {
  await browser.close()
  server.httpServer.close()
}
