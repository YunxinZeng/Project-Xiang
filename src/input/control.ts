import { live } from '../render/live'
import { assignPad, stopFeedback } from './rumble'
import { gestures, slots } from './classic'
import { classic } from './actions'
import { settings as s, platform, pc } from '../platform/runtime'
import { buttons, codeFor, device, layout, padFor, rebind, bindings } from './actions'
import { detectLegend } from './legend'
import { padForeground, connectedPads, padPicker, padReleaseGate } from './pads'
import { radial } from './axes'
import { focusManager } from './focus'
type Menu = ReturnType<typeof import('../ui/shell').shell>
type Options = {
  menu: Menu
  action: (k: string) => void
  fly: () => boolean
  walk: () => boolean
  speed: () => number
  look: (x: number, y: number) => void
  stop: () => void
  toast: (s: string) => void
}
export function router({ menu, action, fly, walk, speed, look, stop, toast }: Options) {
  const $ = (id: string) => document.getElementById(id)!
  const body = document.body,
    canvas = $('world'),
    zone = $('stickArea'),
    stick = $('joystick'),
    knob = stick.querySelector('b')!,
    focus = focusManager(menu, action)
  const active = new Map<string, string>(),
    owners = new Map<number, HTMLElement>()
  const held = (a: string) => {
    for (const k of active.values()) if (a === k) return true
    return false
  }
  let mx = 0,
    my = 0,
    rx = 0,
    ry = 0,
    gas = 0,
    tilt = 0,
    sprinting = false,
    move = -1,
    view = -1,
    ox = 0,
    oy = 0,
    lx = 0,
    ly = 0
  const pick = padPicker(),
    gate = padReleaseGate()
  let lastSample: ReturnType<typeof pick>
  let padId = '',
    old: number[] = [],
    revision = 0,
    needBaseline = false,
    lastDir = '',
    repeatAt = 0,
    lastTouch = -Infinity
  const padGestures = gestures((k) => {
    if (k.startsWith('-')) active.delete('hold' + k.slice(1))
    else if (['Space', 'ShiftLeft', 'KeyH'].includes(k)) press('hold' + k, k)
    else action(k)
  })
  let tabAt = -1,
    peeking = false
  const fallback = () => (platform.coarse ? 'touch' : 'keyboard')
  const cancelBinding = () => {
    const el = document.querySelector<HTMLElement>('[data-listen]')
    if (el) {
      delete el.dataset.listen
      el.querySelector('b')!.innerHTML = el.dataset.before!
      return true
    }
    return false
  }
  function reset() {
    padGestures.clear()
    tabAt = -1
    peeking = false
    stopFeedback()
    if (menu.lab.active) menu.lab.update(null, [], [], 0)
    active.clear()
    move = view = -1
    mx = my = rx = ry = gas = tilt = 0
    sprinting = false
    revision++
    old = []
    gate.arm(lastSample, s.deadzone, s.triggerDead)
    lastDir = ''
    for (const [i, el] of owners) if (el.hasPointerCapture(i)) el.releasePointerCapture(i)
    owners.clear()
    for (const e of document.querySelectorAll<HTMLElement>('#touch [data-held]')) delete e.dataset.held
    delete stick.dataset.active
    stick.style.left = stick.style.top = knob.style.transform = stick.style.rotate = ''
    stop()
  }
  function select(d: string) {
    if (device() === d && body.dataset.device) return
    reset()
    body.dataset.device = d
    if (d !== 'keyboard') menu.unlock()
    else if (menu.active && live) menu.lock()
    if (d === 'pad' && !menu.lab.active) focus.ensure()
  }
  const allowed = (d: string) =>
    s.deviceMode === 'auto' || s.deviceMode === d || (s.deviceMode === 'pad' && !padId && d !== 'pad')
  function choose(d: string) {
    if (!allowed(d)) return false
    if (
      menu.active &&
      s.deviceMode === 'auto' &&
      device() !== d &&
      s.protectInput &&
      (Math.abs(gas) > 0.05 || held('KeyW') || held('KeyS') || held('Space'))
    )
      return false
    select(d)
    return true
  }
  function sync() {
    select(
      s.deviceMode === 'auto'
        ? padId
          ? 'pad'
          : device()
        : s.deviceMode === 'pad' && !padId
          ? fallback()
          : s.deviceMode,
    )
  }
  select(s.deviceMode === 'auto' || s.deviceMode === 'pad' ? fallback() : s.deviceMode)
  window.addEventListener('controls-changed', sync)
  for (const type of ['blur', 'pagehide', 'resize', 'orientationchange', 'freeze'])
    window.addEventListener(type, reset)
  document.addEventListener('visibilitychange', reset)
  window.addEventListener('blur', () => {
    needBaseline = true
  })
  document.addEventListener('visibilitychange', () => {
    needBaseline = true
  })
  function press(source: string, a: string) {
    if (active.has(source)) return
    active.set(source, a)
    if (a === 'Space' && walk() && !fly()) action('jumpPress')
    if (
      a === 'ShiftLeft' &&
      walk() &&
      ((s.sprintToggle && source.startsWith('t')) ||
        (s.keySprintToggle && source.startsWith('k') && source !== 'kShiftRight'))
    )
      sprinting = !sprinting
    if (!/^(Key[WASDHQ]|Space|Service|ShiftLeft)$/.test(a) && !(fly() && ['camera', 'Interact'].includes(a)))
      action(a)
  }
  function bind(el: HTMLElement, code: number | string) {
    const k = (el.dataset.bind || el.dataset.padBind)!
    el.dispatchEvent(new Event('binding-change', { bubbles: true }))
    rebind(k, code)
    menu.persist()
    const style = document.querySelector<HTMLSelectElement>('[data-pref="padLayout"]')?.value
    $('bindings').innerHTML = bindings(typeof code === 'number', style)
    document
      .querySelector<HTMLElement>('[data-' + (typeof code === 'number' ? 'pad-' : '') + 'bind="' + k + '"]')
      ?.focus()
  }
  document.addEventListener(
    'click',
    (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>('[data-bind],[data-pad-bind]')
      const cancel = !!t?.dataset.listen
      cancelBinding()
      if (!t || cancel) return
      const b = t.querySelector('b')!
      t.dataset.listen = '1'
      t.dataset.before = b.innerHTML
      b.textContent = '等待输入…'
    },
    true,
  )
  const aliases: Record<string, string> = {
    ArrowUp: 'KeyW',
    ArrowDown: 'KeyS',
    ArrowLeft: 'KeyA',
    ArrowRight: 'KeyD',
    ...(codeFor('ShiftLeft') === 'ShiftLeft' ? { ShiftRight: 'ShiftLeft' } : {}),
  }
  window.addEventListener('keydown', (e) => {
    if (menu.lab.active) {
      if (e.code === 'Escape') {
        e.preventDefault()
        menu.lab.close()
      }
      return
    }
    if (menu.pcPanel.active && menu.pcPanel.keyboard(e)) {
      e.preventDefault()
      return
    }
    if (e.metaKey || e.isComposing || !e.code || e.code === 'Unidentified') return
    const pending = document.querySelector<HTMLElement>('[data-listen]')
    if (pending) {
      e.preventDefault()
      if (!e.repeat) {
        if (e.code === 'Escape' && pending.dataset.padBind) cancelBinding()
        else if (pending.dataset.bind) bind(pending, e.code)
      }
      return
    }
    if (pc && menu.active && e.code === codeFor('phone') && allowed('keyboard')) {
      e.preventDefault()
      if (!e.repeat) tabAt = performance.now()
      return
    }
    if (peeking && ['KeyZ', 'KeyF', 'KeyT'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat) action(e.code === 'KeyZ' ? 'peekPage' : e.code === 'KeyF' ? 'peekInfo' : 'peekTag')
      return
    }
    if (!choose('keyboard') && menu.active) {
      e.preventDefault()
      return
    }
    const a =
      e.altKey && e.code === 'Enter'
        ? 'Full'
        : Object.keys(layout).find((a) => codeFor(a) === e.code) || aliases[e.code]
    if ((e.altKey && a !== 'Full') || (e.ctrlKey && !e.code.startsWith('Control'))) return
    if (!menu.active) {
      if (menu.introActive() && ['Escape', 'Enter', 'Space'].includes(e.code)) {
        e.preventDefault()
        menu.skipIntro()
        return
      }
      if (
        e.code === 'Escape' ||
        a === 'Pause' ||
        (menu.page === 'M' && a === 'M') ||
        (menu.page === 'phone' && (a === 'phone' || (pc && a === 'scan')))
      ) {
        e.preventDefault()
        if (!e.repeat) {
          if (a === 'phone' || (pc && a === 'scan')) action('phone')
          else focus.back()
        }
        return
      }
      if (e.code.startsWith('Arrow')) {
        e.preventDefault()
        focus.move(e.code.slice(5).toLowerCase())
        return
      }
      if (e.code === 'Enter') {
        e.preventDefault()
        if (!e.repeat) {
          focus.ensure()
          focus.move('ok')
        }
        return
      }
      if (a === 'Full' || (menu.page === 'home' && ['M', 'P'].includes(a))) {
        e.preventDefault()
        if (!e.repeat) action(a)
      }
      return
    }
    if (!a) return
    e.preventDefault()
    if (pc && a === 'scan') {
      if (!e.repeat) action('phone')
      return
    }
    if (pc && a === 'F' && walk()) {
      if (!e.repeat) action('context')
      return
    }
    if (!e.repeat) press('k' + e.code, a)
  })
  window.addEventListener('keyup', (e) => {
    active.delete('k' + e.code)
    if (tabAt >= 0 && e.code === codeFor('phone')) {
      const peek = peeking
      tabAt = -1
      peeking = false
      if (menu.active) action(peek ? 'peekOff' : 'phone')
    }
  })
  function release(e: PointerEvent) {
    const i = e.pointerId,
      el = owners.get(i)
    if (!el) return
    owners.delete(i)
    active.delete('t' + i)
    if (!held(el.dataset.hold || '')) delete el.dataset.held
    if (move === i) {
      move = -1
      mx = my = 0
      delete stick.dataset.active
      stick.style.left = stick.style.top = knob.style.transform = stick.style.rotate = ''
    }
    if (view === i) view = -1
  }
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
    document.addEventListener(type, release, true)
  function drag(e: PointerEvent) {
    if (e.pointerId === move) {
      const r = stick.offsetWidth * 0.43,
        dx = e.clientX - ox,
        dy = e.clientY - oy
      const scale = Math.max(1, Math.hypot(dx, dy) / r)
      knob.style.transform = 'translate(' + dx / scale + 'px,' + dy / scale + 'px)'
      ;[mx, my] = radial(dx / r, dy / r, s.touchDead, s.touchCurve)
      if (!walk() && s.steering === 2) stick.style.rotate = mx * 92 + 'deg'
    } else if (e.pointerId === view) {
      look((e.clientX - lx) * s.touchSensitivity, (e.clientY - ly) * s.touchSensitivity)
      lx = e.clientX
      ly = e.clientY
    }
  }
  document.addEventListener(
    'pointerdown',
    (e) => {
      const mouse = e.pointerType === 'mouse',
        el = e.target as HTMLElement
      if (
        mouse &&
        (e as PointerEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }).sourceCapabilities
          ?.firesTouchEvents
      )
        return
      if (pc && !mouse && s.deviceMode !== 'touch' && matchMedia('(pointer:fine)').matches && menu.active)
        return
      if (!mouse) lastTouch = performance.now()
      if (!choose(mouse ? 'keyboard' : 'touch') && menu.active) {
        e.preventDefault()
        e.stopImmediatePropagation()
        return
      }
      if (!menu.active) return
      if (mouse) {
        if (el === canvas) menu.lock()
        return
      }
      const target = el.closest<HTMLElement>('[data-hold],#pedals [data-k],#stickArea,#world')
      if (!target) return
      const i = e.pointerId
      if (target === zone) {
        if (move !== -1) return
        move = i
        const rect = zone.getBoundingClientRect()
        if (!s.stickFixed) {
          ox = e.clientX
          oy = e.clientY
          stick.style.left = ox - rect.left + 'px'
          stick.style.top = oy - rect.top + 'px'
        } else {
          const b = stick.getBoundingClientRect()
          ox = b.left + b.width / 2
          oy = b.top + b.height / 2
        }
        stick.dataset.active = '1'
        drag(e)
      } else if (target === canvas) {
        if (view !== -1) return
        view = i
        lx = e.clientX
        ly = e.clientY
      }
      e.preventDefault()
      owners.set(i, target)
      try {
        target.setPointerCapture(i)
      } catch {
        /* document release also handles uncaptured pointers */
      }
      if (target.dataset.hold) {
        target.dataset.held = '1'
        press('t' + i, target.dataset.hold)
      } else if (target.dataset.k) press('t' + i, target.dataset.k)
    },
    true,
  )
  document.addEventListener('pointermove', (e) => {
    if (!menu.active) return
    if (e.pointerType === 'mouse') {
      if (performance.now() - lastTouch < 500 || !(e.movementX || e.movementY)) return
      if (device() === 'pad' && s.protectInput && s.deviceMode === 'auto' && e.target === canvas) {
        look(e.movementX * s.sensitivity, e.movementY * s.sensitivity)
        return
      }
      if (device() !== 'keyboard' && (Math.hypot(e.movementX, e.movementY) < 10 || !choose('keyboard'))) return
      if (document.pointerLockElement || e.target === canvas)
        look(e.movementX * s.sensitivity, e.movementY * s.sensitivity)
    } else drag(e)
  })
  canvas.onwheel = (e) => {
    if (menu.active && choose('keyboard')) {
      s.zoom = Math.max(0.6, Math.min(2, s.zoom + e.deltaY * 0.0008))
      menu.persist()
    }
  }
  window.addEventListener('deviceorientation', (e) => {
    if (menu.active && device() === 'touch' && s.steering === 3 && e.beta != null)
      tilt = Math.max(-1, Math.min(1, e.beta / 26))
  })
  function poll(now: number) {
    if (tabAt >= 0 && !peeking && menu.active && now - tabAt >= 280) {
      peeking = true
      action('peek')
    }
    const sample = pick(connectedPads(), s.padIndex, padId, s.padAxes)
    assignPad(sample?.pad)
    if (!sample) {
      lastSample = undefined
      if (menu.lab.active) menu.lab.update(null, [], [], 0)
      if (padId) {
        padId = ''
        delete body.dataset.legend
        cancelBinding()
        window.dispatchEvent(new Event('pad-legend'))
        old = []
        if (device() === 'pad') {
          select(fallback())
          if (padForeground()) toast('手柄已断开 · 已释放控制')
        }
      }
      return
    }
    const { id, pad, intent } = sample
    const changed = id !== padId
    const foreground = padForeground()
    if (changed) {
      padId = id
      lastSample = sample
      body.dataset.legend = detectLegend(pad)
      cancelBinding()
      window.dispatchEvent(new Event('pad-legend'))
      if (allowed('pad') && foreground) {
        if (device() === 'pad') reset()
        else if (!menu.active || !s.protectInput || (intent && !(held('KeyW') || held('KeyS')))) select('pad')
      }
    }
    if (!foreground) {
      if (!needBaseline) reset()
      needBaseline = true
      if (menu.lab.active) menu.lab.update(null, [], [], 0)
      return
    }
    if (menu.lab.active) {
      lastSample = sample
      menu.lab.update(pad, sample.axes, sample.values, now)
      return
    }
    if (device() !== 'pad' && intent && allowed('pad') && !changed) {
      const was = lastSample
      if (choose('pad')) gate.arm(was, s.deadzone, s.triggerDead)
    }
    lastSample = sample
    if (changed || needBaseline) {
      gate.arm(sample, s.deadzone, s.triggerDead)
      needBaseline = false
      old = []
      return
    }
    if (device() !== 'pad') return
    const { values, axes } = gate.filter(sample, s.deadzone, s.triggerDead)
    const edge = (i: number) => values[i] > 0.52 && !(old[i] > 0.52)
    const hit = values.findIndex((_, i) => edge(i))
    const version = revision
    const pending = document.querySelector<HTMLElement>('[data-listen]')
    if (pending) {
      if (hit === 16 || hit > 31) {
        cancelBinding()
        toast('请使用手柄上的游戏按键')
        old = values
        return
      }
      if (hit >= 0) {
        if (pending.dataset.padBind) bind(pending, hit)
        else cancelBinding()
      }
      old = values
      return
    }
    const [x, y] = radial(axes[0], axes[1], s.deadzone)
    ;[rx, ry] = radial(axes[2], axes[3], s.deadzone, s.axisCurve)
    if (menu.page === 'gamepad') {
      for (const el of document.querySelectorAll<HTMLElement>('#padLive [data-button]')) {
        const value = values[Number(el.dataset.button)] || 0
        el.classList.toggle('lit', value > 0.34)
      }
    }
    if (menu.active) {
      mx = x
      my = y
      const trigger = (k: string) =>
        Math.max(0, ((values[padFor(k)] || 0) - s.triggerDead) / (1 - s.triggerDead))
      gas = trigger('KeyW') - trigger('KeyS')
      if (classic()) {
        padGestures.update(
          slots(s.classicBinds).map((i) => values[i] || 0),
          now,
          walk(),
          speed(),
        )
        if (version === revision) old = values
        return
      }
      for (const key in buttons) {
        if (key === 'KeyW' || key === 'KeyS') continue
        const i = padFor(key)
        if (edge(i)) press('p' + i, key)
        if (!(values[i] > 0.52)) active.delete('p' + i)
        if (!menu.active || version !== revision) break
      }
    } else {
      if (menu.pcPanel.active) {
        menu.pcPanel.input(values, axes, old, now)
        if (version === revision) old = values
        return
      }
      focus.ensure()
      const wheel = document.querySelectorAll<HTMLButtonElement>('.toolRing [data-quick]')
      if (wheel.length && Math.hypot(x, y) > 0.55) {
        const sector =
          (Math.round((Math.atan2(x, -y) * wheel.length) / (Math.PI * 2)) + wheel.length) % wheel.length
        if (document.activeElement !== wheel[sector]) wheel[sector].focus({ preventScroll: true })
      }
      const dir =
        values[12] > 0.5 || y < -0.5
          ? 'up'
          : values[13] > 0.5 || y > 0.5
            ? 'down'
            : values[14] > 0.5 || x < -0.5
              ? 'left'
              : values[15] > 0.5 || x > 0.5
                ? 'right'
                : ''
      if (menu.page === 'home' && menu.introActive() && [0, 1, 9].some(edge)) menu.skipIntro()
      else if (edge(1)) focus.back()
      else if (edge(0)) focus.move('ok')
      else if (menu.page === 'M' && edge(padFor('M'))) focus.back()
      else if (edge(9) || (menu.page === 'phone' && edge(padFor('phone')))) action('Pause')
      else if (edge(4) || edge(5)) focus.move(edge(4) ? 'prev' : 'next')
      else if (menu.page !== 'M' && (edge(6) || edge(7))) focus.scrollPage(edge(6) ? -1 : 1)
      else if (dir && (!wheel.length || Math.hypot(x, y) <= 0.55) && (dir !== lastDir || now >= repeatAt)) {
        focus.move(dir)
        repeatAt = now + (lastDir === dir ? s.repeatMs : s.repeatDelay)
      }
      lastDir = dir
    }
    if (version === revision) old = values
  }
  if (live) window.addEventListener('xiang-pad-edge', () => poll(performance.now()))
  function read(dt: number) {
    if (device() === 'pad' && !menu.active && !menu.lab.active) {
      if (menu.page === 'M')
        window.dispatchEvent(
          new CustomEvent('atlas-input', {
            detail: [rx * dt * 470, ry * dt * 470, ((old[7] || 0) - (old[6] || 0)) * dt * 1.8],
          }),
        )
      else if (menu.page === 'phone' && document.querySelector('#phone .viewfinder'))
        look(rx * dt * 530, ry * dt * 480)
      else if (ry)
        for (const node of focus.root().querySelectorAll<HTMLElement>('.settings,.phoneBody,.rail'))
          if (node.scrollHeight > node.clientHeight) {
            node.scrollTop += ry * dt * 480
            break
          }
    }
    const n = (k: string) => Number(held(k)),
      clip = (v: number) => Math.max(-1, Math.min(1, v))
    const foot = walk() || fly()
    const throttle = clip(n('KeyW') - n('KeyS') + (foot ? -my : gas))
    const turn = clip(n('KeyD') - n('KeyA') + (!foot && device() === 'touch' && s.steering === 3 ? tilt : mx))
    return {
      throttle,
      turn,
      rx,
      ry,
      brake: held('Space'),
      service: !foot && held('Service'),
      sprint:
        sprinting ||
        (held('ShiftLeft') &&
          !(s.sprintToggle && device() === 'touch') &&
          !(device() === 'keyboard' && s.keySprintToggle && active.get('kShiftRight') !== 'ShiftLeft')) ||
        (s.sprintAuto && device() === 'touch' && my < -0.92),
    }
  }
  return {
    read,
    held,
    poll,
    reset,
    get looking() {
      return view !== -1
    },
  }
}
