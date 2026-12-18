import { link, releaseForward, selectTablet } from './tablet-link.mjs'
// Real hardware acceptance. Allow only an explicitly targeted Lenovo tablet, never the first arbitrary ADB device.
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import assert from 'node:assert/strict'
import crypto from 'node:crypto'
import sharp from 'sharp'
const adb =
  process.env.XIANG_ADB ||
  process.env.ADBUTILS_ADB_PATH ||
  (process.env.ANDROID_HOME ? path.join(process.env.ANDROID_HOME, 'platform-tools', 'adb.exe') : 'adb')
const pkg = 'local.xiang.game'
const apk = 'android/app/build/outputs/apk/debug/app-debug.apk'
const call = (argv, encoding = 'utf8') =>
  execFileSync(adb, argv, {
    windowsHide: true,
    encoding,
    timeout: 60000,
    maxBuffer: 32000000,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
const serial = selectTablet(
  call(['devices', '-l']),
  (id) => call(['-s', id, 'shell', 'getprop', 'ro.serialno']),
  process.env.ANDROID_SERIAL,
)
const device = (...args) => call(['-s', serial, ...args]).trim()
const shell = (...args) => device('shell', ...args)
const prop = (k) => shell('getprop', k)
assert.equal(prop('ro.product.model'), 'TB324ZC')
assert.equal(prop('ro.product.manufacturer').toUpperCase(), 'LENOVO')
if (process.argv.includes('--check-link')) {
  console.log(
    'Authorized Lenovo TB324ZC via',
    /:\d+$|\._adb-tls-connect\./.test(serial) ? 'wireless' : 'USB',
    'Android',
    prop('ro.build.version.release'),
  )
  process.exit(0)
}
const sha = crypto.createHash('sha256').update(fs.readFileSync(apk)).digest('hex').toUpperCase()
const effects = process.argv.includes('--effects')
const player = process.argv.includes('--player')
const dir =
  'artifacts/' +
  (effects
    ? 'tablet-effects'
    : player
      ? 'tablet06' + JSON.parse(fs.readFileSync('package.json', 'utf8')).version.split('.')[2]
      : process.argv.includes('--final')
        ? 'tablet04'
        : 'tablet-p0')
fs.mkdirSync(dir, { recursive: true })
const report = {
  date: new Date().toISOString(),
  sha256: sha,
  model: prop('ro.product.model'),
  release: prop('ro.build.version.release'),
  sdk: prop('ro.build.version.sdk'),
  soc: prop('ro.soc.model'),
  abi: prop('ro.product.cpu.abi'),
  display: shell('wm', 'size'),
  density: shell('wm', 'density'),
  runs: [],
  shots: {},
  checks: {},
  errors: [],
}
function save() {
  fs.writeFileSync(dir + '/report.json', JSON.stringify(report, null, 2))
}
function thermal() {
  const result = shell('dumpsys', 'battery')
  const temp = result.match(/temperature:\s*(\d+)/)?.[1]
  return {
    batteryC: temp ? Number(temp) / 10 : null,
    level: parseInt(result.match(/level:\s*(\d+)/)?.[1]) || null,
  }
}
function memory() {
  const result = shell('dumpsys', 'meminfo', pkg)
  const vals = result.match(/TOTAL PSS:\s*(\d+)\s+TOTAL RSS:\s*(\d+)/)
  const fields = Object.fromEntries(
    ['Java Heap', 'Native Heap', 'Graphics', 'Code', 'Private Other', 'System'].map((k) => [
      k,
      Number(result.match(new RegExp(k + ':\\s+(\\d+)'))?.[1]) || null,
    ]),
  )
  return vals ? { pssKiB: +vals[1], rssKiB: +vals[2], fields } : null
}
const foreground = () =>
  shell('dumpsys', 'activity', 'activities')
    .split('\n')
    .some((s) => s.includes(pkg) && /topResumedActivity|mResumedActivity|ResumedActivity:/.test(s))
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
let ws,
  forward,
  pid,
  cmd,
  isolated = false,
  initScript
async function read(expression) {
  const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })
  if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text)
  return r.result.value
}
async function until(expr, timeout = 25000) {
  const start = Date.now()
  while (Date.now() - start < timeout) {
    if (await read(expr)) return
    await delay(250)
  }
  throw Error('Condition failed ' + expr)
}
async function shot(name) {
  if (!foreground()) throw Error('Tablet focus changed, capture skipped')
  const png = call(['-s', serial, 'exec-out', 'screencap', '-p'], null)
  if (!foreground()) throw Error('Focus changed during capture')
  const obj = sharp(png)
  const meta = await obj.metadata()
  const thumb = await obj.resize({ width: 1120 }).jpeg({ quality: 90 }).toBuffer()
  const info = await sharp(thumb).stats()
  report.shots[name] = { width: meta.width, height: meta.height, entropy: info.entropy }
  fs.writeFileSync(dir + '/' + name + '.png', png)
  fs.writeFileSync(dir + '/' + name + '.jpg', thumb)
  assert.ok(info.entropy > 1, 'blank ' + name)
}
const touch = (type, touchPoints) => cmd('Input.dispatchTouchEvent', { type, touchPoints })
const point = (selector) =>
  read(
    '(()=>{const b=document.querySelector(' +
      JSON.stringify(selector) +
      ').getBoundingClientRect();return {x:b.left+b.width/2,y:b.top+b.height/2,id:1}})()',
  )
