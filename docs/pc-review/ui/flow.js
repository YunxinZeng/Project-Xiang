let pending = -1,
  fromTest = 'layout',
  lastIndex = 1
const mod = (n, max) => (n + max) % max
function go(name, which = 0) {
  stopFeedback()
  clearPhone()
  if (page === 'home') homeIndex = index
  if (name === 'settings') {
    historyPage = page
    tab = which
    sub = 'layout'
  }
  page = name
  index = name === 'home' ? homeIndex : layout() ? 1 : 0
  pending = -1
  draw(true)
}
function switchTab(n) {
  sub = 'layout'
  tab = mod(n, tabs.length)
  index = tab === 1 ? 1 : 0
  pending = -1
  draw(true)
}
function ask(title, text, choices) {
  stopFeedback()
  dialog = { choices, n: 0 }
  $('#modal').innerHTML =
    '<div class="panel"><section class="box" role="dialog" aria-modal="true"><span class="sub">PROJECT XIANG　/　设置</span><h1>' +
    title +
    '</h1><p>' +
    text +
    '</p><div class="actions">' +
    choices.map(([s], i) => button('choice' + i, s, 'mini ' + (!i ? 'on' : ''))).join('') +
    '</div></section></div>'
}
function closeDialog() {
  dialog = null
  $('#modal').innerHTML = ''
}
function apply() {
  saved = structuredClone(edit)
  draw()
  msg('已应用到本次预览　 /　游戏设置保持不变')
}
function leave() {
  stopFeedback()
  if (page === 'hud' && phoneState) {
    clearPhone()
    draw()
    return
  }
  if (page === 'hud' && trial) {
    clearPhone()
    trial = false
    page = 'settings'
    tab = 1
    index = 1
    sub = 'layout'
    draw()
    return
  }
  if (dialog) {
    closeDialog()
    return
  }
  if (pending !== -1) {
    pending = -1
    mark()
    return
  }
  if (page !== 'settings') {
    if (page !== 'home') go('home')
    return
  }
  if (layout() && sub === 'test') {
    sub = fromTest
    index = lastIndex
    draw()
    return
  }
  if (tab === 1 && sub === 'haptic') {
    sub = fromHaptic
    index = hapticIndex
    draw()
    return
  }
  if (tab === 1 && sub === 'adjust') {
    sub = 'layout'
    index = 1
    draw()
    return
  }
  if (!dirty()) return go(historyPage)
  ask('有尚未应用的修改', '跨分类切换会保留草稿。应用只在本次预览中有效。', [
    ['继续调整', () => {}],
    [
      '放弃修改',
      () => {
        edit = structuredClone(saved)
        go(historyPage)
      },
    ],
    [
      '应用并返回',
      () => {
        apply()
        go(historyPage)
      },
    ],
  ])
}
let fromHaptic = 'layout',
  hapticIndex = 1
