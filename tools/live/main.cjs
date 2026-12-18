const { app, BrowserWindow, protocol, ipcMain, dialog, session } = require('electron')
const path = require('node:path'),
  fs = require('node:fs'),
  { spawn } = require('node:child_process'),
  readline = require('node:readline')
const root = path.resolve(__dirname, '../..'),
  lab = path.join(root, 'artifacts/rtx/live'),
  bin = path.join(lab, 'bin')
const args = new Set(process.argv.slice(2)),
  test = args.has('--test')
const [W, H] = args.has('--wide') ? [3440, 1440] : args.has('--small') ? [1280, 720] : [1920, 1080]
const log = path.join(lab, test ? 'acceptance.log' : 'desktop.log')
const write = (...s) =>
  fs.appendFileSync(log, s.map((x) => (typeof x === 'string' ? x : JSON.stringify(x))).join(' ') + '\n')
app.setPath('userData', path.join(lab, test ? 'test-profile' : 'profile'))
if (!app.requestSingleInstanceLock()) {
  app.exit(0)
  return
}
app.on('second-instance', () => signal('activate'))
fs.writeFileSync(log, '')
app.commandLine.appendSwitch('force_high_performance_gpu')
app.commandLine.appendSwitch('force-device-scale-factor', '1')
app.commandLine.appendSwitch('disable-renderer-backgrounding')
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows')
const captured = new Set()
const wakes = new Map()
let nativePads = { active: false, slots: [] }
let win,
  child,
  alive = true,
  current = null,
  waiting = null,
  count = 0,
  sent = 0,
  state = {},
  ready = false,
  done = false
