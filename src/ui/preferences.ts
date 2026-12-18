import { live } from '../render/live'
import { desktop } from '../packs/runtime'
import { connectedPads } from '../input/pads'
import { settings as s, defaults, tablet, pc } from '../platform/runtime'
import { bindings, device, padGlyph, legend, buttons as buttonsByAction, padFor } from '../input/actions'
type Key = keyof typeof s
type Row = [Key, string, number?, number?, number?]
const pages: Record<string, Row[]> = {
  controls: [
    ['deviceMode', '输入设备'],
    ['zoom', '镜头距离', 0.6, 2, 0.05],
    ['smoothing', '镜头平滑 · 秒', 0, 0.28, 0.01],
    ['invertX', '反转水平'],
    ['invertY', '反转垂直'],
    ['dynamic', '动态分辨率'],
    ['hints', '操作提示'],
    ...(pc
      ? ([
          ['protectInput', '持续输入保护'],
          ['intro', '播放入场动画'],
        ] as Row[])
      : []),
  ],
  keyboard: [
    ['sensitivity', '鼠标灵敏度', 0.15, 3, 0.05],
    ['capture', '自动捕获鼠标'],
    ['keySprintToggle', '点按切换冲刺'],
  ],
  gamepad: [
    ['padIndex', '当前手柄'],
    ['padLayout', '图标布局'],
    ['deadzone', '摇杆死区', 0.05, 0.45, 0.01],
    ['triggerDead', '扳机死区', 0, 0.45, 0.01],
    ['padSensitivity', '观察灵敏度', 0.15, 3, 0.05],
    ['axisCurve', '观察曲线', 0.65, 2, 0.05],
    ['repeatDelay', '导航延迟 · ms', 200, 700, 20],
    ['repeatMs', '重复间隔 · ms', 70, 240, 5],
    ['padAxes', '移动与观察轴'],
  ],
  touch: [
    ['touchLayout', '屏幕布局'],
    ['stickFixed', '使用固定摇杆'],
    ['steering', '驾驶转向'],
    ['handed', '左手油门'],
    ['hotX', '热区横向位置 %', 0, 34, 1],
    ['hotY', '热区底部偏移 %', 0, 25, 1],
    ['hotWidth', '热区宽度 %', 20, 65, 1],
    ['hotHeight', '热区高度 %', 24, 75, 1],
    ['joySize', '摇杆尺寸', 0.65, 1.5, 0.05],
    ['touchDead', '摇杆死区', 0, 0.4, 0.01],
    ['touchCurve', '移动响应曲线', 0.5, 2, 0.05],
    ['touchSensitivity', '观察灵敏度', 0.15, 3, 0.05],
    ['sprintToggle', '点按锁定冲刺'],
    ['sprintAuto', '上推自动奔跑'],
    ['padSize', '按钮尺寸', 0.75, 1.35, 0.05],
    ['padAlpha', '操作层不透明度', 0.3, 1, 0.05],
    ['inset', '左右边距 %', 1, 12, 1],
    ['bottom', '下边距 %', 1, 12, 1],
    ['buttonPos', '按钮位置'],
  ],
  about: [],
  access: [
    ['hints', '操作提示'],
    ...(pc
      ? ([
          ['protectInput', '持续输入保护'],
          ['intro', '播放入场动画'],
        ] as Row[])
      : []),
    ['invertX', '反转水平'],
    ['invertY', '反转垂直'],
  ],
}
if (live) pages.controls = pages.controls.filter(([key]) => key !== 'dynamic')
const choices: Partial<Record<Key, string[][]>> = {
  deviceMode: [
    ['auto', '自动切换'],
    ['keyboard', '锁定键鼠'],
    ['pad', '锁定手柄'],
    ['touch', '锁定触控'],
  ],
  padLayout: [
    ['auto', '自动 · 标准布局用 Xbox'],
    ['numbers', '原始键序 · 校准用'],
    ['xbox', 'Xbox'],
    ['ps', 'PlayStation'],
    ['switch', 'Nintendo'],
  ],
  steering: [
    ['0', '左右按键'],
    ['1', '摇杆'],
    ['2', '方向盘'],
    ['3', '倾斜'],
  ],
  touchLayout: [
    ['auto', '自动'],
    ['phone', '手机'],
    ['tablet', '平板'],
  ],
}
const tabs = [
  ['controls', '游戏'],
  ['keyboard', '键鼠'],
  ['gamepad', '手柄'],
  ...(pc ? [['camera', '镜头']] : [['touch', '触控']]),
  ['graphics', '画面'],
  ...(desktop
    ? [
        ['packs', '视觉资源'],
        ['rtx', 'RTX 图形'],
      ]
    : []),
  ['audio', '声音'],
  ['access', '界面'],
  ['saves', '存档'],
  ['about', '关于'],
]
export const sidebar = (key: string) =>
  '<aside>' +
  tabs
    .map(
      ([a, n]) =>
        '<button data-tab data-shell="' +
        a +
        '" ' +
        (key === a ? 'aria-current="page"' : '') +
        '>' +
        n +
        '</button>',
    )
    .join('') +
  '</aside>'
