import { allows } from './careers.ts'
import { alignment, bay } from './parking.ts'
import { account, type Life } from './life.ts'
import { dist, type Pt, type Segment } from '../geo/geo.ts'
import { route, lengthOf, nearest } from '../geo/navigation.ts'
export type Job = {
  shift?: number
  travel?: 'walk' | 'drive' | 'either'
  id: string
  name: string
  reward: number
  seconds?: number
  taxi?: boolean
  gateAxes?: ('south' | 'west')[]
  startAt?: Pt
  parkingYaw?: number
  steps: [number, number, string][]
}
export type Medal = '金' | '银' | '铜'
export type Progress = {
  life?: Life
  coins: number
  stamps: string[]
  wins: number
  streak: number
  best: Record<string, number>
  active?: {
    id: string
    i: number
    time: number
    job?: Job
    hold?: number
    last?: Pt
    splits?: number[]
    staged?: boolean
  }
}
export type Outcome = {
  result: '继续' | '完成' | '超时' | '取消'
  job?: Job
  reward?: number
  combo?: number
  bonus?: number
  time?: number
  splits?: number[]
  medal?: Medal
  record?: boolean
  fare?: number
}
export const stampPay = 35
export const comboStep = 0.1
export const comboCap = 5
export const comboBonus = (streak: number) => Math.round(10 * Math.min(Math.max(0, streak - 1), comboCap))
export const medalOf = (seconds: number, time: number): Medal =>
  time <= seconds * 0.62 ? '金' : time <= seconds * 0.82 ? '银' : '铜'
const goods = ['糖油粑粑', '臭豆腐', '茶颜奶茶', '口味虾', '米粉', '湘绣小件']
export function endlessJob(
  from: Pt,
  lines: Segment[],
  rand: () => number = Math.random,
  taxi = false,
): Job | undefined {
  const drivables = lines.filter((a) => !a.r.walk && a.r.w >= 5)
  const pick = (min: number, max: number) => {
    for (let i = 0; i < 24; i++) {
      const a = rand() * Math.PI * 2,
        r = min + rand() * (max - min),
        p: Pt = [from[0] + Math.sin(a) * r, from[1] + Math.cos(a) * r]
      const candidate = nearest(p, drivables)
      if (!candidate.s) continue
      const onRoad = candidate.point
      if (
        Math.abs(onRoad[0]) >= 1000 ||
        Math.abs(onRoad[1]) >= 1000 ||
        dist(onRoad, from) < min * 0.8 ||
        dist(onRoad, from) > max * 1.2
      )
        continue
      const path = route(from, onRoad, lines, false)
      if (path.length > 1) return { onRoad, place: candidate.s.r.n || '导航终点' }
    }
  }
  const chosen = taxi ? pick(380, 880) : pick(240, 680)
  if (!chosen) return
  const { onRoad: to, place } = chosen
  const length = lengthOf(route(from, [+to[0].toFixed(1), +to[1].toFixed(1)], lines, false))
  const fare = Math.max(30, Math.round(length / (taxi ? 9 : 14)))
  const round = (n: number) => +n.toFixed(1)
  return taxi
    ? {
        id: 'endless-ride',
        name: '巡游接单 · 送客去' + place,
        reward: fare,
        taxi: true,
        steps: [
          [round(from[0]), round(from[1]), '乘客上车'],
          [round(to[0]), round(to[1]), '送达乘客'],
        ],
      }
    : {
        id: 'endless-order',
        name: '街区配送 · ' + goods[Math.floor(rand() * goods.length)],
        reward: fare,
        steps: [
          [round(from[0]), round(from[1]), '取货装车'],
          [round(to[0]), round(to[1]), '交付给' + place + '的客人'],
        ],
      }
}
export function jobs(list: Job[], lines: Segment[] = []) {
  const p: Progress = { coins: 0, stamps: [], wins: 0, streak: 0, best: {} }
  const current = () => p.active?.job ?? list.find((j) => j.id === p.active?.id)
  function target(): Pt | undefined {
    const a = p.active,
      s = a && current()?.steps[a.i]
    if (s) return [s[0], s[1]]
  }
  function start(j: Job) {
    if (!p.active)
      p.active = {
        id: j.id,
        i: 0,
        time: 0,
        ...(j.gateAxes ? { last: j.startAt ?? ([-125.9, -129] as Pt), splits: [] } : {}),
        ...(j.shift != null || j.id.startsWith('endless') ? { job: j } : {}),
      }
  }
  function cancel(): Outcome | undefined {
    const j = current()
    if (!j) return
    p.streak = 0
    delete p.active
    return { result: '取消', job: j }
  }
  function update(
    dt: number,
    at: Pt,
    speed: number,
    drive: boolean,
    interact = false,
    yaw = NaN,
    velocity = Math.abs(speed),
    bike = false,
    confirmed = false,
  ): Outcome | undefined {
    const a = p.active,
      j = current(),
      to = target()
    if (!a || !j || !to) return
    a.time += dt
    if (j.seconds && a.time > j.seconds) {
      p.streak = 0
      delete p.active
      return { result: '超时', job: j, time: a.time }
    }
    if (j.gateAxes) {
      const axis = j.gateAxes[a.i] === 'west' ? 0 : 1
      const sign = axis === 0 ? -1 : 1
      const last = a.last
      a.last = [...at]
      if (!last || !drive || bike || sign * (last[axis] - to[axis]) >= 0 || sign * (at[axis] - to[axis]) < 0)
        return
      const u = (to[axis] - last[axis]) / (at[axis] - last[axis])
      const across = 1 - axis
      if (Math.abs(last[across] + (at[across] - last[across]) * u - to[across]) > 7) return
      ;(a.splits ??= []).push(Math.round(a.time * 1000) / 1000)
    } else if (j.parkingYaw != null && a.i === j.steps.length - 1) {
      const m = alignment(at, to, j.parkingYaw, yaw, velocity)
      a.hold = drive && m.valid ? (a.hold ?? 0) + Math.min(dt, 0.1) : 0
      if (a.hold < bay.hold - 1e-6) return
    } else if (
      !allows(j, drive, bike) ||
      (j.shift != null && !confirmed) ||
      dist(at, to) > (j.shift != null ? 3.5 : j.parkingYaw != null ? 3 : j.seconds ? 9 : 7) ||
      (!j.seconds && (!interact || Math.abs(speed) > 0.8))
    )
      return
    a.i++
    if (a.i < j.steps.length) return { result: '继续', job: j }
    const time = Math.round(a.time * 1000) / 1000
    delete p.active
    p.wins++
    p.streak++
    const combo = comboBonus(p.streak)
    let reward = j.reward,
      medal: Medal | undefined,
      record = false
    if (j.seconds) {
      medal = medalOf(j.seconds, time)
      reward = Math.round(j.reward * (medal === '金' ? 1.5 : medal === '银' ? 1.2 : 1))
      const best = p.best[j.id]
      record = best == null || time < best
      if (record) p.best[j.id] = time
    }
    account(p, j.name, reward + combo)
    return { result: '完成', job: j, reward, combo, bonus: combo, time, medal, record, splits: a.splits }
  }
  function stamp(name: string) {
    if (p.stamps.includes(name)) return false
    p.stamps.push(name)
    account(p, name + ' · 打卡', stampPay)
    return true
  }
  return { p, start, cancel, current, update, target, stamp }
}
