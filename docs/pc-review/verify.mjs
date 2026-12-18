import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ channel: 'chrome', args: ['--mute-audio'] })
const p = await browser.newPage({ viewport: { width: 1600, height: 900 } })
const errors = []
p.on('pageerror', (e) => errors.push(e.message))
p.on('requestfailed', (r) => {
  if (!r.url().endsWith('.mp4')) errors.push('request failed ' + r.url())
})
const click = (id) => p.locator('[data-do="' + id + '"]').click()
const wait = (t) => p.waitForTimeout(t)
const read = (s) => p.evaluate(s)
const key = (k) => p.keyboard.press(k)
const check = async (exp) => {
  if (!(await read('Boolean(' + exp + ')'))) {
    console.log(
      await read(
        '({save:saved.bind,edit:edit.bind,trial,page,tab,index,sub,mode,connected,old,loc:document.querySelector(".bind.on")?.innerText,phoneState,dialog:!!dialog})',
      ),
      errors,
    )
    assert.fail(exp)
  }
}
const hold = async (i, v = 1) => {
  await p.evaluate(
    ([i, v]) => {
      device.buttons[i].value = v
    },
    [i, v],
  )
  await p.evaluate(
    () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))),
      ),
  )
}
const press = async (i) => {
  await hold(i)
  await hold(i, 0)
}
p.setDefaultTimeout(4000)
try {
  await p.addInitScript(() => {
    window.device = {
      id: 'Test Pad',
      mapping: 'standard',
      connected: true,
      index: 0,
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
      axes: [0, 0, 0, 0],
    }
    Object.defineProperty(navigator, 'getGamepads', { value: () => (device.connected ? [device] : []) })
  })
  await p.goto(new URL('评审.html', import.meta.url).href)
  await p.waitForFunction(() => connected)
  await check(
    "layout()&&activePad()===4&&$('.bind.on').innerText.includes('手机')&&!document.body.innerText.includes('飞行')",
  )
  await press(7)
  await check("mode===1&&actionName(2).includes('扫码')&&actionName(15).includes('呼车')")
  await press(7)
  await check("mode===2&&actionName(1).includes('还车')")
  await press(6)
  await press(6)
  await press(4)
  await check('tab===0')
  await press(5)
  await check('layout()')
  await press(2)
  await press(15)
  await check("sub==='adjust'&&edit.dead===15")
  await press(1)
  await press(1)
  await check('dialog.choices.length===3')
  await press(15)
  await press(0)
  await check("page==='home'&&!dirty()&&edit.dead===14")
  await click('pad')
  await click('bind4')
  await click('bind5')
  await check('!!dialog')
  await press(1)
  await check('pending===-1&&!dialog&&!dirty()')
  await click('bind4')
  await click('bind5')
  await click('choice1')
  await check('dirty()&&edit.bind[5]===4&&saved.bind[4]===4')
  await press(11)
  await check("trial&&phoneBinding()===5&&phoneState==='pin'")
  await press(5)
  await check('!phoneState')
  await press(1)
  await check('layout()&&dirty()')

  await press(9)
  await check('!dirty()&&saved.bind[5]===4')
  await press(8)
  await press(15)
  await press(0)
  await press(9)
  await check('saved.bind[4]===4&&!dirty()')
  console.log('PASS navigation, mode labels, dirty return, swap, preview, apply, reset')
  await press(3)
  await check("sub==='test'")
  await hold(7, 0.54)
  await check("$('#values').innerText.includes('50%')")
  await hold(7, 0)
  await press(1)
  await check("$('#outcome').innerText.includes('取消')")
  await hold(1)
  await wait(460)
  await check("$('#outcome').innerText.includes('停稳下车')")
  await hold(1, 0)
  await read('device.buttons[10].value=device.buttons[11].value=1')
  await wait(190)
  await check("$('#outcome').innerText.includes('拍照模式')")
  await hold(10, 0)
  await hold(11, 0)
  await check("$('#outcome').innerText.includes('拍照模式')")
  await hold(9)
  await wait(1020)
  await hold(9, 0)
  await check("sub==='layout'")
  await key('y')
  await p.locator('[data-do=bind4]').hover()
  await p.mouse.down()
  await wait(380)
  await check("$('#outcome').innerText.includes('街区速览')")
  await p.mouse.up()
  await wait(100)
  await check("$('#outcome').innerText.includes('收起')")
  await key('Escape')
  console.log('PASS input tester, analog dead zone, short B, long B, photo chord, mouse hold')
  await key('t')
  await check("phoneState==='pin'&&page==='hud'")
  await press(15)
  await press(0)
  await check('appIndex===1&&inApp')
  await click('phoneBack')
  await click('phoneBack')
  await check('!phoneState&&trial')
  await press(4)
  await check("phoneState==='pin'")
  await press(4)
  await hold(4)
  await wait(330)
  await check("phoneState==='peek'")
  await press(5)
  await check('infoTab===1')
  await press(2)
  await check('quickDetail')
  await press(11)
  await check('tagged')
  await hold(4, 0)
  await check('!phoneState&&!tagged&&!quickDetail')
  await key('Tab')
  await check("phoneState==='pin'")
  await key('Escape')
  await p.keyboard.down('Tab')
  await wait(340)
  await key('z')
  await key('t')
  await key('f')
  await check("phoneState==='peek'&&infoTab===1&&tagged&&quickDetail")
  await p.keyboard.up('Tab')
  await check('!phoneState')
  await hold(4)
  await wait(300)
  await read('device.connected=false')
  await wait(140)
  await check('!connected&&!pressSource&&!phoneState')
  await read('device.connected=true')
  await wait(410)
  await hold(4, 0)
  await check('connected&&!phoneState')
  await key('Escape')
  await check('layout()&&!trial')
  console.log('PASS phone tap, hold, app navigation, scan chords, keyboard, disconnect & replug')
  await press(10)
  await check("sub==='haptic'&&index===1&&!supported()")
  await press(2)
  await check("playingPattern&&!motor&&$('#hapticStatus').innerText.includes('仅预览')")
  await press(2)
  await check('!playingPattern')
  await read(
    "window.vLog=[];device.vibrationActuator={effects:['dual-rumble'],playEffect:(kind,params)=>{vLog.push([kind,params]);return Promise.resolve('complete')}, reset:()=>{vLog.push('stop');return Promise.resolve()}}",
  )
  await press(2)
  await wait(1760)
  await check("vLog.length===11&&vLog[10]==='stop'&&vLog[6][1].strongMagnitude===0.6&&vLog[0][1].duration===75")
  await check(
    "vLog.slice(0,10).every(([kind,p])=>kind==='dual-rumble'&&[p.strongMagnitude,p.weakMagnitude].every(n=>n>=0&&n<=1))",
  )
  await press(2)
  await key('Escape')
  await check("!playingPattern&&sub==='layout'&&vLog.at(-1)==='stop'")
  await key('v')
  await key('x')
  await read('window.dispatchEvent(new Event("blur"))')
  await wait(150)
  await check("!playingPattern&&vLog.at(-1)==='stop'")
  await read('window.dispatchEvent(new Event("focus"))')
  await key('x')
  await read('device.connected=false')
  await wait(220)
  await check("!playingPattern&&!connected&&vLog.at(-1)==='stop'")
  await read('device.connected=true')
  await wait(150)
  await key('x')
  await key('s')
  await check("!playingPattern&&vLog.at(-1)==='stop'")
  await key('ArrowUp')
  await key('ArrowRight')
  await key('x')
  await check('!edit.rumble&&!playingPattern')
  await key('ArrowRight')
  await key('Escape')
  await key('t')
  await check("vLog.at(-1)[1].duration===65&&phoneState==='pin'")
  await key('Escape')
  await key('Escape')
  await key('v')
  await read("device.vibrationActuator.playEffect=()=>Promise.reject(new Error('not supported'))")
  await key('x')
  await wait(150)
  await check("!playingPattern&&$('#hapticStatus').innerText.includes('未能执行')")
  await key('Escape')
  console.log(
    'PASS vibration fallback, pulse sequence, scaling, stop on back, blur, disconnect, apply, disable, phone & unsupported',
  )
  await click('tab5')
  await click('row4')
  await check('edit.reflex&&edit.fg')
  await key('ArrowUp')
  await key('ArrowRight')
  await check('!edit.reflex&&!edit.fg')
  await click('row1')
  await click('row2')
  await check('edit.rays&&edit.rr')
  await key('ArrowUp')
  await key('ArrowUp')
  await key('ArrowLeft')
  await check('!edit.rays&&!edit.rr')
  await key('s')
  for (const width of [1600, 1280, 1024, 2560]) {
    await p.setViewportSize({ width, height: width === 2560 ? 1080 : width === 1024 ? 768 : (width * 9) / 16 })
    for (let t = 0; t < 7; t++) {
      await click('tab' + t)
      await check(
        "qs('button,.detail,.strip').every(b=>b.scrollWidth<=b.clientWidth+4&&b.scrollHeight<=b.clientHeight+4)",
      )
      await check(
        'stage.getBoundingClientRect().right<=innerWidth+1&&stage.getBoundingClientRect().bottom<=innerHeight+1',
      )
    }
  }
  await key('Escape')
  await click('jobs')
  await key('Enter')
  await check("page==='hud'")
  await key('Escape')
  await click('film')
  await p.waitForFunction(() => document.querySelector('video')?.currentTime > 0.35)
  await key('Escape')
  await check("page==='home'")
  await click('film')
  await p.waitForFunction(() => document.querySelector('video')?.currentTime > 1)
  await p.waitForFunction(() => page === 'home', null, { timeout: 11000 })
  await check('!localStorage.length')
  assert.deepEqual(errors, [])
  console.log(
    'PASS settings dependencies, 4 viewports, jobs, video play / skip / finish, no local storage writes, no page errors',
  )
} finally {
  await browser.close()
}