const buttons = () => document.querySelectorAll<HTMLButtonElement>('#pedals button')
const id = (b: HTMLElement) => b.id || b.dataset.hold || b.dataset.k!
export function syncLayout() {
  const css = document.documentElement.style
  const body = document.body
  body.dataset.form = s.touchLayout === 'auto' ? (tablet ? 'tablet' : 'phone') : s.touchLayout
  body.dataset.fixed = String(s.stickFixed)
  for (const k of ['hotX', 'hotY', 'hotWidth', 'hotHeight'] as const) css.setProperty('--' + k, s[k] + '%')
  css.setProperty('--joySize', String(s.joySize))
  for (const el of buttons()) {
    const p = s.buttonPos[id(el)]
    if (!p) {
      el.removeAttribute('style')
      continue
    }
    el.style.left = 'clamp(var(--u),' + p[0] + '%,100% - var(--u))'
    el.style.top = 'clamp(var(--u),' + p[1] + '%,100% - var(--u))'
    el.style.right = el.style.bottom = 'auto'
    el.style.transform = 'translate(-50%,-50%)'
  }
}
export function preferences(
  main: HTMLElement,
  open: (k: string) => void,
  persist: () => void,
  toast: (s: string) => void,
) {
  let draft = structuredClone(s),
    page = ''
  function row([k, n, min, max, step]: Row) {
    const v = draft[k]
    if (k === 'buttonPos') return '<button id="editLayout">拖动编辑按钮位置　↗</button>'
    if (k === 'padAxes')
      return draft.padAxes
        .map(
          (a, i) =>
            '<label class="row">' +
            ['移动 X', '移动 Y', '观察 X', '观察 Y'][i] +
            '<input data-axis="' +
            i +
            '" type="range" min="0" max="11" value="' +
            a +
            '"><output>' +
            a +
            '</output></label>',
        )
        .join('')
    const opts = choices[k]
    const field = opts
      ? '<select data-pref="' +
        k +
        '">' +
        opts
          .map(
            ([id, title]) =>
              '<option value="' + id + '" ' + (id === String(v) ? 'selected' : '') + '>' + title + '</option>',
          )
          .join('') +
        '</select>'
      : typeof v === 'boolean'
        ? '<input data-pref="' + k + '" type="checkbox" ' + (v ? 'checked' : '') + '>'
        : '<input data-pref="' +
          k +
          '" type="range" min="' +
          min +
          '" max="' +
          max +
          '" step="' +
          step +
          '" value="' +
          v +
          '"><output>' +
          v +
          '</output>'
    return '<label class="row">' + n + field + '</label>'
  }
  function padHelp() {
    const style = draft.padLayout
    const cap = (i: number) => padGlyph(i, style)
    return (
      '<div class="padHelp"><strong>' +
      (
        {
          xbox: 'Xbox · 标准位置',
          ps: 'PlayStation',
          switch: 'Nintendo',
          numbers: '原始键序 · 请先校准',
        } as Record<string, string>
      )[legend(style)] +
      '</strong><div id="padLive">' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map(cap).join(' ') +
      '</div><p>左摇杆移动 / 转向　右摇杆观察　十字键选择　← → 调整<br>' +
      cap(0) +
      ' 确认　' +
      cap(1) +
      ' 返回　' +
      cap(4) +
      ' ' +
      cap(5) +
      ' 切页<br>' +
      cap(8) +
      ' 视图键　' +
      cap(9) +
      ' 菜单键　按下摇杆用 ' +
      cap(10) +
      ' ' +
      cap(11) +
      '</p></div>'
    )
  }
  function previewPad() {
    if (!main.querySelector('#padPreview')) return
    main.querySelector('#padPreview')!.innerHTML = padHelp()
    for (const b of main.querySelectorAll<HTMLElement>('[data-pad-bind]:not([data-listen]) b')) {
      const action = b.parentElement!.dataset.padBind!
      b.innerHTML = padGlyph(resetKeys ? buttonsByAction[action] : padFor(action), draft.padLayout)
    }
  }
  window.addEventListener('pad-legend', previewPad)
  function refreshSlots() {
    const select = main.querySelector<HTMLSelectElement>('[data-pref=padIndex]')
    if (!select) return
    const pads = connectedPads()
    select.replaceChildren(new Option('自动 · 跟随操作', '-1'))
    for (const p of pads)
      select.add(new Option('手柄 ' + (p.index + 1) + ' · ' + p.id.slice(0, 36), String(p.index)))
    if (draft.padIndex >= 0 && !pads.some((p) => p.index === draft.padIndex))
      select.add(new Option('手柄 ' + (draft.padIndex + 1) + ' · 未连接', String(draft.padIndex)))
    select.value = String(draft.padIndex)
  }
  window.addEventListener('pad-auto', () => {
    draft.padIndex = -1
    draft.deviceMode = 'auto'
    refreshSlots()
  })
  for (const event of ['gamepadconnected', 'gamepaddisconnected', 'pad-legend'])
    window.addEventListener(event, refreshSlots)
  function draw() {
    const pad = page === 'gamepad',
      kb = page === 'keyboard'
    choices.padIndex = [['-1', '自动 · 跟随操作']]
    main.innerHTML =
      sidebar(page) +
      '<div class="pref"><div class="settings">' +
      (page === 'about'
        ? '<p>数字长沙　/　Project Xiang　0.6.6<br>本地开发版 · 无在线更新源</p><a href="./licenses/NOTICE.txt" target="_blank">许可与来源</a>'
        : '') +
      (page === 'controls'
        ? '<p>当前 · ' +
          ({ keyboard: '键鼠', touch: '触控', pad: '手柄' } as Record<string, string>)[device()] +
          '　/　首次使用手柄请按任意键启用</p>'
        : '') +
      (pad
        ? '<div id="padPreview">' +
          padHelp() +
          '</div><button data-shell="padtest">手柄测试　↗</button> <button id="xboxPreset">采用 Xbox 图标与默认轴</button>'
        : '') +
      pages[page].map(row).join('') +
      ((pad && (!pc || !s.classic)) || kb
        ? '<p>选择动作，按新键立即保存。冲突时互换。' +
          (pad ? '菜单确认、返回和切页键固定。' : '') +
          '</p><div id="bindings">' +
          bindings(pad, draft.padLayout, resetKeys) +
          '</div>'
        : '') +
      '</div><div class="prefBar">' +
      (page === 'about'
        ? ''
        : '<button id="applyPrefs">保存</button><button id="resetPrefs">本页默认</button>') +
      '<button data-shell="home">取消</button></div></div>'
    if (pad) refreshSlots()
  }
  function apply() {
    for (const [k] of pages[page]) Reflect.set(s, k, structuredClone(draft[k]))
    if (page === 'touch' && s.steering === 3) {
      const motion = window.DeviceOrientationEvent as typeof DeviceOrientationEvent & {
        requestPermission?: () => Promise<string>
      }
      const fail = () => {
        s.steering = 1
        persist()
        toast('倾斜不可用，已恢复摇杆')
      }
      if (!motion) fail()
      else
        void motion
          .requestPermission?.()
          .then((v) => {
            if (v !== 'granted') fail()
          })
          .catch(fail)
    }
    if (resetKeys) {
      if (page === 'keyboard') s.binds = {}
      if (page === 'gamepad') s.padBinds = {}
    }
    persist()
    window.dispatchEvent(new Event('controls-changed'))
    open('home')
    toast('控制设置已保存')
  }
  let resetKeys = false
  main.addEventListener('binding-change', () => {
    if (!resetKeys) return
    if (page === 'gamepad') s.padBinds = {}
    if (page === 'keyboard') s.binds = {}
    resetKeys = false
  })
  main.addEventListener('input', (e) => {
    const el = e.target as HTMLInputElement,
      k = el.dataset.pref as Key
    if (el.dataset.axis) draft.padAxes[+el.dataset.axis] = +el.value
    else if (k)
      Reflect.set(
        draft,
        k,
        typeof s[k] === 'boolean' ? el.checked : typeof s[k] === 'number' ? +el.value : el.value,
      )
    else return
    if (k === 'padLayout') previewPad()
    if (el.nextElementSibling) el.nextElementSibling.textContent = el.value
  })
  main.addEventListener('click', (e) => {
    const id = (e.target as Element).closest('button')?.id
    if (id === 'xboxPreset') {
      draft.padLayout = 'xbox'
      draft.padAxes = [0, 1, 2, 3]
      resetKeys = true
      draw()
      main.querySelector<HTMLElement>('#applyPrefs')?.focus()
      toast('Xbox 键位已预览，保存后生效')
    }
    if (id === 'applyPrefs') apply()
    if (id === 'resetPrefs') {
      for (const [k] of pages[page]) Reflect.set(draft, k, structuredClone(defaults[k]))
      resetKeys = true
      draw()
      toast('已载入本页默认值，保存后生效')
    }
    if (id === 'editLayout') arrange()
  })
  function arrange() {
    const before = structuredClone(s),
      movement = document.body.dataset.movement
    Object.assign(s, structuredClone(draft))
    syncLayout()
    open('layout')
    const bar = document.createElement('div')
    bar.id = 'arrange'
    bar.innerHTML =
      '<button id="keepLayout">保存位置</button><button id="swapLayout">步行 / 驾驶</button><button id="cancelLayout">取消</button>'
    document.body.append(bar)
    for (const el of buttons()) {
      el.onpointerdown = (e) => {
        el.setPointerCapture(e.pointerId)
        e.preventDefault()
      }
      el.onpointermove = (e) => {
        if (!el.hasPointerCapture(e.pointerId)) return
        const r = el.parentElement!.getBoundingClientRect()
        s.buttonPos[id(el)] = [(100 * (e.clientX - r.left)) / r.width, (100 * (e.clientY - r.top)) / r.height]
        syncLayout()
      }
    }
    let release = -Infinity
    bar.onpointerup = (e) => {
      if (e.pointerType !== 'touch') return
      const b = (e.target as HTMLElement).closest('button')
      if (!b || !b.contains(document.elementFromPoint(e.clientX, e.clientY))) return
      release = performance.now()
      b.click()
    }
    bar.onclick = (e) => {
      if (e.detail && performance.now() - release < 500) return
      const k = (e.target as HTMLElement).id
      if (k === 'swapLayout') {
        document.body.dataset.movement = document.body.dataset.movement === 'drive' ? 'walk' : 'drive'
        return
      }
      if (k !== 'keepLayout' && k !== 'cancelLayout') return
      for (const el of buttons()) el.onpointerdown = el.onpointermove = null
      document.body.dataset.movement = movement
      bar.remove()
      const pos = structuredClone(s.buttonPos)
      Object.assign(s, before)
      if (k === 'keepLayout') {
        s.buttonPos = pos
        persist()
      }
      syncLayout()
      open('touch')
    }
  }
  return (key: string) => {
    if (!Object.hasOwn(pages, key)) return false
    page = key
    draft = structuredClone(s)
    resetKeys = false
    draw()
    return true
  }
}