const origin = 'https://xiang.localhost'
const types = {
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.html': 'text/html; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.json': 'application/json',
  '.ktx2': 'image/ktx2',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
  '.md': 'text/plain',
  '.txt': 'text/plain',
}
function finish(error) {
  if (!alive) return
  alive = false
  if (error) {
    write('ERROR', String(error))
    if (!test) dialog.showErrorBox('数字长沙 · RTX', String(error))
  }
  if (child && !child.killed) child.stdin.end()
  if (waiting) {
    waiting.release()
    waiting = null
  }
  setTimeout(() => {
    app.exit(error ? 1 : 0)
  }, 200)
}
process.on('uncaughtException', (e) => finish(e.stack))
process.on('unhandledRejection', (e) => finish(e.stack || e))
function next() {
  if (!alive || !ready || current || !waiting) return
  current = waiting
  waiting = null
  const h = current.textureInfo.handle.ntHandle
  if (!h || h.length !== 8) return finish('Missing Win32 shared texture')
  child.stdin.write('frame ' + h.readBigUInt64LE().toString() + '\n')
  sent++
}
function push(data) {
  if (!win?.isDestroyed()) win.webContents.send('xiang-result', data)
}
function signal(cmd) {
  if (alive && child && !child.stdin.destroyed) child.stdin.write(cmd + '\n')
}
function onNative(line) {
  if (!alive) return
  const [tag, ...p] = line.split(' ')
  if (tag === 'haptic') {
    if (args.has('--pad')) write('scripted motors', ...p)
    return
  }
  if (tag === 'ready') {
    ready = true
    next()
    return
  }
  if (tag === 'awake') {
    wakes.get(Number(p[0]))?.()
    return
  }
  if (tag === 'pads') {
    nativePads = { active: p[0] === '1', slots: JSON.parse(p[1]) }
    if (!win.isDestroyed()) win.webContents.send('xiang-pads', nativePads)
    return
  }
  if (tag === 'look') {
    if (!win.isDestroyed()) win.webContents.send('xiang-look', Number(p[0]), Number(p[1]))
    return
  }
  if (tag === 'input') {
    const msg = JSON.parse(line.slice(6))
    if (msg.type === 'blur')
      win.webContents.executeJavaScript(
        "document.querySelector('iframe').contentWindow.dispatchEvent(new Event('blur'))",
      )
    else win.webContents.sendInputEvent(msg)
    return
  }
  if (tag === 'saved') captured.add(p[0])
  if (tag === 'stop') return finish()
  if (tag === 'done') {
    current?.release()
    current = null
    if (p.length) {
      const [
        frame,
        mode,
        sr,
        nr,
        reset,
        fps,
        available,
        active,
        reflexCap,
        reflex,
        sleeps,
        markers,
        errors,
        generated,
        fgError,
        interpolating,
        canTrace,
        rays,
        traced,
        rrActive,
        rrFailed,
        rebuilt,
        rayMs,
        fgMs,
        fgCap,
        rrCap,
      ] = p.map(Number)
      state = {
        frame,
        mode,
        sr,
        nr,
        reset,
        fps,
        available: !!available,
        active: !!active,
        reflexCap: !!reflexCap,
        reflex: !!reflex,
        sleeps,
        markers,
        errors,
        generated,
        fgError: !!fgError,
        interpolating: !!interpolating,
        canTrace: !!canTrace,
        rays,
        traced,
        rrActive: !!rrActive,
        rrFailed: !!rrFailed,
        rebuilt,
        rayMs,
        fgMs,
        fgCap: !!fgCap,
        rrCap: !!rrCap,
      }
      if (frame % 12 === 0 || frame < 4) {
        push(state)
        if (frame < 4 || frame % 60 === 0) write('state', state)
      }
    }
    next()
    return
  }
  write('native', line)
}
async function start() {
  protocol.handle('https', async (request) => {
    try {
      const u = new URL(request.url)
      if (u.origin !== origin || request.method !== 'GET') throw Error()
      const f = decodeURIComponent(u.pathname.slice(1)),
        base = ['screen.html', 'bridge.js'].includes(f) ? __dirname : path.join(root, 'dist')
      const file = path.resolve(base, f),
        mime = types[path.extname(file)]
      if (!mime || !file.startsWith(base + path.sep) || file.includes(':', 2)) throw Error()
      const body = await fs.promises.readFile(file)
      return new Response(body, {
        headers: { 'Content-Type': mime, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' },
      })
    } catch {
      return new Response('Not found', { status: 404 })
    }
  })
  session.defaultSession.setPermissionRequestHandler((wc, perm, cb) =>
    cb(perm === 'fullscreen' || perm === 'pointerLock'),
  )
  win = new BrowserWindow({
    width: W * 2,
    height: H * 2,
    enableLargerThanScreen: true,
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: '#00000000',
    webPreferences: {
      offscreen: { useSharedTexture: true, sharedTexturePixelFormat: 'rgbaf16', deviceScaleFactor: 1 },
      backgroundThrottling: false,
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  })
  win.setSize(W * 2, H * 2)
  const wc = win.webContents
  wc.setWindowOpenHandler(() => ({ action: 'deny' }))
  wc.on('will-navigate', (e, url) => {
    if (!url.startsWith(origin + '/')) e.preventDefault()
  })
  wc.on('render-process-gone', (_, info) => finish('Render process: ' + info.reason))
  wc.on('console-message', (e) => {
    if (e.message.includes('GPUValidationError')) return finish(e.message.slice(0, 540))
    if (!e.message.includes('Electron Security Warning')) write('renderer', e.message.slice(0, 500))
  })
  ipcMain.on('xiang-begin', (e, id, enabled) => {
    if (e.sender !== wc || !ready || !alive || !Number.isSafeInteger(id) || id < 0 || wakes.size) {
      e.returnValue = false
      return
    }
    const finish = () => {
      clearTimeout(timer)
      wakes.delete(id)
      e.returnValue = true
    }
    const timer = setTimeout(finish, 500)
    wakes.set(id, finish)
    signal('begin ' + id + ' ' + Number(enabled === true))
  })
  ipcMain.on('xiang-pose', (e, values) => {
    if (e.sender === wc && Array.isArray(values) && values.length === 57 && values.every(Number.isFinite))
      signal('pose ' + values.join(' '))
  })
  ipcMain.on('xiang-rumble', (e, slot, low, high, ms) => {
    if (e.sender !== wc || e.senderFrame !== wc.mainFrame) return
    if (![slot, low, high, ms].every((n) => Number.isInteger(n) && n >= 0)) return
    if (slot > 3 || low > 65535 || high > 65535 || ms > 400) return
    signal(['rumble', slot, low, high, ms].join(' '))
  })
  ipcMain.on('xiang-action', (e, action) => {
    if (e.sender !== wc) return
    if (['fullscreen', 'capture', 'release'].includes(action)) signal(action)
    if (action === 'pads') wc.send('xiang-pads', nativePads)
    if (action === 'quit') finish()
  })
  child = spawn(
    path.join(bin, 'XiangLive.exe'),
    [
      String(process.pid),
      String(W),
      String(H),
      test && !args.has('--visible') ? 'hidden' : test ? 'check' : 'play',
    ],
    { cwd: lab, windowsHide: true },
  )
  child.stderr.on('data', (b) => write('device', b.toString()))
  readline.createInterface({ input: child.stdout }).on('line', onNative)
  child.on('exit', (code) => {
    if (current) {
      current.release()
      current = null
    }
    if (alive) finish('D3D12 returned ' + code)
  })
  wc.on('paint', (e) => {
    const t = e.texture
    if (!t) return
    const info = t.textureInfo
    if (!count++) write('frame', info.pixelFormat, info.codedSize, info.colorSpace)
    if (!alive || info.widgetType !== 'frame') {
      t.release()
      return
    }
    if (info.codedSize.width !== W * 2 || info.codedSize.height !== H * 2 || info.pixelFormat !== 'rgbaf16') {
      t.release()
      return finish('Unexpected shared surface ' + JSON.stringify(info.codedSize))
    }
    if (waiting) waiting.release()
    waiting = t
    next()
  })
  wc.setFrameRate(60)
  await win.loadURL(origin + '/screen.html')
  const js = (expr) =>
    wc.executeJavaScript(
      "(()=>{const f=document.querySelector('iframe').contentWindow;return (" + expr + ')})()',
    )
  if (test) {
    if (args.has('--pad')) {
      await require('./pad-flow.cjs')({ js, signal, write, alive: () => alive, state: () => state })
      finish()
      return
    }
    if (args.has('--flow')) {
      await require('./test.cjs')({
        js,
        wc,
        signal,
        write,
        captured,
        state: () => state,
        alive: () => alive,
        args,
      })
      finish()
      return
    }
    const delay = (ms) => new Promise((r) => setTimeout(r, ms))
    for (let i = 0; i < 120 && alive; i++) {
      await delay(300)
      if (i % 12 === 0)
        write(
          'game',
          await js(
            '[f.ready,f.stats?.count,f.stats?.backend,f.xiangErrors?.slice(-2),f.document.body?.dataset.page]',
          ),
          'paint',
          count,
          'sent',
          sent,
        )
      if (state.frame > 3 && !done) {
        signal('snap first')
        done = true
      }
      if (state.frame > 23) {
        write('OK', state)
        done = true
        finish()
        return
      }
    }
    finish('live session timed out')
  } else
    setTimeout(() => {
      if (!state.frame) finish('未收到 WebGPU 游戏帧，请检查 desktop.log。')
    }, 60000)
}
app
  .whenReady()
  .then(start)
  .catch((e) => finish(e.stack))
