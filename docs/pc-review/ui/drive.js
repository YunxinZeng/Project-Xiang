// The parent owns input. The iframe renders the existing PC build and advances its own Rapier world.
const canDrive = location.hostname === '127.0.0.1' && location.search === '?drive'
let liveTrial = null
function startDrive() {
  if (!canDrive || liveTrial) return
  stopFeedback()
  const backIndex = index,
    backMode = mode
  const keys = new Set(),
    starts = new Map()
  let x,
    carMode = edit.car,
    bikeMode = edit.bike,
    manualUntil = 0,
    suspended = false,
    blocked = true,
    lastObs = null,
    lastPulse = -1e4,
    lastImpact = -1e4,
    peak = 0
  let nav = [],
    analog = [],
    sticks = [],
    was = [],
    phoneTime = 0,
    lookSource = '',
    lastMode = -1,
    confirmed = false
  page = 'drive'
  const padName = (n) => padKey[edit.bind.indexOf(n)]
  screenEl.innerHTML =
    '<section class="page world drive"><iframe tabindex="-1" title="数字长沙 PC 试驾" src="game/index.html"></iframe><div class="loading">正在载入黄兴中路…</div><div class="hudShade"></div>' +
    '<div class="hTitle"><span class="sub">数字长沙　 /　 PC 试驾</span><h2>黄兴中路</h2><span class="mono" id="what"></span></div>' +
    '<div class="speed"><em id="km">000</em><strong>KM/H</strong><b id="gear">D1</b></div><div id="pulseNow"><b>震动输出　 /　<span style="display:inline" id="drivePad"></span></b><span id="eventName">等待车辆反馈</span><i></i></div>' +
    '<div class="hudBottom"><div class="statusline" id="roadGuide"></div><div class="hints">' +
    hint('dock', 'P', '前往租车点') +
    hint('origin', 'Home', '返回起点') +
    hint('pauseDrive', 'Menu', '暂停') +
    '</div></div>' +
    '<button id="ret" data-do="endDrive" class="keyhelp">' +
    k('Esc') +
    ' 返回震动设置</button><div id="sandboxPhone"></div><div id="driveDialog"></div></section>'
  const frame = $('.drive iframe'),
    road = $('#roadGuide'),
    desc = $('#what')
  const later = setTimeout(() => {
    if (liveTrial && !x) msg('载入较慢，请检查本机 WebGPU / WebGL 2 和 dist 资源')
  }, 30000)
  const current = () => (x.state.walk ? 1 : x.state.bike ? 2 : 0)
  const clear = () => {
    stopFeedback()
    starts.clear()
    keys.clear()
    blocked = true
    nav = []
    sticks = []
    analog = []
    lastObs = null
    manualUntil = 0
    confirmed = false
    $('#pulseNow i').style.width = '0'
    phoneTime = 0
    lookSource = ''
    clearPhone()
    $('#sandboxPhone').innerHTML = ''
  }
  const setPause = (on) => {
    clear()
    suspended = on
    if (x) {
      if (on) x.menu.pause()
      else x.menu.resume()
    }
    $('#driveDialog').innerHTML = on
      ? '<div class="stopBox"><b>试驾已暂停</b>' +
        button('pauseDrive', k('A') + '　继续试驾', 'action') +
        button('endDrive', k('B') + '　返回震动设置', 'action') +
        '</div>'
      : ''
  }
  function exit() {
    clear()
    clearTimeout(later)
    window.removeEventListener('blur', blur)
    window.removeEventListener('gamepaddisconnected', blur)
    if (x) frame.contentWindow.removeEventListener('xiang-frame', tick)
    liveTrial = null
    trial = false
    mode = backMode
    page = 'settings'
    index = backIndex
    sub = 'haptic'
    draw()
  }
  function blur() {
    if (liveTrial) setPause(true)
  }
  window.addEventListener('blur', blur)
  window.addEventListener('gamepaddisconnected', blur)
  function drivePulse(row, factor, now) {
    if (!edit.rumble || factor <= 0 || (row === 5 && mode === 2)) return
    const base = pattern(row)[0]
    if (base[2] + base[3] === 0) return
    lastPulse = now
    const pulse = [0, base[1], Math.min(1, base[2] * factor), Math.min(1, base[3] * factor)]
    if (supported()) emitSample(outputPad.vibrationActuator, pulse, generation)
    peak = Math.max(pulse[2], pulse[3]) * 100
    $('#eventName').textContent = feedback[row][1] + '　' + Math.round(peak) + '%'
  }
  const heldKey = (k) => keys.has(k)
  function axis(a, b, power = 1) {
    const r = Math.hypot(a, b),
      min = edit.dead / 100
    return r <= min ? 0 : (a / r) * Math.pow(Math.min(1, (r - min) / (1 - min)), power)
  }
  function controls() {
    const s = sticks,
      beside = (num, key) => Number(nav[num] || heldKey(key))
    const trig = (i) => Math.max(0, ((analog[i] || 0) - edit.trigger / 100) / (1 - edit.trigger / 100))

    const moving = Number(heldKey('KeyW')) - Number(heldKey('KeyS'))
    const throttle = mode === 1 ? moving || -axis(s[1] || 0, s[0] || 0) : moving || trig(7) - trig(6)
    const turn = Number(heldKey('KeyD')) - Number(heldKey('KeyA')) || axis(s[0] || 0, s[1] || 0)
    const rx = axis(s[2] || 0, s[3] || 0, edit.curve / 100),
      ry = axis(s[3] || 0, s[2] || 0, edit.curve / 100)
    if (rx || ry) manualUntil = performance.now() + edit.hold * 100
    return {
      throttle,
      turn,
      rx,
      ry,
      brake: !!beside(0, 'Space'),
      service: false,
      sprint: !!beside(10, 'ShiftLeft'),
    }
  }
  function tick() {
    if (!liveTrial || !x || suspended || !x.menu.active) return
    if (confirmed && !x.game.nearBike()) confirmed = false
    const st = x.state,
      now = performance.now(),
      v = Math.abs(st.speed)
    mode = current()
    if (lastMode !== mode) {
      $('#eventName').textContent = '等待反馈'
      lastMode = mode
      starts.clear()
      confirmed = false
      lastObs = null
      blocked = true
      keys.clear()
      x.settings.cameraCar = mode === 2 ? bikeMode : carMode
      road.textContent =
        mode === 1
          ? 'WASD 移动　 /　' +
            padName(2) +
            ' 或 F 互动　 /　' +
            padName(15) +
            ' 或 V 呼车　 /　' +
            padName(0) +
            ' 跳跃　 /　' +
            padName(1) +
            ' 蹲伏'
          : 'WASD 或 LS + RT / LT　 /　' +
            padName(0) +
            ' 手刹　 /　' +
            padName(15) +
            ' 视角　 /　' +
            padName(4) +
            ' 或 Tab 手机'
    }
    $('.speed').hidden = mode === 1
    $('#km').textContent = String(Math.round(v * 3.6)).padStart(3, '0')
    $('#gear').textContent = mode === 2 ? 'E' : st.speed < -0.1 ? 'R' : 'D' + st.gear
    $('#drivePad').textContent = !edit.rumble ? '已关闭' : supported() ? '双马达' : '仅显示信号'
    desc.textContent =
      mode === 1
        ? x.game.nearBike()
          ? confirmed
            ? '再次确认解锁 CS01'
            : '互动扫码 CS01'
          : x.game.canBoard()
            ? '靠近汽车 · 互动上车'
            : '步行探索'
        : mode === 2
          ? '共享电动车 CS01　 /　停稳后长按 ' + padName(1) + ' 还车'
          : '停稳后长按 ' + padName(1) + ' 或 F 下车'
    const corners = st.suspension.corners.map((c) => c.road)
    if (lastObs && mode !== 1) {
      const delta = Math.max(...corners.map((r, i) => Math.abs(r - lastObs.corners[i])))
      const input = controls()
      const braking = input.brake || input.throttle * st.speed < 0
      const side = Math.abs(x.sim.body.linvel().x * Math.cos(st.yaw) + x.sim.body.linvel().z * Math.sin(st.yaw))
      if (st.hits > lastObs.hits && now - lastImpact > 225) {
        drivePulse(4, Math.min(1, Math.max(lastObs.v, st.impact) / 12), now)
        lastImpact = now
      } else if (now - lastPulse > 150) {
        if (v > 2 && (braking || side > 2)) drivePulse(3, Math.min(1, v / 12 + 0.18), now)
        else if (st.gear > lastObs.gear && mode === 0) drivePulse(5, 1, now)
        else if (v > 1 && delta > 0.015) drivePulse(2, Math.min(1, delta / 0.06), now)
      }
    }
    lastObs = { gear: st.gear, hits: st.hits, v, corners }
    $('#pulseNow i').style.width = (now - lastPulse < 230 ? peak : 0) + '%'
  }
  function load() {
    if (!liveTrial || x) return
    const w = frame.contentWindow
    if (!w?.ready || !w.xiang) return
    x = w.xiang
    for (const sel of ['#ui', '#padHint']) {
      const el = w.document.querySelector(sel)
      if (el) el.style.display = 'none'
    }
    x.controls.poll = () => {}
    x.controls.read = controls
    x.controls.held = (key) => key === 'KeyH' && !!(heldKey('ControlLeft') || (nav[10] && mode !== 1))
    Object.defineProperty(x.controls, 'looking', {
      get: () =>
        edit.follow === 1 ||
        performance.now() < manualUntil ||
        (edit.follow === 0 && Math.abs(x.state.speed) < 12 / 3.6),
    })
    Object.assign(x.settings, {
      capture: false,
      cameraCar: carMode,
      cameraWalk: edit.walk,
      invertX: !!edit.ix,
      invertY: !!edit.iy,
      padSensitivity: edit.gain / 100,
    })
    w.addEventListener('xiang-frame', tick)
    $('.drive').classList.add('ready')
    if (!suspended) x.menu.resume()
    clearTimeout(later)
  }
  function command(id) {
    if (id === 'endDrive') return exit()
    if (id === 'pauseDrive') return setPause(!suspended)
    if (!x || suspended) return
    if (id === 'dock' || id === 'origin') {
      if (Math.abs(x.state.speed) > 0.8) return msg('请先停车')
      clear()
      if (!x.menu.active) x.menu.resume()
      if (id === 'dock') x.game.findBike()
      else x.action('R')
    }
    if (id === 'phoneBack' || id === 'phone' || id.startsWith('app')) sendPhone(id)
  }
  function sendPhone(id) {
    if (id === 'phone' || (id === 'phoneBack' && !inApp)) {
      clear()
      x.menu.resume()
      return
    }
    if (id === 'phoneBack') inApp = false
    else if (id.startsWith('app')) {
      appIndex = Number(id.slice(3))
      inApp = true
    }
    $('#sandboxPhone').innerHTML = '<div class="phoneVeil pin"></div>' + handset()
  }
  function mobile(down, source) {
    if (down && !lookSource) {
      phoneTime = performance.now()
      lookSource = source
      return
    }
    if (down || lookSource !== source) return
    const long = performance.now() - phoneTime >= 280
    lookSource = ''
    phoneTime = 0
    if (long && phoneState !== 'pin') {
      clearPhone()
      $('#sandboxPhone').innerHTML = ''
      return
    }
    if (phoneState) {
      sendPhone('phone')
      return
    }
    clear()
    x.menu.pause()
    phoneState = 'pin'
    phoneBuzz()
    sendPhone('')
  }
  function action(cmd) {
    if (phoneState === 'pin') {
      if (cmd === 1) return sendPhone('phoneBack')
      if (!inApp && cmd === 0) return sendPhone('app' + appIndex)
      if (!inApp && cmd >= 12 && cmd <= 15) {
        appIndex = mod(appIndex + [-3, 3, -1, 1][cmd - 12], 12)
        sendPhone('')
      }
      return
    }
    if (phoneState === 'peek') {
      if (cmd === 11) {
        tagged = !tagged
        if (tagged) phoneBuzz()
      }
      if (cmd === 5) infoTab = 1 - infoTab
      if (cmd === 2) quickDetail = !quickDetail
      showQuick()
      return
    }
    if (cmd === 1 && mode === 1) x.action('crouch')
    if (cmd === 2) {
      if (mode !== 1) x.action('lights')
      else if (x.game.nearBike()) {
        if (!confirmed) {
          confirmed = true
          return msg('CS01　 /　再次互动确认解锁')
        }
        x.game.scan()
        frame.contentDocument.querySelector('[data-job=unlock]')?.click()
        confirmed = false
        const started = performance.now()
        const check = () => {
          if (liveTrial?.load !== load || suspended || phoneState) return
          if (x.state.bike) {
            $('#toast').className = ''
            drivePulse(6, 1, performance.now())
          } else if (x.menu.page === 'custom') {
            if (performance.now() - started < 4000) setTimeout(check, 80)
            else {
              x.menu.resume()
              msg('未能解锁，请重试')
            }
          }
        }
        setTimeout(check, 80)
      } else if (x.game.canBoard()) x.action('F')
      else msg('请靠近车辆，或按十字键右呼车')
    }
    if (cmd === 15 && mode === 1) x.action('lights')
    if ((cmd === 15 && mode !== 1) || (cmd === 11 && mode === 1)) {
      x.action('camera')
      if (mode === 2) bikeMode = x.settings.cameraCar
      else if (mode === 0) carMode = x.settings.cameraCar
      manualUntil = 0
    }
    if (cmd === 11 && mode !== 1) {
      manualUntil = 0
      x.action('crouch')
    }
    if (cmd === 5 && mode !== 1) {
      x.action('radio')
      msg(['电台关闭', '湘江慢拍', '夜行五一'][x.settings.station])
    }
  }
  function showQuick() {
    phoneState = 'peek'
    $('#sandboxPhone').innerHTML =
      '<div class="phoneVeil"></div><aside class="peek"><div class="sub">星笺　 /　' +
      (infoTab ? '试驾状态' : '街区速览') +
      (tagged ? '　◆ 已标记' : '') +
      '</div><h2>' +
      modes[mode] +
      '</h2><p>' +
      (infoTab ? '车损 ' + x.state.damage.toFixed(1) + '%　 /　碰撞 ' + x.state.hits : desc.textContent) +
      '</p>' +
      (quickDetail
        ? '<p>距起点 ' + Math.round(Math.hypot(x.state.x + 125.9, x.state.z + 129)) + ' m</p>'
        : '') +
      '<strong>松开收起　 /　轻点固定手机</strong></aside><div class="cross"></div>'
  }
  function exitHold(down, now) {
    if (!down) {
      starts.delete(1)
      return
    }
    if (!starts.has(1)) {
      if (Math.abs(x.state.speed) > 0.8) {
        msg('请先停稳再长按')
        starts.set(1, Infinity)
      } else starts.set(1, now)
    }
    if (Math.abs(x.state.speed) > 0.8) starts.set(1, Infinity)
    if (now - starts.get(1) >= 450) {
      starts.set(1, Infinity)
      x.action('F')
    }
  }
  function sample(values, axes, now) {
    const buttons = edit.bind.map((_, i) => values[edit.bind.indexOf(i)] || 0)
    const raw = (suspended || phoneState === 'pin' ? values : buttons).map((v) => v > 0.52),
      edge = (i) => raw[i] && !was[i]
    if (phoneState === 'pin' && edit.bind[4] !== 4) {
      const n = edit.bind.indexOf(4)
      raw[4] = raw[n]
      raw[n] = false
    }
    if (blocked) {
      was = raw
      nav = []
      analog = []
      sticks = []
      if (
        !raw.some(Boolean) &&
        Math.max(...axes.map(Math.abs)) < 0.35 &&
        buttons[7] < 0.12 &&
        buttons[6] < 0.12
      )
        blocked = false
      return
    }
    if (edge(9) || (suspended && raw[0] && !was[0])) {
      was = raw
      return setPause(!suspended)
    }
    if (suspended && raw[1] && !was[1]) return exit()
    if (!suspended && x) {
      if (!x.menu.active && !phoneState) return
      if (edge(4)) mobile(true, 'pad')
      if (!raw[4] && was[4]) mobile(false, 'pad')
      if (lookSource && performance.now() - phoneTime >= 280 && !phoneState) showQuick()
      if (!phoneState && mode !== 1) exitHold(raw[1] || keys.has('KeyF'), now)
      for (const i of [0, 1, 2, 5, 11, 12, 13, 14, 15]) if (edge(i)) action(i)
      if (!blocked && phoneState !== 'pin') {
        nav = raw
        analog = buttons
        sticks = axes
      }
    }
    was = raw
  }
  function key(e, down) {
    if (e.altKey || (e.ctrlKey && e.code !== 'ControlLeft') || e.metaKey) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.repeat) return
    const code = e.code
    if (!down) keys.delete(code)
    if (code === 'Escape' && down) return phoneState ? sendPhone('phoneBack') : exit()
    if (down && code === 'Enter' && phoneState !== 'pin') return setPause(!suspended)
    if (!x || suspended) return
    if (code === 'Tab') return mobile(down, 'key')
    if (!down) return
    if (phoneState === 'pin') {
      const cmd = { Enter: 0, ArrowUp: 12, ArrowDown: 13, ArrowLeft: 14, ArrowRight: 15 }[code]
      if (cmd !== undefined) action(cmd)
      return
    }
    keys.add(code)
    if (code === 'KeyP') return command('dock')
    if (code === 'Home') return command('origin')
    const cmd = {
      KeyQ: mode === 1 ? 11 : 15,
      KeyV: mode === 1 ? 15 : 2,
      KeyC: mode === 1 ? 1 : 11,
      KeyR: 5,
      KeyF: mode === 1 ? 2 : undefined,
      KeyE: 2,
    }[code]
    if (cmd !== undefined) action(cmd)
  }
  trial = true
  liveTrial = { command, sample, key, load, blur }
}
window.addEventListener('keydown', (e) => liveTrial?.key(e, true), true)
window.addEventListener('keyup', (e) => liveTrial?.key(e, false), true)
