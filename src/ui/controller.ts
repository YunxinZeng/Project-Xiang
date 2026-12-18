import { settings as s, defaults } from '../platform/runtime'
import { actions, defaultSlots, slots, validSlots } from '../input/classic'
import { buttonName } from '../input/legend'
import { legend } from '../input/actions'
import { desktop } from '../packs/runtime'
import { feedbackStatus, sampleFeedback, stopFeedback, patterns, strength, type Channel } from '../input/rumble'
import art from './controller.svg?raw'
import css from './controller.css?inline'
import cover from './pc-cover.jpg'
const order = [6, 4, 8, 16, 10, 12, 14, 15, 13, 7, 5, 9, 3, 2, 1, 0, 17, 11]
const modes = ['驾驶', '步行', '骑行']
const keys = [
  'A',
  'B',
  'X',
  'Y',
  'LB',
  'RB',
  'LT',
  'RT',
  'View',
  'Menu',
  'L3',
  'R3',
  '↑',
  '↓',
  '←',
  '→',
  'LS',
  'RS',
]
const tabs = [
  ['controls', '操控'],
  ['gamepad', '手柄'],
  ['keyboard', '键鼠'],
  ['camera', '镜头'],
  ['graphics', '画面'],
  ...(desktop ? [['rtx', 'RTX 图形']] : []),
  ['audio', '声音'],
]
type Row = [keyof typeof s, string, string, string[]?, number?, number?, number?]
const tune: Row[] = [
  [
    'classic',
    '手柄方案',
    '保留旧版自定义映射。切回星城布局后，菜单导航固定，驾驶、骑行与步行共用一套按键。',
    ['旧版自定义', '星城布局'],
  ],
  ['deadzone', '摇杆死区', '小于这个半径的摇杆偏移不会触发转向或观察。', undefined, 0.05, 0.45, 0.01],
  ['triggerDead', '扳机死区', '将 LT 与 RT 超过阈值的行程重新映射到 0 至 100%。', undefined, 0, 0.45, 0.01],
  ['padSensitivity', '观察灵敏度', '调整右摇杆观察速度。', undefined, 0.15, 3, 0.05],
  ['axisCurve', '观察曲线', '数值越大，摇杆中心的镜头移动越细腻。', undefined, 0.65, 2, 0.05],
  ['repeatDelay', '导航延迟', '按住方向键后开始连续移动的等待时间。', undefined, 200, 700, 20],
  ['repeatMs', '连续移动间隔', '减小间隔可快速浏览长列表。', undefined, 70, 240, 5],
  ['protectInput', '持续输入保护', '接入空闲手柄和鼠标环视不会中断油门。失焦和断开时释放控制。', ['关', '开']],
]
const haptics: Row[] = [
  ['rumble', '手柄震动', '关闭后停止震动。试震使用本页草稿，应用后用于游戏。', ['关', '开']],
  ['strength', '整体强度', '依次体验路面接缝、制动、碰撞和星笺确认。不同连接方式的手感可能不同。'],
  ['road', '路面与接缝', '由四轮路面高差触发。平整路面无持续震动。'],
  ['braking', '制动与侧滑', '急刹和侧滑时产生短促的高频反馈，停车后释放。'],
  ['impact', '碰撞冲击', '撞击时优先触发低频马达，按撞击强度变化。'],
  ['shift', '换挡', '汽车升挡时的短振，骑共享电动车时关闭。'],
  ['interact', '手机与互动', '打开星笺、标记地点、解锁和交付时给予短振确认。'],
  ['bikeScale', '骑行强度', '额外缩放共享电动车的路面、制动和碰撞反馈。'],
]
const cam: Row[] = [
  [
    'recenter',
    '镜头回正',
    '仅行驶时回正会保留停车和低速环视角度，速度超过 12 km/h 后开始等待。',
    ['moving', 'manual', 'always'],
  ],
  ['recenterDelay', '回正等待', '最后一次环视后等待的秒数。仅手动模式下不会自动回正。', undefined, 0, 6, 0.5],
  [
    'cameraCar',
    '驾驶视角',
    '驾驶时按十字键右切换，R3 回正，按住 R3 后视。',
    ['近景', '中景', '远景', '驾驶舱'],
  ],
  ['cameraBike', '骑行视角', '单独保存电动车的镜头距离。', ['近景', '中景', '远景']],
  ['cameraWalk', '步行视角', '步行时按 R3 或 Q 切换人称。', ['第三人称', '第一人称']],
  ['zoom', '镜头距离', '接近建筑时镜头会自动避让。', undefined, 0.6, 2, 0.05],
  ['invertY', '反转垂直观察', '键鼠和手柄使用相同观察方向。', ['关', '开']],
  ['intro', '播放入场动画', '控制下一次进入游戏时是否播放黄兴中路片头。', ['关', '开']],
]
const key = (k: string) => '<b class="k ' + (/^[ABXY]$/.test(k) ? 'circle' : '') + '">' + k + '</b>'
const btn = (id: string, text: string, style = 'action') =>
  '<button data-do="' + id + '" class="' + style + '">' + text + '</button>'