async function tap(selector) {
  const p = await point(selector)
  await touch('touchStart', [p])
  await delay(85)
  await touch('touchEnd', [])
  await delay(350)
}
async function collect(label, ms) {
  const result = await read(`new Promise(resolve=>{
  const f=[],cpu=[],gpu=[],start=performance.now()
  const q=(a,p)=>a.length?a.sort((a,b)=>a-b)[Math.floor(a.length*p)]:null
  const cb=({detail:s})=>{
   f.push(s.delta);cpu.push(s.cpuMs);if(s.gpuMs!=null)gpu.push(s.gpuMs)
   if(performance.now()-start<${ms})return
   removeEventListener('xiang-frame',cb)
   const avg=f.reduce((n,t)=>n+t,0)/f.length
   resolve({duration:performance.now()-start,n:f.length,low:1000/(f.slice().sort((a,b)=>b-a).slice(0,Math.ceil(f.length/100)).reduce((a,b)=>a+b)/Math.ceil(f.length/100)),fps:1000/avg,ms:avg,p95:q(f,.95),p99:q(f,.99),cpuMedian:q(cpu,.5),gpuMedian:q(gpu,.5),draw:s.draw,tri:s.tri,bytes:s.bytes,backend:s.backend,buffer:[world.width,world.height],quality:xiang.opt.quality,crowd:xiang.traffic.count.people,traffic:xiang.traffic.count.cars,damage:xiang.state.damage,z:xiang.state.z,speed:xiang.state.speed,audio:xiang.menu.audio?.ctx.state,rms:xiang.menu.audio?.read(),page:xiang.menu.page})
  }
  addEventListener('xiang-frame',cb)
 })`)
  report.runs.push({ label, ...result, memory: memory(), ...thermal() })
  save()
  console.log(
    label,
    result.backend,
    result.buffer,
    result.fps.toFixed(2) + ' FPS',
    result.p95.toFixed(2) + ' ms p95',
    result.z.toFixed(1) + ' m',
  )
  return result
}
const startApp = () => shell('am', 'start', '-W', '--user', '0', '-n', pkg + '/.MainActivity')
try {
  report.before = thermal()
  const installed = shell('pm', 'list', 'packages', pkg)
    .split('\n')
    .includes('package:' + pkg)
    ? shell('pm', 'path', pkg)
    : ''
  if (!installed) {
    const install = device('install', apk)
    assert.ok(install.includes('Success'), 'Install unsuccessful')
    console.log('Installed debug APK', sha.slice(0, 12))
  } else {
    const remote = installed.split('\n')[0].replace('package:', '')
    assert.match(remote, /^\/data\/app\/[A-Za-z0-9_+~.=/\-]+\.apk$/)
    const current = shell('sha256sum', remote).split(/\s+/)[0].toUpperCase()
    if (current !== sha) assert.match(device('install', '-r', apk), /Success/)
  }
  const launch = foreground() ? 'already active' : startApp()
  report.launch = launch.match(/TotalTime: (\d+)/)?.[1]
  for (let i = 0; i < 24 && !foreground(); i++) await delay(850)
  assert.ok(foreground(), 'Game is not foreground')
  await delay(2000)
  console.log(launch, foreground())
  try {
    pid = shell('pidof', pkg).split(' ')[0]
  } catch {
    const dump = shell('logcat', '-b', 'crash', '-d', '-t', '450').split('\n')
    const index = dump.findLastIndex((l) => l.includes(pkg))
    if (index >= 0)
      console.log(
        dump
          .slice(index, index + 23)
          .filter((l) => /AndroidRuntime| F DEBUG/.test(l))
          .map((l) => l.slice(38, 240))
          .join('\n'),
      )
    console.log(shell('dumpsys', 'activity', 'exit-info', pkg).split('\n').slice(0, 8).join('\n'))
    console.log(
      shell('logcat', '-d', '-t', '1400')
        .split('\n')
        .filter((l) => l.includes(pkg) && /died|crash|kill|force|denial|failed/i.test(l))
        .slice(-5)
        .join('\n'),
    )
    throw Error('Process exited before attach')
  }
  assert.match(pid, /^\d+$/)
  forward = device('forward', 'tcp:0', 'localabstract:webview_devtools_remote_' + pid)
  assert.match(forward, /^\d+$/)
  const raw = await (
    await fetch('http://127.0.0.1:' + forward + '/json/list', { signal: AbortSignal.timeout(8000) })
  ).json()
  const tab = raw.find((t) => t.url.startsWith('https://localhost'))
  if (!tab) throw Error('No local application WebView')
  ws = new WebSocket(tab.webSocketDebuggerUrl)
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(Error('WebView attach timeout')), 10000)
    ws.onopen = () => {
      clearTimeout(timer)
      resolve()
    }
    ws.onerror = () => {
      clearTimeout(timer)
      reject(Error('webview link failed'))
    }
  })
  cmd = link(ws)
  await until('window.ready && window.xiang?.menu?.page==="home"', 60000)
  if (!(await read('xiang.isolated===false')))
    throw Error('A fresh home screen with native test storage support is required')
  await cmd('Page.enable')
  const script = await cmd('Page.addScriptToEvaluateOnNewDocument', { source: 'window.xiangDeviceCheck=true' })
  initScript = script.identifier
  await cmd('Page.reload')
  await until('window.xiang?.isolated && window.ready', 60000)
  isolated = true
  await cmd('Page.removeScriptToEvaluateOnNewDocument', { identifier: initScript })
  initScript = undefined
  report.isolated = true
  await until('window.stats?.count>15||window.xiangErrors?.length', 60000)
  report.env = await read(
    '({ready:!!window.ready,gpuInterface:!!navigator.gpu,ua:navigator.userAgent.match(/Chrome\\/[0-9.]+/)?.[0],size:[innerWidth,innerHeight],dpr:devicePixelRatio,webFullscreen:!!document.fullscreenElement,errors:window.xiangErrors,backend:window.stats?.backend})',
  )
  console.log('WebView', report.env)
  save()
  await until('xiang.menu.page==="home"', 6000)
  await shot('home')
  assert.ok(report.env.ready)
  report.memoryStart = memory()
  const nativeTap = async (selector) => {
    const p = await point(selector)
    if (!foreground()) throw Error('Game lost focus')
    const [w, h] = report.env.size
    const [x, y] = [Math.round((p.x * 2560) / w), Math.round((p.y * 1600) / h)]
    assert.ok(x > 0 && x < 2560 && y > 0 && y < 1600)
    shell('input', 'tap', String(x), String(y))
    await delay(550)
  }
  if (effects) {
    if (report.before.level < 4 || report.before.batteryC > 44)
      throw Error('Device needs a cool-down or charge')
    await nativeTap('#play')
    await until('xiang.menu.active')
    const init = await read(`(()=>{
      const {opt,settings}=xiang
      settings.dynamic=false;settings.frameLimit=60;settings.cameraCar=1
      Object.assign(opt,{hour:17.52,rain:0,wet:.74,cycle:0})
      const q=document.querySelector('#quality')
      q.selectedIndex=2;q.dispatchEvent(new Event('change'))
      return Object.fromEntries(['ao','bloom','shadow','reflection','aa','detail'].map(k=>[k,opt[k]]))
    })()`)
    report.effectDefaults = init
    for (const [key, patch] of [
      ['reference', {}],
      ['ao', { ao: 0 }],
      ['bloom', { bloom: 0 }],
      ['shadow', { shadow: 0 }],
      ['reflection', { reflection: 0 }],
      ['detail', { detail: 20 }],
      ['aa', { aa: 0 }],
      ['reference2', {}],
    ]) {
      if (!foreground() || thermal().batteryC > 44 || !(await read('xiang.menu.active && xiang.isolated')))
        throw Error('Interrupted')
      await read(
        `Object.assign(xiang.opt,${JSON.stringify({ ...init, ...patch })}); document.querySelector('#quality').dispatchEvent(new Event('change'));xiang.action('R'); true`,
      )
      await delay(2400)
      const data = await collect(key, 4200)
      console.log(key, 'cpu', data.cpuMedian, 'gpu', data.gpuMedian, 'draw', data.draw, 'triangles', data.tri)
    }
  } else if (player) {
    if (report.before.level < 4 || report.before.batteryC > 44)
      throw Error('Device needs a cool-down or charge')
    await nativeTap('#play')
    await until('xiang.menu.active')
    await delay(1300)
    report.texture = await read('xiang.textureReport()')
    const initial = await collect('drive-idle', 3400)
    assert.ok(initial.rms > 0 && initial.audio === 'running')
    await shot('drive')
    await nativeTap('#board')
    await until('xiang.state.walk&&document.body.dataset.movement==="walk"')
    await shot('walk')
    assert.ok(
      await read(
        'getComputedStyle(document.querySelector(".dash")).display==="none"&&!document.getElementById("quest").innerText.includes("F ")',
      ),
    )
    const a = await point('#stickArea')
    await touch('touchStart', [a])
    await touch('touchMove', [{ ...a, y: a.y - 72 }])
    await until('xiang.state.speed>1', 5000)
    await delay(460)
    await touch('touchCancel', [])
    await until('xiang.state.speed<.1', 5000)
    report.checks.walk = true
    await tap('[data-k="Pause"]')
    await until('xiang.menu.page==="home"')
    await tap('[data-shell="scooter"]')
    await until('xiang.game.nearBike()&&xiang.menu.active')
    await shot('yellow')
    await tap('#interact')
    await until('!!document.querySelector("[data-job=unlock]")')
    await tap('[data-job=unlock]')
    await until('xiang.state.bike&&xiang.menu.active')
    await touch('touchStart', [await point('[data-hold=KeyW]')])
    await until('xiang.state.speed>1', 4500)
    await delay(720)
    await touch('touchEnd', [])
    await touch('touchStart', [await point('[data-hold=Service]')])
    await until('Math.abs(xiang.state.speed)<.12')
    await touch('touchEnd', [])
    await shot('ride')
    await tap('#board')
    await until('xiang.state.walk&&!xiang.state.bike')
    report.checks.ride = true
    await read(
      'xiang.action("R");xiang.settings.dynamic=false;xiang.settings.frameLimit=60;Object.assign(xiang.opt,{hour:17.52,rain:0,wet:.74,cycle:0});document.querySelector("#quality").selectedIndex=2;document.querySelector("#quality").dispatchEvent(new Event("change"))',
    )
    await delay(2200)
    report.high = await read('xiang.textureReport()')
    for (let n = 0; n < Number(process.env.XIANG_LAPS || 4); n++) {
      const { level, batteryC } = thermal()
      if (level < 4 || batteryC > 44) break
      await read('xiang.action("R")')
      await delay(350)
      await touch('touchStart', [await point('[data-hold=KeyW]')])
      await collect('high-accelerate-' + n, 4400)
      await touch('touchEnd', [])
      await touch('touchStart', [await point('[data-hold=Service]')])
      await collect('high-brake-' + n, 2900)
      await touch('touchEnd', [])
    }
  } else {
    assert.deepEqual(report.env.size, [1138, 711])
    await nativeTap('#play')
    await until('xiang.menu.active')
    await delay(2500)
    report.texture = await read('xiang.textureReport()')
    await collect('saved-profile', 3500)
    await read(
      'Object.assign(xiang.settings,{zoom:1,cameraCar:1,cameraWalk:0,steering:1});Object.assign(xiang.opt,{hour:17.52,rain:0,wet:.74});document.querySelector("#quality").selectedIndex=1;document.querySelector("#quality").dispatchEvent(new Event("change"))',
    )
    await delay(4000)
    const idle = await collect('startup', 5500)
    assert.ok(idle.audio === 'running' && idle.rms > 0)
    await shot('street')
    const uid = shell('pm', 'list', 'packages', '-U', pkg).match(/uid:(\d+)/)?.[1]
    const lines = shell('dumpsys', 'audio').split('\n')
    const own = lines.filter(
      (a) => a.includes('u/pid:' + uid + '/' + pid + ' ') && a.includes('AudioPlaybackConfiguration'),
    )
    report.player = own.map((a) => ({
      started: a.includes('state:started'),
      unmuted: a.includes('mutedState:none'),
      sampleRate: Number(a.match(/sampleRate=(\d+)/)?.[1]) || null,
    }))
    report.activeTracks = shell('dumpsys', 'media.audio_flinger')
      .split('\n')
      .filter((a) => a.includes('yes') && a.includes(pid + '/') && a.includes(uid)).length
    report.audio = {
      active: own.some((a) => a.includes('started')),
      matches: own.length,
      media: lines
        .slice(
          lines.findIndex((a) => a.trim().startsWith('- STREAM_MUSIC:')),
          lines.findIndex((a) => a.trim().startsWith('- STREAM_MUSIC:')) + 9,
        )
        .filter((a) => /Muted:|streamVolume:|speaker/.test(a))
        .map((a) => a.trim().slice(0, 180)),
    }
    console.log(report.audio)
    await read(
      `window.touchLog=[];window.addEventListener("pointerdown",e=>window.touchLog.push([e.target.id,e.target.closest('button')?.dataset.k,e.pointerType]),{capture:true})`,
    )
    const gas = await point('[data-hold=KeyW]')
    await touch('touchStart', [gas])
    const drive = await collect('touch-drive', 4650)
    await touch('touchEnd', [])
    assert.ok(drive.z - idle.z > 2, 'Touch accelerator did not move')
    await shot('drive')
    const brake = await point('[data-hold=Service]')
    await touch('touchStart', [brake])
    await until('Math.abs(xiang.state.speed)<.5', 6500)
    await touch('touchEnd', [])
    report.checks.brake = true
    const reverse = await point('[data-hold=KeyS]')
    await touch('touchStart', [reverse])
    await until('xiang.state.speed < -1', 3500)
    await touch('touchEnd', [])
    await touch('touchStart', [await point('[data-hold=Space]')])
    await until('Math.abs(xiang.state.speed)<.2', 4500)
    await touch('touchEnd', [])
    report.checks.reverseAndHandbrake = true
    await nativeTap('[data-k=F]')
    await until('xiang.state.walk', 3000)
    await shot('walk')
    await nativeTap('[data-k=F]')
    await until('!xiang.state.walk', 3000)
    report.checks.walk = true
    await read('xiang.action("R");xiang.action("T")')
    await delay(2600)
    const rainSample = await collect('rain', 5500)
    if (rainSample.page !== 'play') throw Error('input interrupted before multi-touch: ' + rainSample.page)
    await shot('rain')

    const joy = await point('#joystick')
    const [width, height] = report.env.size
    const finger = { x: width * 0.45, y: height * 0.48, id: 2 }
    await until('xiang.menu.active && document.getElementById("joystick").offsetWidth>0')
    const yaw = await read('xiang.status().view')
    await touch('touchStart', [{ ...joy, y: joy.y - 23 }, finger])
    await touch('touchMove', [
      { ...joy, y: joy.y - 23 },
      { ...finger, x: finger.x + 101 },
    ])
    await delay(1300)
    await touch('touchEnd', [])
    report.checks.multi = await read('({angle:xiang.status().view-(' + yaw + '),speed:xiang.state.speed})')
    console.log('multi-touch', report.checks.multi)
    assert.ok(Math.abs(report.checks.multi.angle) > 0.12 && report.checks.multi.speed > 1)
    await read('xiang.action("R");xiang.action("T")')
    await tap('[data-k=M]')
    await until('xiang.menu.page==="M"')
    await shot('map')
    await read('xiang.action("M")')
    await delay(600)
    if (!foreground()) throw Error('Tablet focus changed')
    shell('input', 'keyevent', 'KEYCODE_HOME')
    await delay(1450)
    startApp()
    for (let i = 0; i < 25 && !foreground(); i++) await delay(700)
    await delay(1800)
    report.checks.returned = await read('({page:xiang.menu.page,audio:xiang.menu.audio.ctx.state})')
    assert.equal(report.checks.returned.page, 'home')
    await tap('#play')
    await until('xiang.menu.active')
    await delay(900)
    report.checks.audioResumed = await read('xiang.menu.audio.ctx.state')
    assert.equal(report.checks.audioResumed, 'running')
    assert.ok(report.audio.active && report.activeTracks > 0, 'missing active Android audio track')
    await read('xiang.settings.dynamic=false')
    for (const q of [0, 1, 2]) {
      await read(
        'document.querySelector("#quality").selectedIndex=' +
          q +
          ';document.querySelector("#quality").dispatchEvent(new Event("change"));xiang.action("R")',
      )
      await delay(4300)
      const sample = await collect(['low', 'medium', 'high'][q], 5800)
      await shot(['low', 'medium', 'high'][q])
      if (sample.fps < 15) break
    }
    await read(
      'xiang.settings.dynamic=false;Object.assign(xiang.opt,{hour:17.52,wet:.74,rain:0,aa:1});const r=document.querySelector("#s-scale");r.min=0.4;r.step="any";r.value=1/devicePixelRatio;r.dispatchEvent(new Event("input"));xiang.action("R")',
    )
    await delay(4000)
    const same = await collect('high-css', 11000)
    if (Math.abs(same.z + 129) > 2) {
      await read('xiang.action("R")')
      await delay(800)
      await collect('high-css-retry', 11000)
    }
    await read('document.querySelector("#quality").dispatchEvent(new Event("change"));xiang.action("R")')
    await delay(3000)
    await nativeTap('[data-k=camera]')
    await shot('lens')
    const phone = async (name) => nativeTap('[data-app="' + name + '"]')
    await nativeTap('[data-k=phone]')
    await shot('phone')
    await phone('chat')
    await phone('accept')
    await phone('do:garden')
    await until('xiang.state.walk')
    await nativeTap('[data-k=Interact]')
    await until('xiang.state.y>60')
    await shot('garden')
    await nativeTap('[data-k=phone]')
    await phone('photo')
    await phone('snap')
    await until('!!document.querySelector("#gallery img")', 8000)
    await shot('album')
    await phone('exit')
    await nativeTap('[data-k=Interact]')
    await until('xiang.state.y<2')
    await nativeTap('[data-k=phone]')
    await phone('city')
    await phone('tea')
    await phone('home')
    await phone('wallet')
    await shot('wallet')
    report.checks.tutorial = await read('({story:xiang.game.job.p.life.story,coins:xiang.game.job.p.coins})')
    assert.equal(report.checks.tutorial.story, 3)
    await phone('exit')
    await read('xiang.action("R")')
    report.stability = []
    const steady = Number(process.env.XIANG_STEADY || (process.argv.includes('--stress') ? 5 : 1))
    assert.ok(Number.isInteger(steady) && steady > 0 && steady <= 120)
    for (let i = 0; i < steady; i++) {
      await collect('sustained-' + i, 15000)
      report.stability.push({ ...memory(), ...thermal() })
    }
    await read(
      'document.querySelector("#quality").selectedIndex=1;document.querySelector("#quality").dispatchEvent(new Event("change"));xiang.settings.dynamic=true;xiang.action("P")',
    )
    await delay(1200)
    await shot('diagnostics')
  }
  report.thermalStatus = await read('xiang.thermal()')
  report.after = thermal()
  report.memoryEnd = memory()
  report.errors = await read('window.xiangErrors')
  await read('xiang.menu.open("home")')
  assert.deepEqual(report.errors, [])
  console.log('PASS', report.checks, report.before, report.after, report.memoryEnd)
} catch (error) {
  const explanation = String(error.message).replaceAll(serial, 'device').slice(0, 680)
  process.exitCode = 1
  save()
  try {
    if (cmd && ws?.readyState === 1) report.touchLog = await read('window.touchLog').catch(() => null)
    report.errors.push(explanation)
    console.error(explanation)
    if (pid && foreground()) await shot('failure').catch(() => {})
    if (pid) {
      const logs = shell('logcat', '--pid=' + pid, '-d', '-t', '300')
        .split('\n')
        .filter((l) => /Capacitor\/Console|WebGL|WebGPU|AndroidRuntime/.test(l))
        .map((l) => l.slice(0, 370).replaceAll(serial, 'device'))
        .slice(-20)
      console.error(logs.slice(-5))
      fs.writeFileSync(dir + '/webview.log', logs.join('\n'))
    }
  } catch {
    report.diagnostics = 'Lost device while reading diagnostics'
  }
} finally {
  save()
  if (cmd && ws?.readyState === 1) {
    if (initScript)
      await cmd('Page.removeScriptToEvaluateOnNewDocument', { identifier: initScript }).catch(() => {})
    if (isolated) await cmd('Page.reload').catch(() => {})
  }
  ws?.close()
  try {
    releaseForward(device, serial, forward, pid)
  } catch {
    console.warn('ADB disconnected during forward cleanup')
  }
}
