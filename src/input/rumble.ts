import { settings as s } from '../platform/runtime'
import { padForeground } from './pads'
import type { Simulation } from '../physics/physics'
type State = Simulation['state']
export type Channel = 'road' | 'braking' | 'impact' | 'shift' | 'interact'
type Envelope = [number, number, number, number]
export const patterns: Record<Channel, Envelope[]> = {
  road: [
    [0, 75, 0.36, 0.9],
    [166, 75, 0.26, 0.72],
  ],
  braking: [
    [0, 75, 0.5, 0.96],
    [112, 65, 0.43, 0.78],
    [210, 63, 0.35, 0.61],
    [310, 54, 0.24, 0.42],
  ],
  impact: [
    [0, 144, 1, 0.74],
    [145, 112, 0.67, 0.35],
    [259, 98, 0.29, 0.18],
  ],
  shift: [[0, 96, 0.8, 0.26]],
  interact: [[0, 65, 0.13, 0.92]],
}
let pad: Gamepad | undefined,
  timers: number[] = [],
  epoch = 0,
  running = false
const native = (p: Gamepad) =>
  p.id === 'Xbox · XInput' && location.origin === 'https://xiang.localhost' && parent !== window
    ? Reflect.get(parent, 'xiangLink')?.rumble
    : undefined
export function feedbackStatus() {
  if (!pad) return '未连接手柄'
  if (native(pad)) return 'Xbox · XInput'
  return typeof pad.vibrationActuator?.playEffect === 'function' ? '双马达接口' : '设备未提供震动接口'
}
export function assignPad(p?: Gamepad) {
  if (p?.index !== pad?.index || p?.id !== pad?.id) stopFeedback()
  pad = p
}
export function stopFeedback() {
  epoch++
  timers.forEach((t) => clearTimeout(t))
  timers = []
  if (running && pad) {
    const send = native(pad)
    try {
      if (send) send(pad.index, 0, 0, 0)
      else void pad.vibrationActuator?.reset?.().catch(() => {})
    } catch {}
  }
  running = false
  last = undefined
}
export function strength(key: Channel, draft: typeof s, bike: boolean) {
  return draft.rumble
    ? Math.max(
        0,
        Math.min(
          1,
          ((draft.strength * draft[key]) / 10000) * (bike && key !== 'interact' ? draft.bikeScale / 100 : 1),
        ),
      )
    : 0
}
function pulse(key: Channel, e: Envelope, draft: typeof s, bike: boolean, scale = 1) {
  if (!pad || !padForeground()) return
  const gain = strength(key, draft, bike) * scale
  if (!gain) return
  const [, ms, a, b] = e,
    low = a * gain,
    high = b * gain,
    send = native(pad)
  try {
    running = true
    if (send) send(pad.index, Math.round(low * 65535), Math.round(high * 65535), ms)
    else if (pad.vibrationActuator?.playEffect)
      void pad.vibrationActuator
        .playEffect('dual-rumble', { duration: ms, startDelay: 0, strongMagnitude: low, weakMagnitude: high })
        .catch(() => {
          if (pad) document.dispatchEvent(new Event('rumble-error'))
        })
  } catch {
    document.dispatchEvent(new Event('rumble-error'))
  }
}
export function sampleFeedback(draft: typeof s, sequence: Channel[], bike: boolean) {
  stopFeedback()
  const stamp = epoch
  sequence.forEach((key, i) =>
    patterns[key].forEach((e) => {
      const run = () => {
        if (stamp === epoch) pulse(key, e, draft, bike)
      }
      const delay = i * 505 + e[0]
      if (delay) timers.push(window.setTimeout(run, delay))
      else run()
    }),
  )
}
let last: { gear: number; bike: boolean; road: number[] } | undefined,
  previous = -Infinity,
  crash = -Infinity
export function confirmPulse() {
  pulse('interact', patterns.interact[0], s, false)
}
export function engineFeedback(st: State, now: number, impact: number, braking: boolean, side: number) {
  if (!pad || !s.rumble || st.walk || document.body.dataset.device !== 'pad') {
    last = undefined
    return
  }
  const road = st.suspension.corners.map((c) => c.road),
    v = Math.abs(st.speed)
  const hit = (key: Channel, gain = 1) => {
    pulse(key, patterns[key][0], s, st.bike, gain)
    previous = now
  }
  if (impact > 1 && now - crash > 225) {
    hit('impact', Math.min(1, impact / 12))
    crash = now
  } else if (last && last.bike === st.bike && now - previous > 150) {
    const delta = Math.max(...road.map((r, i) => Math.abs(r - last!.road[i])))
    if (v > 2 && (braking || side > 2)) hit('braking', Math.min(1, v / 12 + 0.18))
    else if (st.gear > last.gear && !st.bike) hit('shift')
    else if (v > 1 && delta > 0.015) hit('road', Math.min(1, delta / 0.06))
  }
  last = { gear: st.gear, bike: st.bike, road }
}
for (const event of ['blur', 'pagehide', 'gamepaddisconnected']) window.addEventListener(event, stopFeedback)
document.addEventListener('visibilitychange', stopFeedback)