const preferenceRows = () => (tab === 1 && sub === 'haptic' ? feedback : prefs[tab])
function tweak(dir) {
  const [id, , options] = preferenceRows()[index],
    v = edit[id]
  if (id === 'rr' && !edit.rays) return msg('光线重建需要先开启光线追踪')
  if (id === 'hold' && edit.follow === 1) return msg('仅手动模式无需等待回正')
  if (typeof options[0] === 'string') edit[id] = mod(v + dir, options.length)
  else edit[id] = Math.min(options[1], Math.max(options[0], v + dir * options[2]))
  if (id === 'fg' && edit.fg && !edit.reflex) {
    edit.reflex = 1
    msg('已同步开启 Reflex')
  }
  if (id === 'reflex' && !edit.reflex && edit.fg) {
    edit.fg = 0
    msg('已同步关闭帧生成')
  }
  if (id === 'dlss' && edit.dlss !== 1 && edit.rays) {
    edit.rays = edit.rr = 0
    msg('已同步关闭光追与光线重建')
  }
  if (id === 'rays') {
    if (edit.rays && edit.dlss !== 1) {
      edit.dlss = 1
      msg('场景重建已切换至 DLSS 质量')
    }
    if (!edit.rays) edit.rr = 0
  }
  draw()
}
function startBind(id) {
  if (id >= 16) return msg('摇杆方向固定　 /　按 X 调整手感')
  if ([6, 7].includes(id)) return msg('油门与制动保留模拟行程，按 X 可调整死区。')
  if ([9, 10, 11].includes(id)) return msg('暂停与双摇杆组合固定，避免误触。')
  if (pending === id) {
    pending = -1
    mark()
    return
  }
  if (pending === -1) {
    pending = id
    msg('正在更改 ' + padKey[id] + '　·　请选择另一个按键')
    mark()
    return
  }
  const first = pending
  if ([first, id].some((i) => edit.bind[i] === 4) && [first, id].some((i) => ![4, 5, 8].includes(i)))
    return msg('手机仅可换到 LB、RB 或 View，保留菜单导航键。')
  const namesFor = (i) =>
    modes.map((m, j) => m + '　' + (mapping[edit.bind[i]][j] || mapping[edit.bind[i]][0])).join('　 /　')
  ask(
    '互换 ' + padKey[first] + ' 与 ' + padKey[id] + ' 的用途？',
    '修改后，三种状态都会使用新的绑定。菜单导航不受影响。<br><br><b class="cyan">' +
      padKey[first] +
      '</b>　' +
      namesFor(id) +
      '<br><b class="cyan">' +
      padKey[id] +
      '</b>　' +
      namesFor(first),
    [
      [
        '取消',
        () => {
          pending = -1
          mark()
        },
      ],
      [
        '确认互换',
        () => {
          ;[edit.bind[first], edit.bind[id]] = [edit.bind[id], edit.bind[first]]
          pending = -1
          draw()
          msg('已互换，按 Menu 应用')
        },
      ],
    ],
  )
}
function doAction(id, dir = 1) {
  if (liveTrial) return liveTrial.command(id)
  if (dialog) {
    if (id === 'back') {
      closeDialog()
      pending = -1
      mark()
      return
    }
    if (id.startsWith('choice') || id === 'ok') {
      const fn = dialog.choices[id === 'ok' ? dialog.n : +id.slice(6)][1]
      closeDialog()
      fn()
    } else if (id === 'next' || id === 'adjustRight') {
      dialog.n = mod(dialog.n + dir, dialog.choices.length)
      qs('.mini').forEach((a, i) => a.classList.toggle('on', i === dialog.n))
    }
    return
  }
  if (id === 'back' || id === 'leaveTest') return leave()
  if (id === 'tryPhone') {
    trial = true
    pending = -1
    go('hud')
    togglePin()
    return
  }
  if (id === 'phone') {
    togglePin()
    return
  }
  if (id === 'phoneBack') return phoneNavigate('back')
  if (/^app\d+$/.test(id)) {
    openApp(+id.slice(3))
    return
  }
  if (id === 'focusPhone') {
    clearPhone()
    draw()
    return
  }
  if (layout() && sub === 'test') return
  if (id === 'home') return go('home')
  if (id === 'pad' || id === 'setting') return go('settings', id === 'pad' ? 1 : 0)
  if (id === 'film') {
    if (saved.contrast) return msg('请先在操控中关闭减少动效')
    go('film')
    return startFilm()
  }
  if (id === 'hud' || id === 'jobs') return go(id)
  if (id === 'ok') return qs('.pick')[index]?.click()
  if (id === 'next' || id === 'adjustRight') {
    if (page === 'hud') return doAction('m' + mod(mode + dir, 3))
    if (layout()) {
      index = id === 'next' ? Math.floor(index / 9) * 9 + mod((index % 9) + dir, 9) : (index + 9) % 18
      mark()
      return
    }
    if (page === 'settings' && id === 'adjustRight') return tweak(dir)
    const n = qs('.pick').length
    if (n) {
      index = mod(index + dir, n)
      draw()
    }
    return
  }
  if (/^m\d$/.test(id)) {
    clearPhone()
    mode = +id.slice(1)
    pending = -1
    draw()
    return
  }
  if (id.startsWith('tab')) return switchTab(+id.slice(3))
  if (id.startsWith('job')) {
    const j = +id.slice(3)
    if (!j) {
      mode = 0
      go('hud')
    } else msg('当前仅预览任务卡，不会开始正式任务')
    return
  }
  if (id === 'apply') return apply()
  if (id === 'reset') {
    ask('恢复本页默认值？', '本页修改将恢复到初始预览值，其他分类下的修改会保留。', [
      ['取消', () => {}],
      [
        '恢复默认',
        () => {
          if (layout()) edit.bind = [...defaults.bind]
          else for (const [id] of preferenceRows()) edit[id] = defaults[id]
          pending = -1
          draw()
        },
      ],
    ])
    return
  }
  if (id === 'vibes') {
    fromHaptic = sub
    hapticIndex = index
    sub = 'haptic'
    index = 1
    pending = -1
    draw()
    return
  }
  if (id === 'drive') return startDrive()
  if (id === 'pulse') return testFeedback()
  if (id === 'adjust') {
    sub = 'adjust'
    index = 0
    pending = -1
    draw()
    return
  }
  if (id === 'test') {
    resetTester()
    backAt = 0
    fromTest = sub
    lastIndex = index
    sub = 'test'
    pending = -1
    draw()
    return
  }
  if (id.startsWith('row')) {
    index = +id.slice(3)
    return tweak(dir)
  }
  if (id.startsWith('bind')) {
    const n = +id.slice(4)
    index = padOrder.indexOf(n)
    mark()
    return startBind(n)
  }
}
function navigate(key) {
  if (page === 'hud' && phoneState) {
    phoneNavigate(key)
    return
  }
  if (page === 'film') {
    if (['ok', 'back', 'start'].includes(key)) leave()
    return
  }
  if (dialog) {
    if (['up', 'left', 'down', 'right'].includes(key))
      return doAction('next', ['up', 'left'].includes(key) ? -1 : 1)
    return doAction(key)
  }
  if (key === 'back') return leave()
  if (layout() && sub === 'test') return
  if (page === 'hud' && trial && key === 'start') return leave()
  if (key === 'start') return doAction(page === 'settings' ? 'apply' : 'setting')
  if (page === 'settings') {
    if (key === 'prev' || key === 'following') return switchTab(tab + (key === 'prev' ? -1 : 1))
    if (key === 'view') return doAction('reset')
    if (tab === 1 && sub === 'haptic') {
      if (key === 'x') return testFeedback()
      if (key === 'y' && canDrive) return startDrive()
      if (key === 'y' || key === 'l3') return
    }
    if (key === 'l3' && tab === 1) return doAction('vibes')
    if (key === 'r3' && layout()) return doAction('tryPhone')
    if (key === 'x' && layout()) return doAction('adjust')
    if (key === 'y' && tab === 1) return doAction('test')
  }
  if (layout() && ['lt', 'rt'].includes(key)) return doAction('m' + mod(mode + (key === 'lt' ? -1 : 1), 3))
  if (page === 'hud') return
  if (key === 'up' || key === 'down') return doAction('next', key === 'up' ? -1 : 1)
  if (key === 'left' || key === 'right') return doAction('adjustRight', key === 'left' ? -1 : 1)
  if (key === 'ok') doAction('ok')
}
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-do]')
  if (!el) return
  const val = el.querySelector('.val')
  const dir =
    val && e.detail && e.clientX < val.getBoundingClientRect().left + val.getBoundingClientRect().width * 0.5
      ? -1
      : 1
  doAction(el.dataset.do, dir)
})
let lastMove = [-100, -100]
document.addEventListener('pointermove', (e) => {
  if (!e.isTrusted || Math.hypot(e.clientX - lastMove[0], e.clientY - lastMove[1]) < 3) return
  lastMove = [e.clientX, e.clientY]
  if (dialog || sub === 'test') return
  const el = e.target.closest('.pick')
  if (!el) return
  const next = qs('.pick').indexOf(el)
  if (index === next) return
  index = next
  if (layout()) mark()
  else if (page === 'home') qs('.pick').forEach((a, i) => a.classList.toggle('on', i === index))
  else draw()
})
const keys = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  Enter: 'ok',
  Space: 'ok',
  Escape: 'back',
  KeyQ: 'prev',
  KeyE: 'following',
  KeyX: 'x',
  KeyY: 'y',
  KeyV: 'l3',
  KeyR: 'view',
  KeyZ: 'lt',
  KeyC: 'rt',
  KeyS: 'start',
}
document.addEventListener('keydown', (e) => {
  if (e.altKey || e.ctrlKey || e.metaKey) return
  if (layout() && sub !== 'test' && !dialog && e.code === 'KeyT' && !e.repeat) return doAction('tryPhone')
  if (phoneState === 'peek' && ['KeyZ', 'KeyF', 'KeyT'].includes(e.code) && !e.repeat)
    return quick({ KeyZ: 5, KeyF: 2, KeyT: 11 }[e.code])
  if (e.code === 'Tab') {
    e.preventDefault()
    if (page === 'hud') {
      if (!e.repeat) phoneDown('key')
    } else navigate(e.shiftKey ? 'prev' : 'following')
    return
  }
  if (!dialog && !phoneState && ((layout() && sub !== 'test') || page === 'hud') && /^Digit[123]$/.test(e.code))
    return doAction('m' + (Number(e.code.at(-1)) - 1))
  const key = keys[e.code]
  if (!key) return
  e.preventDefault()
  if (!e.repeat || e.code.startsWith('Arrow')) navigate(key)
})
let old = [],
  held = new Set(),
  padId = '',
  lastDir = '',
  nextRepeat = 0,
  backAt = 0