const hint = (id: string, k: string, t: string) => btn(id, key(k) + t, 'keyhelp')
const wrap = (n: number, count: number) => (n + count) % count
const prefs = [...tune, ...cam, ...haptics].map((r) => r[0])
export function controllerPanel(open: (s: string) => void, persist: () => void, lab: () => void) {
  const root = document.createElement('div')
  root.id = 'padStudio'
  root.hidden = true
  const shadow = root.attachShadow({ mode: 'open' })
  shadow.innerHTML =
    '<style>' +
    css +
    '</style><div id="stage"><main id="screen"></main><div id="modal"></div><div id="toast" role="status"></div></div>'
  document.body.append(root)
  const el = (id: string) => shadow.getElementById(id)!
  const active = () => !root.hidden
  function size() {
    el('stage').style.transform =
      'translate(-50%,-50%) scale(' + Math.min(innerWidth / 1600, innerHeight / 900) + ')'
  }
  window.addEventListener('resize', size)
  let draft = structuredClone(s),
    map = slots(s.classicBinds),
    mode = 0,
    index = 1,
    pending = -1,
    tab = 1,
    area = 'layout',
    message = 0,
    repeat = 0,
    last = -1,
    testing = false
  let prompt: { items: [string, () => void][]; choice: number } | undefined
  const rows = () => (area === 'haptic' ? haptics : area === 'cam' ? cam : tune)
  const dirty = () => prefs.some((k) => draft[k] !== s[k]) || map.join() !== slots(s.classicBinds).join()
  const glyph = (n: number) => (n >= 16 || legend() === 'xbox' ? keys[n] : buttonName(n, legend()))
  const label = (i: number, m = mode) => actions[i][m] ?? actions[i][0]
  function note(text: string) {
    clearTimeout(message)
    el('toast').textContent = text
    el('toast').className = 'show'
    message = window.setTimeout(() => (el('toast').className = ''), 1900)
  }
  function stop() {
    stopFeedback()
    testing = false
    shadow
      .querySelector('#timeline')
      ?.getAnimations()
      .forEach((a) => a.cancel())
  }
  function save() {
    for (const k of prefs) Reflect.set(s, k, draft[k])
    s.classicBinds = Object.fromEntries(defaultSlots.map((k, i) => [k, map[i]]))
    persist()
    window.dispatchEvent(new Event('controls-changed'))
  }
  function reset() {
    draft = structuredClone(s)
    map = slots(s.classicBinds)
  }
  function closePopup() {
    prompt = undefined
    el('modal').replaceChildren()
    pending = -1
  }
  function ask(title: string, desc: string, items: [string, () => void][]) {
    stop()
    prompt = { items, choice: 0 }
    el('modal').innerHTML =
      '<div class="panel"><section class="box" role="dialog"><span class="sub">数字长沙　/　设置</span><h1>' +
      title +
      '</h1><p>' +
      desc +
      '</p><div class="actions">' +
      items.map(([t], i) => btn('answer' + i, t, 'mini ' + (i ? '' : 'on'))).join('') +
      '</div></section></div>'
  }
  function leave(to: string) {
    if (!dirty()) return open(to)
    ask('应用当前修改？', '未保存的手柄、震动与镜头修改将一起处理。', [
      ['继续调整', draw],
      ['放弃', () => open(to)],
      [
        '应用并离开',
        () => {
          save()
          open(to)
        },
      ],
    ])
  }
  function bind(n: number) {
    if (n >= 16 || [6, 7, 9, 10, 11].includes(n)) return note('此键保留模拟输入、暂停或双摇杆组合功能。')
    if (pending === n) {
      pending = -1
      draw()
      return
    }
    if (pending < 0) {
      pending = n
      draw()
      return
    }
    const first = pending,
      a = map.indexOf(first),
      b = map.indexOf(n),
      next = [...map]
    next[a] = n
    next[b] = first
    if (!validSlots(next)) return note('手机可绑定 LB、RB 或 View，以保留应用内导航。')
    ask(
      '互换 ' + glyph(first) + ' 和 ' + glyph(n) + '？',
      modes
        .map((m, i) => m + '　' + glyph(first) + ' ' + label(b, i) + '　/　' + glyph(n) + ' ' + label(a, i))
        .join('<br>'),
      [
        ['取消', draw],
        [
          '确认互换',
          () => {
            draft.classic = true
            map = next
            draw()
          },
        ],
      ],
    )
  }
  function diagram() {
    const n = order[index],
      a = n < 16 ? map.indexOf(n) : n
    const line =
      pending >= 0
        ? '已选 ' + glyph(pending) + '　 /　再选一个按键互换，B 取消。'
        : !draft.classic
          ? '当前使用旧版自定义方案。此处预览星城布局，按 X 切换方案。'
          : a === 4
            ? '星笺手机　 /　' + glyph(n) + ' · Tab　轻点固定打开，按住 0.28 秒速览，松开收起。'
            : a === 1 && mode !== 1
              ? '停稳后按住 0.45 秒。提前松开或车辆移动即取消。'
              : glyph(n) + '　' + label(a) + '　 /　选择两个按键互换。菜单导航保持不变。'
    return (
      '<div class="flex between padhead"><div class="modes">' +
      key('LT') +
      modes.map((m, i) => btn('mode' + i, m, mode === i ? 'active' : '')).join('') +
      key('RT') +
      '</div><div class="actions">' +
      btn('haptic', key('L3') + ' 震动反馈') +
      btn('params', key('X') + ' 参数调整') +
      btn('test', key('Y') + ' 输入测试') +
      '</div></div><div class="padview">' +
      art +
      order
        .map(
          (id, i) =>
            '<button style="top:' +
            (8 + (i % 9) * 57) +
            'px;' +
            (i < 9 ? 'left' : 'right') +
            ':0" data-do="bind' +
            id +
            '" class="bind ' +
            (i >= 9 ? 'right ' : '') +
            (i === index ? 'on' : '') +
            '">' +
            key(glyph(id)) +
            '<span>' +
            label(id < 16 ? map.indexOf(id) : id) +
            '</span></button>',
        )
        .join('') +
      '<div class="chord">' +
      key('L3') +
      ' + ' +
      key('R3') +
      '　拍照模式</div></div><div class="strip"><span class="slash red"></span><span>' +
      line +
      '</span><span class="stat">' +
      btn('advanced', '设备与校准 ↗') +
      '</span></div>'
    )
  }
  function seq(): Channel[] {
    return index < 2
      ? ['road', 'braking', 'impact', 'interact']
      : index === 7
        ? ['road']
        : [haptics[index][0] as Channel]
  }
  function waveform() {
    const list = seq().flatMap((k, i) =>
      patterns[k].map(([t, len, a, b]) => {
        const gain = strength(k, draft, index === 7 || mode === 2)
        return [t + i * 505, len, a * gain, b * gain]
      }),
    )
    const end = list.at(-1)!,
      duration = end[0] + end[1] + 60
    const lines = (m: number, y: number, c: string) =>
      Array.from({ length: 90 }, (_, i) => {
        const t = (duration * (i + 0.5)) / 90,
          amp = list.find(([at, len]) => t >= at && t < at + len)?.[m] ?? 0,
          h = Math.max(1, amp * 43)
        return (
          '<path stroke="' +
          c +
          '" opacity="' +
          (amp ? 1 : 0.27) +
          '" d="M' +
          (i * 5 + 2) +
          ' ' +
          (y - h) +
          'v' +
          h * 2 +
          '"/>'
        )
      }).join('')
    return (
      '<div class="hapticScope"><div class="flex between"><b class="cyan">低频马达</b><span>' +
      duration +
      ' ms</span></div><div class="vibes"><svg viewBox="0 0 450 166" stroke-width="3">' +
      lines(2, 40, '#61f6ed') +
      lines(3, 124, '#ff5869') +
      '</svg><i id="timeline" data-time="' +
      duration +
      '"></i></div><div class="between flex"><b class="red">高频马达</b><span class="mono">输出预览</span></div></div>'
    )
  }
  function rowText([id, , , choices, min = 0, max = 100]: Row) {
    const v = draft[id]
    if (choices)
      return id === 'recenter'
        ? ['仅行驶时', '仅手动', '总是自动'][choices.indexOf(String(v))]
        : choices[Number(v)]
    const t =
      id === 'recenterDelay'
        ? v + ' s'
        : id === 'axisCurve'
          ? Number(v).toFixed(2) + '×'
          : id === 'repeatDelay' || id === 'repeatMs'
            ? v + ' ms'
            : Math.round(Number(v) * (max <= 3 ? 100 : 1)) + '%'
    return (
      '<span class="scale"><i style="width:' +
      ((Number(v) - min) * 100) / (max - min) +
      '%"></i></span><output>' +
      t +
      '</output>'
    )
  }
  function panel() {
    const h = area === 'haptic',
      r = rows()[index]
    return (
      '<div class="columns"><div class="list"><h2>' +
      (h ? '手柄震动　/　' + modes[mode] : area === 'cam' ? '镜头行为' : '手柄参数') +
      '</h2>' +
      rows()
        .map((row, i) =>
          btn(
            'row' + i,
            '<span>' + row[1] + '</span><span class="val">' + rowText(row) + '</span>',
            'row ' + (i === index ? 'on' : ''),
          ),
        )
        .join('') +
      '</div><aside class="detail">' +
      (h ? waveform() : '<div class="scope"><img src="' + cover + '"></div>') +
      '<h2>' +
      r[1] +
      '</h2><p>' +
      r[2] +
      '</p>' +
      (h
        ? '<div class="flex between try">' +
          btn('pulse', key('X') + ' 试震 / 停止') +
          '<span class="cyan">' +
          feedbackStatus() +
          '</span></div><p class="note">波形表示请求强度。退出、切换设备或关闭震动时立即停震。</p>'
        : area === 'params'
          ? btn('advanced', '设备、图标与轴校准 ↗')
          : '') +
      '</aside></div>'
    )
  }
  function draw() {
    stop()
    const layout = area === 'layout'
    el('screen').innerHTML =
      '<section class="inner page"><div class="topline"><div class="flex">' +
      btn('back', '‹　设置', 'back') +
      '<span class="part">数字长沙　 /　PC</span></div><div class="device"><i class="dot"></i>' +
      feedbackStatus() +
      '<span class="slash"></span>' +
      (draft.classic ? '星城布局' : '旧版自定义') +
      '</div></div><nav class="tabs">' +
      key('LB') +
      tabs.map(([id, t], i) => btn('tab' + id, t, tab === i ? 'active' : '')).join('') +
      key('RB') +
      '</nav>' +
      (layout ? diagram() : panel()) +
      '<footer class="bar"><div class="hints">' +
      hint('down', '↑ ↓', '选择') +
      hint('ok', layout ? 'A' : '← →', layout ? '重新绑定' : '调整') +
      '</div><div class="hints">' +
      hint('reset', 'View', '恢复本页') +
      hint('apply', 'Menu', dirty() ? '应用修改 *' : '应用') +
      hint('back', 'B', '返回') +
      '</div></footer></section>'
    if (layout)
      shadow
        .querySelectorAll('[data-wire="' + order[index] + '"],[data-slot="' + order[index] + '"]')
        .forEach((n) => n.classList.add('on'))
  }
  function change(dir: number) {
    const [id, , , options, min = 0, max = 100, step = 5] = rows()[index],
      v = draft[id]
    const next = options
      ? typeof v === 'boolean'
        ? !v
        : typeof v === 'number'
          ? wrap(v + dir, options.length)
          : options[wrap(options.indexOf(String(v)) + dir, options.length)]
      : Math.max(min, Math.min(max, Math.round((Number(v) + dir * step) * 100) / 100))
    Reflect.set(draft, id, next)
    draw()
  }
  function command(id: string, dir = 1) {
    if (prompt) {
      if (id === 'back') {
        closePopup()
        draw()
        return
      }
      if (id.startsWith('answer') || id === 'ok') {
        const cb = prompt.items[id === 'ok' ? prompt.choice : +id.slice(6)][1]
        closePopup()
        cb()
        return
      }
      if (['left', 'right', 'up', 'down'].includes(id)) {
        const n = (prompt.choice = wrap(
          prompt.choice + (['up', 'left'].includes(id) ? -1 : 1),
          prompt.items.length,
        ))
        shadow.querySelectorAll('.mini').forEach((a, i) => a.classList.toggle('on', i === n))
      }
      return
    }
    const layout = area === 'layout'
    if (id === 'back') {
      if (pending >= 0) pending = -1
      else if (area === 'params' || area === 'haptic') {
        area = 'layout'
        index = 1
      } else return leave('home')
    } else if (id === 'advanced') return leave('padAdvanced')
    else if (id === 'test') {
      stop()
      lab()
      return
    } else if (id === 'pulse' || (id === 'params' && area === 'haptic')) {
      if (testing) {
        stop()
        return
      }
      if (!draft.rumble || !seq().some((k) => strength(k, draft, index === 7 || mode === 2)))
        return note('请先开启震动并提高强度')
      sampleFeedback(draft, seq(), index === 7 || mode === 2)
      const line = el('timeline')
      testing = true
      const animation = line.animate([{ left: '0%' }, { left: '100%' }], {
        duration: Number(line.dataset.time),
      })
      animation.onfinish = () => {
        testing = false
      }
      return
    } else if (tab === 1 && (id === 'params' || id === 'haptic')) {
      area = id
      index = area === 'haptic' ? 1 : 0
      pending = -1
    } else if (id === 'apply') {
      pending = -1
      save()
      note('设置已应用')
    } else if (id === 'reset')
      return ask('恢复本页默认值？', '按 Menu 应用后保存到本机。', [
        ['取消', draw],
        [
          '恢复默认',
          () => {
            if (layout) {
              map = slots({})
              draft.classic = true
            } else for (const [k] of rows()) Reflect.set(draft, k, defaults[k])
            draw()
          },
        ],
      ])
    else if (id.startsWith('tab') || id === 'prev' || id === 'next') {
      const next = id.startsWith('tab')
        ? tabs.findIndex((t) => t[0] === id.slice(3))
        : wrap(tab + (id === 'next' ? 1 : -1), tabs.length)
      if (next !== 1 && next !== 3) return leave(tabs[next][0])
      area = next === 1 ? 'layout' : 'cam'
      tab = next
      index = tab === 1 ? 1 : 0
      pending = -1
    } else if (layout && (id.startsWith('mode') || id === 'lt' || id === 'rt')) {
      mode = id.startsWith('mode') ? +id.slice(4) : wrap(mode + (id === 'rt' ? 1 : -1), 3)
      pending = -1
    } else if (id === 'up' || id === 'down') {
      const step = id === 'up' ? -1 : 1
      index = layout
        ? Math.floor(index / 9) * 9 + wrap((index % 9) + step, 9)
        : wrap(index + step, rows().length)
    } else if (id === 'left' || id === 'right') {
      if (!layout) return change(id === 'left' ? -1 : 1)
      index = (index + 9) % 18
    } else if (id.startsWith('row')) {
      index = +id.slice(3)
      return change(dir)
    } else if (id.startsWith('bind')) {
      index = order.indexOf(+id.slice(4))
      return bind(order[index])
    } else if (id === 'ok') return layout ? bind(order[index]) : change(1)
    else return
    draw()
  }
  shadow.addEventListener('click', (e) => {
    const b = (e.target as Element).closest<HTMLElement>('[data-do]')
    if (!b) return
    const rect = b.querySelector('.val')?.getBoundingClientRect()
    command(b.dataset.do!, rect && (e as MouseEvent).clientX < rect.left + rect.width / 2 ? -1 : 1)
  })
  shadow.addEventListener('pointermove', (e) => {
    if (prompt) return
    const b = (e.target as Element).closest<HTMLElement>('.row,.bind')
    const id = b?.dataset.do
    if (!id) return
    const next = id.startsWith('bind') ? order.indexOf(+id.slice(4)) : +id.slice(3)
    if (index !== next) {
      index = next
      draw()
    }
  })
  window.addEventListener('pad-legend', () => {
    if (active() && !prompt) draw()
  })
  document.addEventListener('rumble-error', () => {
    if (active()) note('当前手柄未能执行试震')
  })
  return {
    get active() {
      return active()
    },
    show(camera: boolean) {
      reset()
      closePopup()
      root.hidden = false
      size()
      tab = camera ? 3 : 1
      area = camera ? 'cam' : 'layout'
      index = camera ? 0 : 1
      last = -1
      mode = document.body.classList.contains('rental') ? 2 : document.body.dataset.movement === 'walk' ? 1 : 0
      draw()
    },
    hide() {
      if (active()) {
        stop()
        root.hidden = true
        closePopup()
      }
    },
    keyboard(e: KeyboardEvent) {
      const id =
        (
          {
            KeyQ: 'prev',
            KeyE: 'next',
            KeyZ: 'lt',
            KeyC: 'rt',
            KeyX: 'params',
            KeyY: 'test',
            KeyV: 'haptic',
            Escape: 'back',
            Enter: 'ok',
            Space: 'ok',
            KeyS: 'apply',
            KeyR: 'reset',
            Digit1: 'mode0',
            Digit2: 'mode1',
            Digit3: 'mode2',
          } as Record<string, string>
        )[e.code] ?? (e.code.startsWith('Arrow') ? e.code.slice(5).toLowerCase() : '')
      if (id && (!e.repeat || e.code.startsWith('Arrow'))) command(id)
      return true
    },
    input(v: number[], axes: number[], old: number[], now: number) {
      const list = [
        'ok',
        'back',
        'params',
        'test',
        'prev',
        'next',
        'lt',
        'rt',
        'reset',
        'apply',
        'haptic',
        'advanced',
        'up',
        'down',
        'left',
        'right',
      ]
      const held = [...v]
      for (const [i, a] of [
        [12, -axes[1]],
        [13, axes[1]],
        [14, -axes[0]],
        [15, axes[0]],
      ])
        if (a > 0.58) held[i] = 1
      const hit = held.findIndex((x, i) => i < 12 && x > 0.52 && !(old[i] > 0.52))
      if (hit >= 0) {
        command(list[hit])
        return
      }
      const pos = held.findIndex((x, i) => i >= 12 && i < 16 && x > 0.52)
      if (pos >= 0 && (pos !== last || now >= repeat)) {
        repeat = now + (last === pos ? s.repeatMs : s.repeatDelay)
        command(list[pos])
      }
      last = pos
    },
  }
}
