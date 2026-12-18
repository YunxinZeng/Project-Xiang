import { live } from '../render/live'
import { padForeground } from '../input/pads'
import { settings, pc } from '../platform/runtime'
import { buttonName } from '../input/legend'
import { legend } from '../input/actions'
import { radial } from '../input/axes'
import './padTest.css'

const fmt = (v: number) => (v > 0.0005 ? '+' : '') + v.toFixed(3)
const names = ['左摇杆', '右摇杆']
const colors = ['#74f3d0', '#8ccaff']
const axesCard = (i: number) => `<div class="axisPanel" style="--axis:${colors[i]}">
 <h3>${names[i]}<small>${i ? 'R' : 'L'}</small></h3>
 <svg class="scope" viewBox="-110 -110 220 220" aria-label="${names[i]}方向">
 <circle r="99" fill="#061a27" stroke="#416376" stroke-width="2"/>
 <path stroke="#203c4b" fill="none" d="M-70-70 70 70 M-70 70 70-70"/>
 <circle r="73.5" fill="none" stroke="#203c4b"/><circle r="49" fill="none" stroke="#274654"/>
 <path stroke="#577183" fill="none" d="M-99 0H99 M0-99V99"/>
 <circle id="dz${i}" fill="#ffce6215" stroke="#ffce6299" stroke-dasharray="3 3"/>
 <path id="vector${i}" stroke="var(--axis)" stroke-width="3"/>
 <circle id="point${i}" r="7" fill="var(--axis)" stroke="#fff" stroke-width="2"/>
 </svg>
 <div class="xy"><label>X <b id="ax${i * 2}"></b></label><label>Y <b id="ax${i * 2 + 1}"></b></label></div>
 <div class="out"><strong id="bearing${i}">居中</strong><span id="force${i}"></span></div>
 </div>`
const stick = (i: number, x: number, y: number) => `<g transform="translate(${x},${y})">
 <circle r="62" fill="#152c3f" stroke="#415d6f" stroke-width="2"/>
 <circle r="55" fill="url(#pit)" stroke="#070f19" stroke-width="2"/>
 <path stroke="#446377" stroke-width="2" d="M-50 0H50M0-50V50"/>
 <g id="knob${i}" data-push="${10 + i}">
 <circle r="30" cy="4" fill="#020e17"/><circle class="surface" r="30" fill="url(#knurl)" stroke="${colors[i]}" stroke-width="2"/>
 <circle r="24" fill="none" stroke="#446377"/>
 <text data-legend="${10 + i}" y="1" font-size="16"></text></g></g>`