const actions = [
  'ok',
  'back',
  'x',
  'y',
  'prev',
  'following',
  'lt',
  'rt',
  'view',
  'start',
  'l3',
  'r3',
  'up',
  'down',
  'left',
  'right',
]
function displayPad(values, axes) {
  const magnitude = [0, 2].map((i) => Math.hypot(axes[i], axes[i + 1]))
  const out = magnitude.map((v, i) =>
    Math.pow(Math.max(0, Math.min(1, (v - edit.dead / 100) / (1 - edit.dead / 100))), i ? edit.curve / 100 : 1),
  )
  const trig = [6, 7].map((i) => Math.max(0, (values[i] - edit.trigger / 100) / (1 - edit.trigger / 100)))
  const lit = [...values.slice(0, 16).map((v) => v > 0.5), ...out.map((v) => v > 0)]
  lit[6] = trig[0] > 0
  lit[7] = trig[1] > 0
  for (const a of qs('[data-slot],[data-wire],.bind'))
    a.classList.toggle('held', !!lit[+(a.dataset.slot ?? a.dataset.wire ?? a.dataset.do.slice(4))])
  for (const i of [0, 1])
    $('#stick' + (16 + i))?.setAttribute(
      'transform',
      'translate(' + axes[i * 2] * 12 + ' ' + axes[i * 2 + 1] * 12 + ')',
    )
  const v = $('#values')
  if (v)
    v.textContent =
      connected || testPointer >= 0
        ? 'LS　' +
          Math.round(out[0] * 100) +
          '%　　 RS　' +
          Math.round(out[1] * 100) +
          '%　　 LT　' +
          Math.round(trig[0] * 100) +
          '%　　 RT　' +
          Math.round(trig[1] * 100) +
          '%　　 按下　' +
          (padKey.filter((_, i) => lit[i]).join('  ') || '—')
        : '未检测到手柄　 /　也可用鼠标按住两侧键位试用。'
}
function poll(now) {
  requestAnimationFrame(poll)
  let pad
  try {
    if (!document.hidden && document.hasFocus())
      pad = Array.from(navigator.getGamepads() || []).find((a) => a?.connected && a.mapping === 'standard')
  } catch {}
  const id = pad ? pad.index + '@' + pad.id : ''
  const changed = id !== padId
  const values = Array.from({ length: 16 }, (_, i) => pad?.buttons[i]?.value || 0),
    axes = Array.from({ length: 4 }, (_, i) => pad?.axes[i] || 0)
  const nav = values.map((v) => v > 0.52)
  for (const [i, a] of [
    [12, -axes[1]],
    [13, axes[1]],
    [14, -axes[0]],
    [15, axes[0]],
  ])
    if (a > 0.58) nav[i] = true
  outputPad = pad || null
  if (changed) {
    if (liveTrial && padId) liveTrial.blur()
    stopFeedback()
    if (pressSource === 'pad') cancelHeld()
    padId = id
    connected = !!id
    lastDir = ''
    backAt = 0
    held = new Set(nav.flatMap((v, i) => (v ? [i] : [])))
    old = [...nav]
    if ($('#device')) $('#device').textContent = connected ? '手柄已连接' : '手柄未连接'
    resetTester()
    if (!pad && pending !== -1) {
      pending = -1
      mark()
    }
  }
  if (liveTrial) {
    liveTrial.load()
    liveTrial.sample(values, axes, now)
    old = nav
    return
  }
  if (layout() && sub === 'test') {
    const testValues = values.slice()
    if (testPointer >= 0) testValues[testPointer] = 1
    displayPad(testValues, axes)
    sampleTest(testValues, now)
  } else if (layout() && (pad || changed)) displayPad(values, axes)
  if (!pad) return
  nav.forEach((v, i) => {
    if (!v) held.delete(i)
    if (held.has(i)) nav[i] = false
  })
  const hit = nav.findIndex((v, i) => v && !old[i])
  if (page === 'hud') {
    const n = phoneBinding()
    if (nav[n] && !old[n]) phoneDown('pad')
    if (!nav[n] && old[n]) phoneUp('pad')
    if (phoneState === 'peek' && hit >= 0 && hit !== n) quick((trial ? edit : saved).bind[hit])
    if (nav[n] || old[n] || phoneState === 'peek') {
      old = nav
      return
    }
  }
  old = nav
  if (layout() && sub === 'test') {
    if (nav[9]) {
      if (!backAt) backAt = now
      else if (now - backAt >= 1000) {
        held.add(9)
        backAt = 0
        leave()
      }
    } else backAt = 0
    lastDir = ''
    return
  }
  const dir = nav.findIndex((v, i) => i >= 12 && v)
  if (dir >= 0) {
    if (lastDir !== dir) {
      nextRepeat = now + edit.delay
      lastDir = dir
    } else if (now >= nextRepeat) {
      nextRepeat = now + edit.repeat
      navigate(actions[dir])
      return
    }
  } else lastDir = ''
  if (hit >= 0) navigate(actions[hit])
}
window.addEventListener('blur', () => {
  outputPad = null
  rumbleStatus()
  resetTester()
  padId = ''
  connected = false
  backAt = 0
  old = []
  held.clear()
  lastDir = ''
  if ($('#device')) $('#device').textContent = '窗口未激活'
  if (layout()) displayPad(Array(16).fill(0), [0, 0, 0, 0])
})
window.addEventListener('focus', () => {
  if ($('#device')) $('#device').textContent = '手柄未连接'
})
window.addEventListener('keyup', (e) => {
  if (e.code === 'Tab') phoneUp('key')
})
if (location.hash === '#home') go('home')
else draw()
requestAnimationFrame(poll)
