const assert = require('node:assert/strict')
module.exports = async ({ js, signal, write, alive, state }) => {
  const delay = (ms) => new Promise((r) => setTimeout(r, ms))
  const inspect = () =>
    js(
      '[f.document.body.dataset.device,f.document.body.dataset.page,f.document.activeElement?.id,f.xiang?.state.speed,f.xiang?.state.walk,f.xiang?.controls.read(0),f.parent.xiangLink.pads.active,f.document.hasFocus()]',
    )
  async function wait(expr, ms = 4000) {
    const end = Date.now() + ms
    while (alive() && Date.now() < end) {
      if (await js(expr)) return
      await delay(50)
    }
    write('FAIL', expr, await inspect())
    throw Error(expr)
  }
  while (alive() && !(state().frame > 8)) await delay(80)
  await wait("f.xiang && f.document.body.dataset.page==='home'")
  await js('f.xiang.menu.skipIntro()')
  write('system', await inspect(), await js('f.parent.xiangLink.pads.slots.map(s=>s[0])'))
  const send = async (b = 0, lt = 0, rt = 0, lx = 0, ly = 0, rx = 0, ry = 0, p = 1, focus = 1) => {
    signal(['testpad', p, focus, b, lt, rt, lx, ly, rx, ry].join(' '))
    await delay(180)
  }
  const press = async (b) => {
    await send(b)
    await send()
  }
  const unplug = () => send(0, 0, 0, 0, 0, 0, 0, 0)
  await unplug()
  await send(4096)
  await wait("f.document.body.dataset.device==='pad'&&f.document.body.dataset.page==='home'")
  await send()
  await wait("f.document.activeElement?.id==='play'")
  // Two consecutive packets, without a single intervening rAF, must still confirm once.
  signal('testpad 1 1 4096 0 0 0 0 0 0')
  signal('testpad 1 1 0 0 0 0 0 0 0')
  await wait("f.document.body.dataset.page==='play'")
  write('PASS rapid press and release', await inspect())
  await send(0, 0, 210, -16000, 0, 18000, -16000)
  await wait('f.xiang.state.speed>0.25 && f.xiang.controls.read(0).turn < -0.1')
  write('motion', await inspect())
  await unplug()
  await wait(
    '!f.xiang.controls.read(0).throttle && !f.xiang.controls.read(0).turn && !f.xiang.controls.read(0).rx',
  )
  await send(32768, 0, 255)
  await wait("f.document.body.dataset.device==='pad'&&!f.xiang.state.walk&&!f.xiang.controls.read(0).throttle")
  await send()
  await send(0, 0, 255)
  await wait('f.xiang.controls.read(0).throttle>0.98')
  await send(0, 0, 255, 0, 0, 0, 0, 1, 0)
  await wait("f.document.body.dataset.page==='home'&&!f.xiang.controls.read(0).throttle")
  await send()
  await js("f.xiang.menu.open('padtest')")
  await delay(160)
  await send(4096, 120, 220, 24000, 18000, -20000, -9000)
  const test = await js(
    "['point0','point1'].map(id=>['cx','cy'].map(key=>Number(f.document.getElementById(id).getAttribute(key))))",
  )
  write('virtual tester coordinates', test, await js("f.document.getElementById('pressedKeys').textContent"))
  assert(test[0][0] > 0 && test[0][1] < 0 && test[1][0] < 0 && test[1][1] > 0)
  await send()
  await send(8192)
  await delay(1010)
  assert(await js('f.xiang.menu.lab.active'))
  await send()
  await send(16)
  await wait('!f.xiang.menu.lab.active')
  await send()
  await press(16)
  await wait("f.document.body.dataset.page==='play'")
  await press(256)
  await wait("f.document.body.dataset.page==='phone'")
  await press(8192)
  await wait("f.document.body.dataset.page==='play'")
  await press(32)
  await wait("f.document.body.dataset.page==='M'")
  await press(8192)
  await wait("f.document.body.dataset.page==='play'")
  // Come to a full stop with the handbrake. Hold B to exit, move on foot and board again.
  await send(4096)
  await wait('Math.abs(f.xiang.state.speed)<.2')
  await send()
  await send(8192)
  await delay(430)
  await send()
  await wait('f.xiang.state.walk')
  await delay(850)
  const pos = await js('[f.xiang.state.x,f.xiang.state.z]')
  await send(0, 0, 0, 7000, 16000, 9000, 0)
  await send()
  const walked = await js('[f.xiang.state.x,f.xiang.state.z]')
  write('walk', pos, walked)
  assert(Math.hypot(pos[0] - walked[0], pos[1] - walked[1]) > 0.02)
  await press(16384)
  await wait('!f.xiang.state.walk')
  await delay(720)
  await press(16)
  await wait("f.document.body.dataset.page==='home'")
  for (let i = 0; i < 20; i++) {
    if (await js("f.document.activeElement?.dataset.shell==='rtx'")) break
    await press(2)
  }
  await wait("f.document.activeElement?.dataset.shell==='rtx'")
  await press(4096)
  await wait("f.document.body.dataset.page==='rtx'")
  await press(8192)
  await wait("f.document.body.dataset.page==='home'")
  write('PASS controller boarding and graphics menu')
  assert.deepEqual(await js('f.xiangErrors'), [])
  write('PASS scripted XInput', await inspect(), await js('f.xiangErrors'))
}