const pad = `<svg viewBox="0 0 680 416" class="testerBody" aria-label="手柄按键和摇杆">
<defs><linearGradient id="shellPaint" x2="0" y2="1"><stop stop-color="#354e62"/><stop offset=".6" stop-color="#182e40"/><stop offset="1" stop-color="#102336"/></linearGradient>
<radialGradient id="pit"><stop stop-color="#1a3546"/><stop offset="1" stop-color="#020a14"/></radialGradient>
<linearGradient id="knurl" x2=".2" y2="1"><stop stop-color="#415970"/><stop offset="1" stop-color="#0e202e"/></linearGradient></defs>
<g fill="url(#shellPaint)" stroke="#536d7f" stroke-width="2">
${[0, 1].map((i) => `<g data-push="${i + 4}" transform="translate(${i ? 490 : 190} 25)"><rect class="surface" x="-53" y="-23" rx="15" width="106" height="48"/><text data-legend="${i + 4}" y="-4"/></g>`).join('')}
<path d="M243 40 C185 25 137 34 105 82 C62 144 25 278 26 337 C26 395 78 421 120 377 L208 286 Q220 275 244 275 H436 Q460 275 472 286 L560 377 C602 421 654 395 654 337 C655 278 618 144 575 82 C543 34 495 25 437 40 Q340 54 243 40Z"/>
<path fill="none" stroke="#ffffff16" d="M43 351 Q43 295 89 156M637 351 Q637 295 591 156"/>
</g>
<path d="M315 77l17-27h10l-17 27zm16 0 17-27h10l-17 27zm16 0 9-15 9 15z" fill="#6bf7d0"/>
${stick(0, 178, 132)}${stick(1, 419, 221)}
<g transform="translate(261,221)"><circle r="58" fill="#0b1826" stroke="#526677" stroke-width="2"/>
${[0, 180, 270, 90].map((a, i) => `<g data-push="${12 + i}" transform="rotate(${a})"><path class="surface" fill="#384f65" stroke="#7892a4" d="M-15-16V-44Q0-50 15-44V-16L0-3Z"/><path fill="#f2f8ff" d="M-7-27 0-35 7-27Z"/></g>`).join('')}</g>
${[
  [297, 123],
  [383, 123],
]
  .map(
    ([x, y], i) =>
      `<g data-push="${i + 8}" transform="translate(${x},${y})"><circle class="surface" r="21" fill="#0c1c2a" stroke="#6d8390"/><path stroke="#eff8ff" fill="none" stroke-width="2" d="${i ? 'M-10-6H10M-10 0H10M-10 6H10' : 'M-3 0V-3H9V7H-3Z M-6 3H-9V-7H3V-6'}"/></g>`,
  )
  .join('')}
${[
  [507, 178],
  [554, 132],
  [460, 132],
  [507, 86],
]
  .map(
    ([x, y], i) =>
      `<g data-push="${i}" transform="translate(${x},${y})"><circle r="24" cy="3" fill="#08131d"/><circle class="surface" r="23" fill="#0d1c29" stroke-width="2" stroke="currentColor"/><text data-legend="${i}" font-size="22" y="2"/></g>`,
  )
  .join('')}
</svg>`
export function padTester(release: () => void, persist: () => void) {
  const dialog = document.createElement('dialog')
  dialog.id = 'padTest'
  dialog.setAttribute('aria-labelledby', 'padTestTitle')
  document.body.append(dialog)
  dialog.innerHTML = `<div class="testBox">
 <header><div><small>PROJECT XIANG　 /　 INPUT</small><h2 id="padTestTitle">手柄测试</h2></div>
 <button id="padAuto" hidden title="解除设备与手柄编号锁定，保留自定义按键">恢复自动识别</button><button id="padTestBack">返回　×</button></header>
 <div class="connection"><i></i><span id="padStatus">请按一下手柄上的任意键</span></div>
 <div class="lab">
 ${axesCard(0)}
 <div class="center">
 <div class="triggers">${[6, 7].map((i) => `<div data-push="${i}"><b data-legend="${i}"></b><div><i id="level${i}"></i></div><strong id="pct${i}"></strong></div>`).join('')}</div>
 ${pad}
 <output id="pressedKeys"></output>
 </div>
 ${axesCard(1)}
 </div>
 <footer><span id="zoneValue"></span><span id="exitHold"></span></footer>
 <div class="holdLine"><i></i></div></div>`
  const elements = new Map(Array.from(dialog.querySelectorAll<HTMLElement>('[id]'), (el) => [el.id, el]))
  const get = (id: string) => elements.get(id)!
  const set = (id: string, text: string) => {
    const el = get(id)
    if (el.textContent !== text) el.textContent = text
  }
  const keys = [...dialog.querySelectorAll<HTMLElement>('[data-push]')]
  let previous: HTMLElement | null = null,
    layout = '',
    start = -1,
    ready = false
  const close = () => dialog.close()
  dialog.addEventListener('close', () => {
    release()
    previous?.focus({ preventScroll: true })
  })
  get('padTestBack').onclick = close
  get('padAuto').onclick = () => {
    settings.deviceMode = 'auto'
    settings.padIndex = -1
    persist()
    window.dispatchEvent(new Event('pad-auto'))
    window.dispatchEvent(new Event('controls-changed'))
    get('padTestBack').focus()
  }
  function update(pad: Gamepad | null, axes: number[], values: number[], now: number) {
    if (!dialog.open) return
    const style = legend()
    const name = (i: number) => buttonName(i, style)
    if (style !== layout) {
      layout = style
      dialog.dataset.style = style
      for (const el of dialog.querySelectorAll<HTMLElement>('[data-legend]'))
        el.textContent = name(Number(el.dataset.legend))
      set('exitHold', '长按 ' + name(pc ? 9 : 1) + ' 1 秒返回　/　Esc')
    }
    dialog.classList.toggle('online', !!pad)
    const lock =
      settings.deviceMode === 'keyboard' ? '已锁定键鼠' : settings.deviceMode === 'touch' ? '已锁定触控' : ''
    const slot = settings.padIndex >= 0 ? '固定手柄 ' + (settings.padIndex + 1) : ''
    get('padAuto').hidden = !lock && !slot
    const mode = [lock, slot].filter(Boolean).join(' · ')
    set(
      'padStatus',
      (mode ? mode + '　/　' : '') +
        (!padForeground()
          ? '窗口未激活，点击画面恢复检测'
          : pad
            ? '已连接手柄 ' +
              (pad.index + 1) +
              '　·　' +
              pad.id.slice(0, 66) +
              (pad.mapping === 'standard' ? '　/　标准映射' : '　/　原始映射')
            : live
              ? '未收到有效输入 · 请唤醒手柄，确认 Windows 已连接，游戏会自动重试'
              : '尚未收到手柄信号　·　确认系统已连接，在本页按 A 再松开'),
    )
    set(
      'zoneValue',
      '圆点显示原始方向　·　死区 ' + Math.round(settings.deadzone * 100) + '%　·　输出为游戏生效值',
    )
    for (let i = 0; i < 2; i++) {
      const x = axes[i * 2] || 0,
        y = axes[i * 2 + 1] || 0
      const len = Math.hypot(x, y)
      const d = Math.max(1, len)
      const px = (98 * x) / d,
        py = (98 * y) / d
      const [u, v] = radial(x, y, settings.deadzone, i ? settings.axisCurve : 1)
      const power = Math.hypot(u, v)
      const dir = ['右', '右下', '下', '左下', '左', '左上', '上', '右上'][
        (Math.round((Math.atan2(y, x) * 4) / Math.PI) + 8) % 8
      ]
      get('knob' + i).setAttribute('transform', 'translate(' + (x * 31) / d + ' ' + (y * 31) / d + ')')
      get('point' + i).setAttribute('cx', String(px))
      get('point' + i).setAttribute('cy', String(py))
      get('vector' + i).setAttribute('d', 'M0 0L' + px + ' ' + py)
      get('dz' + i).setAttribute('r', String(98 * settings.deadzone))
      set('ax' + i * 2, fmt(x))
      set('ax' + (i * 2 + 1), fmt(y))
      set('bearing' + i, len < 0.001 ? '居中' : power ? dir : '死区内')
      set('force' + i, '输出 ' + Math.round(power * 100) + '%')
      const analog = Math.min(1, Math.max(0, values[6 + i] || 0))
      get('level' + (6 + i)).style.transform = 'scaleX(' + analog + ')'
      set('pct' + (6 + i), Math.round(analog * 100) + '%')
    }
    for (const el of keys) el.classList.toggle('lit', values[Number(el.dataset.push)] > 0.08)
    const held = values.flatMap((val, i) => (val > 0.08 ? [name(i)] : []))
    set('pressedKeys', held.length ? '按下　' + held.join('　') : '按键与扳机会实时亮起')
    if (!pad || document.hidden) {
      start = -1
      ready = false
    } else if (!(values[pc ? 9 : 1] > 0.52)) {
      ready = true
      start = -1
    } else if (ready && start < 0) start = now
    const hold = start < 0 ? 0 : Math.min(1, (now - start) / 1000)
    dialog.style.setProperty('--held', String(hold))
    if (hold >= 1) close()
  }
  return {
    get active() {
      return dialog.open
    },
    open() {
      previous = document.activeElement as HTMLElement
      release()
      dialog.showModal()
      update(null, [], [], 0)
    },
    update,
    close,
  }
}
