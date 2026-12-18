const assert = require('node:assert/strict')
module.exports = async ({ js, wc, signal, write, captured, state, alive, args }) => {
  const delay = (ms) => new Promise((r) => setTimeout(r, ms))
  const wait = async (fn, label, ms = 12500) => {
    const start = Date.now()
    while (alive() && Date.now() - start < ms) {
      if (await fn()) return
      await delay(55)
    }
    write(
      'failed',
      label,
      state(),
      await js('[f.document.body.dataset.page,f.xiangErrors,f.xiang?.state.walk,f.xiang?.state.speed]'),
    )
    throw new Error('timeout ' + label)
  }
  const shot = async (name) => {
    await delay(380)
    signal('snap ' + name)
    await wait(() => captured.has(name), name)
  }
  const click = async (s) => {
    const query = 'f.document.querySelector(' + JSON.stringify(s) + ')'
    await js(query + '.scrollIntoView({block:"center",behavior:"instant"})')
    await delay(120)
    const [x, y] = await js(
      '(()=>{const b=' +
        query +
        '.getBoundingClientRect();return [Math.round(b.left+b.width/2),Math.round(b.top+b.height/2)]})()',
    )
    for (const type of ['mouseMove', 'mouseDown', 'mouseUp']) {
      wc.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 })
      await delay(40)
    }
    write('click', s, x, y)
  }
  const key = (code, down) => signal('testkey ' + code + ' ' + Number(down))
  const press = async (code, ms = 120) => {
    key(code, true)
    await delay(ms)
    key(code, false)
  }
  const page = async (name) => wait(() => js("f.document.body.dataset.page==='" + name + "'"), name)
  const set = async (which, n) =>
    js(
      "(()=>{const e=f.document.querySelector('[data-tuning=" +
        which +
        "]');e.value=" +
        n +
        ";e.dispatchEvent(new f.Event('input'));return e.value})()",
    )
  const frames = async (n) => {
    const last = state().frame
    await wait(() => state().frame >= last + n, 'frames', 30000)
  }
  await wait(() => state().frame >= 12, 'renderer', 40000)
  await js(
    `(()=>{let last=performance.now();f.addEventListener('xiang-frame',e=>{const t=performance.now();if(t-last>84)console.log('gap',Math.round(t-last),f.xiang.menu.page,e.detail.cpuMs?.toFixed(0),JSON.stringify(e.detail.stages.map(Math.round)));last=t});return true})()`,
  )
  await js(
    '(()=>{Object.assign(f.parent.xiangLink.options,{reflex:false,fg:false,rays:0,rr:false});return true})()',
  )
  signal('testpad 0 1 0 0 0 0 0 0 0')
  await delay(200)
  await page('home')
  write(
    'scene',
    await js('[f.xiang.textureReport(),f.xiang.opt,f.localStorage.getItem("xiang.visual.packs.v1")]'),
  )
  if (args.has('--atelier')) {
    await click('[data-shell="creator"]')
    await wait(() => js('!!f.document.querySelector(\'[data-look="apply"]:enabled\')'), 'avatar load')
    await click('[data-look="pick1"]')
    await wait(() => js('!!f.document.querySelector(\'[data-look="apply"]:enabled\')'), 'alternate load')
    await frames(12)
    const frame = state().frame
    await delay(950)
    write(
      'studio',
      frame,
      state().frame,
      await js('[f.document.body.dataset.page,f.document.body.dataset.studio,f.xiangErrors]'),
    )
    await shot('studio')
    await click('[data-look="zoom"]')
    await delay(400)
    await shot('avatar')
    assert(state().frame > frame + 4, 'frozen studio')
    await click('[data-look="pick9"]')
    await wait(() => js("!!f.document.querySelector('[data-look=apply]:enabled')"), 'silver load')
    await frames(15)
    await shot('silver')
    await click('[data-look="turnL"]')
    await frames(10)
    await shot('silver-angle')
    await click('[data-look="zoom"]')
    await frames(10)
    await shot('uniform')
    await press(27)
    await page('home')
    await click('[data-shell="garage"]')
    await frames(20)
    await shot('garage')
    for (let n = 0; n < 3; n++) await click('[data-look="turnR"]')
    await frames(12)
    await shot('rear')
    await press(27)
    await page('home')
  }
  await click('[data-shell=rtx]')
  await page('rtx')
  await wait(() => state().available, 'available')
  if (!state().active) await click('#neural')
  await wait(() => state().active, 'NR enabled')
  await click('[data-tech="1"]')
  await wait(() => state().mode === 1, 'quality')
  await set('structure', 68)
  await set('tone', 37)
  await frames(12)
  await shot('settings')
  await click('#neural')
  await wait(() => !state().active && state().nr === 0, 'NR off')
  await click('[data-tech="0"]')
  await wait(() => state().mode === 0 && state().sr === 0, 'native')
  await click('[data-tech="2"]')
  await wait(() => state().mode === 2 && state().sr > 0, 'DLAA')
  await click('#neural')
  await wait(() => state().active && state().nr > 0, 'DLAA + NR')
  await shot('dlaa')
  await set('structure', 45)
  await set('tone', 40)
  await click('[data-tech="1"]')
  await wait(() => state().mode === 1 && state().sr > 0, 'quality again')
  if (args.has('--rays')) {
    await click('[data-ray="1"]')
    await wait(() => state().rays === 1 && state().traced > 0 && !state().rrActive, 'DXR')
    write('RT draw', state())
    await click('[data-ray="2"]')
    await wait(() => state().rays === 2 && state().rayMs > 0, 'indirect PT')
    await click('#rr')
    await wait(() => state().rrActive && state().rebuilt > 0, 'RR')
    await click('[data-tech="2"]')
    await wait(() => state().mode === 2 && !state().rays && !state().rrActive, 'DLAA fallback')
    await click('[data-ray="2"]')
    await wait(() => state().mode === 1 && state().rays === 2 && !state().rrActive, 'PT auto quality')
    await click('#rr')
    await wait(() => state().rrActive, 'RR restored')
  }
  if (args.has('--world')) {
    await click('#fg')
    await click('#reflex')
    assert.equal(await js('f.parent.xiangLink.options.fg'), false)
    await click('#fg')
    assert.equal(await js('f.parent.xiangLink.options.reflex'), true)
    await shot('effects')
  }
  await press(27)
  await page('home')
  await click('#play')
  await page('play')
  const z = await js('f.xiang.state.z')
  await frames(12)
  await shot('driving')
  if (args.has('--matrix')) {
    // Keep the simulation live but leave the camera, weather, parked car and quality unchanged.
    // Isolated test profile only. UI interaction and persistence are covered by the tests above.
    for (const [name, rays, rr, fg, neural] of [
      ['raster', 0, false, false, false],
      ['rt', 1, false, false, false],
      ['path', 2, false, false, false],
      ['rebuilt', 2, true, false, false],
      ['generated', 2, true, true, false],
      ['full', 2, true, true, true],
    ]) {
      const opt = { rays, rr, fg, neural, reflex: true }
      await js('(()=>{Object.assign(f.parent.xiangLink.options,' + JSON.stringify(opt) + ');return true})()')
      await wait(
        () =>
          state().rays === rays &&
          state().rrActive === rr &&
          state().active === neural &&
          state().interpolating === fg,
        name,
      )
      await frames(36)
      const pose = await js('[f.xiang.state.x,f.xiang.state.z,f.xiang.status().view]')
      await shot(name)
      await frames(8)
      write('sampleStart', { ...state(), name, pose })
      await delay(5100)
      write('sampleEnd', state())
    }
  }
  key(87, true)
  await wait(() => js('f.xiang.state.speed>3'), 'W drive')
  await press(65, 105)
  await delay(2200)
  key(87, false)
  const drive = await js('[f.xiang.state.x,f.xiang.state.z,f.xiang.state.speed]')
  write('drive', z, drive)
  assert(Math.abs(drive[1] - z) > 3)
  await shot('turn')
  if (args.has('--world')) {
    write('world draw', state())
    assert(
      state().generated > 0 &&
        state().markers > 0 &&
        state().sleeps > 0 &&
        state().reflex &&
        !state().fgError &&
        !state().errors,
    )
    if (args.has('--rays')) assert(state().rrActive && !state().rrFailed && state().rays === 2)
  }
  key(83, true)
  await wait(() => js('Math.abs(f.xiang.state.speed)<1.3'), 'stop')
  key(83, false)
  await delay(600)
  await press(70)
  await wait(() => js('f.xiang.state.walk'), 'F exit')
  await delay(1100)
  await press(87, 650)
  await shot('walk')
  if (args.has('--bench')) {
    write('benchStart', state())
    await press(87, 12000)
    await delay(2000)
    await press(65, 5000)
    await delay(11000)
    write('benchEnd', state())
    if (args.has('--compare')) {
      // Keep camera and player stationary. World simulation (including traffic) keeps ticking.
      for (const enabled of [true, false, true]) {
        await js('(()=>{f.parent.xiangLink.options.neural=' + enabled + ';return true})()')
        await wait(() => state().active === enabled, 'model state')
        await frames(40)
        write('sampleStart', state())
        await delay(10000)
        write('sampleEnd', state())
      }
    }
  }
  const before = await js('f.xiang.status().view')
  signal('testlook 72 -12')
  await wait(async () => Math.abs((await js('f.xiang.status().view')) - before) > 0.04, 'relative look')
  write('look delta', (await js('f.xiang.status().view')) - before)
  await press(27)
  await page('home')
  await click('#play')
  await page('play')
  await frames(5)
  signal('testblur')
  await page('home')
  await frames(14)
  if (args.has('--world')) assert(!state().reflex && !state().interpolating)
  const errors = await js('f.xiangErrors')
  assert.equal(errors.length, 0)
  write('PASS D3D12 swapchain, programmatic controls, no page errors', state())
}
