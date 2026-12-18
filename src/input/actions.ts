import { buttonName, keycap } from './legend'
import { slots, role, defaultSlots } from './classic'
import { pc, settings } from '../platform/runtime'
export const layout: Record<string, [string, string]> = {
  KeyW: ['KeyW', '前进 / 油门'],
  KeyS: ['KeyS', '后退 / 倒车'],
  KeyA: ['KeyA', '左移 / 左转'],
  KeyD: ['KeyD', '右移 / 右转'],
  Space: ['Space', pc ? '跳跃 / 手刹' : '跳跃 / 手刹 / 上升'],
  ShiftLeft: ['ShiftLeft', '冲刺'],
  crouch: ['KeyC', '蹲伏 / 镜头回正'],
  F: ['KeyF', '上下车 / 交互'],
  Interact: ['KeyE', pc ? '对话 / 交付' : '对话 / 交付 / 上升'],
  camera: ['KeyQ', pc ? '切换视角' : '镜头 / 下降'],
  phone: [pc ? 'Tab' : 'KeyT', '星笺手机'],
  lights: ['KeyV', '呼车 / 灯光'],
  KeyH: [pc ? 'ControlLeft' : 'KeyZ', '鸣笛'],
  radio: ['KeyR', '电台'],
  AUX: ['KeyG', '辅助驾驶'],
  scan: [pc ? 'KeyT' : 'Tab', pc ? '星笺快捷键' : '街区扫描'],
  M: ['KeyM', '地图'],
  missions: ['KeyJ', '任务'],
  bag: ['KeyI', '背包'],
  photo: ['KeyN', '相机'],
  Pause: ['Escape', '暂停'],
  save: ['F5', '快速保存'],
  load: ['F9', '快速读取'],
  Full: ['F11', '全屏'],
  T: ['KeyY', '天气'],
  R: ['Home', '复位'],
  V: ['KeyB', '俯瞰'],
  C: ['KeyX', '模式循环'],
  N: ['KeyK', '结束导航'],
  P: ['F3', '开发面板'],
}
if (pc) {
  delete layout.V
  delete layout.C
}
export const codeFor = (a: string) => settings.binds[a] || layout[a][0]
export const buttons: Record<string, number> = {
  Space: 0,
  crouch: 1,
  Interact: 2,
  F: 3,
  camera: 4,
  phone: 5,
  KeyS: 6,
  KeyW: 7,
  M: 8,
  Pause: 9,
  ShiftLeft: 10,
  KeyH: 11,
  missions: 12,
  lights: 13,
  radio: 14,
  photo: 15,
}
export const slotsForScan = () => {
  const indices = slots(settings.classicBinds)
  return [indices[5], indices[2], indices[11]]
}
export const classic = () => pc && settings.classic
export const padFor = (a: string) => {
  if (!classic()) return settings.padBinds[a] ?? buttons[a]
  const i = defaultSlots.indexOf(a)
  if (i < 0) return buttons[a]
  const walk = document.body.dataset.movement === 'walk'
  return slots(settings.classicBinds)[role(i, walk)]
}
// Import explicitly customized v2 buttons once. Leave the new defaults for an untouched layout.
if (!Reflect.has(settings.padBinds, 'F') && Object.keys(settings.padBinds).length === 0) {
  for (const [key, n, previous] of [
    ['F', settings.padA, 0],
    ['Space', settings.padB, 1],
    ['KeyH', settings.padHorn, 10],
  ] as const) {
    if (n !== previous && Number.isInteger(n) && n >= 0 && n <= 31) rebind(key, n)
  }
}
export function device() {
  return document.body.dataset.device || 'keyboard'
}
export const legend = (style = settings.padLayout) =>
  style === 'auto' ? document.body.dataset.legend || 'xbox' : style
export const padName = (i: number) => buttonName(i, legend())
export const padGlyph = (i: number, style = settings.padLayout) => keycap(i, legend(style))
export const actionGlyph = (a: string) => padGlyph(padFor(a))
export const keyName = (a: string, d = device()) =>
  d === 'touch'
    ? ''
    : d === 'pad'
      ? padFor(a) == null
        ? ''
        : padName(padFor(a))
      : codeFor(a)
          .replace(/^Key|^Digit/, '')
          .replace('ShiftLeft', 'Shift')
          .replace('ControlLeft', 'Ctrl')
          .replace('Space', '空格')
          .replace('Escape', 'Esc')
          .replace(/[^A-Za-z0-9空格]/g, '')
export function promptFor(a: string, label: string) {
  const k = keyName(a)
  return k ? k + '　' + label : label
}
export function bindings(pad = false, style = settings.padLayout, reset = false) {
  return Object.entries(layout)
    .filter(([k]) => !pad || k in buttons)
    .map(
      ([k, [, name]]) =>
        '<button data-' +
        (pad ? 'pad-' : '') +
        'bind="' +
        k +
        '">' +
        name +
        '<b>' +
        (pad ? padGlyph(reset ? buttons[k] : padFor(k), style) : keyName(k, 'keyboard')) +
        '</b></button>',
    )
    .join('')
}
export function rebind(k: string, code: number | string) {
  const pad = typeof code === 'number',
    lookup = pad ? padFor : codeFor
  const other = Object.keys(pad ? buttons : layout).find((a) => lookup(a) === code)
  const store = pad ? settings.padBinds : settings.binds
  if (other) Reflect.set(store, other, lookup(k))
  Reflect.set(store, k, code)
}

// Format action prefixes only. Mission names and other dynamic text stay literal.
export function showPrompt(el: HTMLElement, text: string) {
  const id = device() + '|' + legend() + '|' + text
  if (el.dataset.promptId === id) return
  el.dataset.promptId = id
  if (device() === 'pad') {
    for (let i = 0; i < 16; i++) {
      const prefix = padName(i) + '　'
      const at = text.indexOf(prefix)
      if (at === 0 || (at > 0 && text[at - 1] === '　')) {
        el.replaceChildren(document.createTextNode(text.slice(0, at)))
        el.insertAdjacentHTML('beforeend', padGlyph(i))
        el.append(' ' + text.slice(at + prefix.length))
        return
      }
    }
  }
  el.textContent = text
}
