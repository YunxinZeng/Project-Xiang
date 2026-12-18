export const defaultSlots = [
  'Space',
  'crouch',
  'Interact',
  'F',
  'phone',
  'radio',
  'KeyS',
  'KeyW',
  'M',
  'Pause',
  'ShiftLeft',
  'KeyH',
  'missions',
  'lights',
  'photo',
  'camera',
]
export const actions = [
  ['手刹', '跳跃', '手刹'],
  ['停稳长按下车', '蹲伏', '停稳长按还车'],
  ['车灯 / 到点交付', '互动 / 上车 / 扫码', '车灯 / 到点交付'],
  ['长按工具轮盘'],
  ['星笺手机 / 按住速览'],
  ['电台 / 长按选台', '使用相机', '电台 / 长按选台'],
  ['制动 / 倒车', '未分配', '制动 / 倒车'],
  ['油门', '未分配', '油门'],
  ['地图'],
  ['暂停'],
  ['鸣笛', '按住冲刺', '车铃'],
  ['回正 / 按住后视', '切视角 / 速览标记', '回正 / 按住后视'],
  ['背包', '使用桂花茶', '背包'],
  ['任务 / 长按通讯录'],
  ['打开消息'],
  ['切换视角', '呼车 / 长按车库', '切换视角'],
  ['转向', '移动', '转向'],
  ['自由观察'],
]
export function validSlots(list: number[]) {
  return (
    list.length === 16 &&
    new Set(list).size === 16 &&
    list.every(
      (n, i) => Number.isInteger(n) && n >= 0 && n < 16 && (![6, 7, 9, 10, 11].includes(i) || i === n),
    ) &&
    [4, 5, 8].includes(list[4])
  )
}
export function slots(binds: Record<string, number>) {
  const result = defaultSlots.map((k, i) => binds[k] ?? i)
  return validSlots(result) ? result : defaultSlots.map((_, i) => i)
}
export const role = (i: number, walk: boolean) =>
  walk
    ? (({ 1: 1, 3: 2, 10: 10, 11: 11, 13: 15, 15: 11 } as Record<number, number>)[i] ?? i)
    : (({ 1: 11, 3: 1, 10: 10, 11: 10, 13: 2 } as Record<number, number>)[i] ?? i)
type Press = { at: number; done: boolean; release?: string }
export function gestures(emit: (s: string) => void) {
  const keys = new Map<number, Press>()
  let version = 0
  function clear() {
    keys.clear()
    version++
  }
  function update(values: number[], now: number, walk: boolean, speed: number) {
    const serial = version
    for (let i = 0; i < 16; i++) {
      if (values[i] > 0.52 && !keys.has(i)) keys.set(i, { at: now, done: false })
    }
    const lb = keys.get(4),
      left = keys.get(10),
      right = keys.get(11)
    if (lb && !lb.done && now - lb.at >= 280) {
      lb.done = true
      lb.release = 'peekOff'
      emit('peek')
    }
    if (left && right && !left.done && !right.done && !lb?.release && Math.abs(left.at - right.at) <= 100) {
      left.done = right.done = true
      emit('photo')
    }
    for (const [i, k] of keys) {
      if (serial !== version) return
      const down = values[i] > 0.52,
        elapsed = now - k.at
      const fire = (name: string, release?: string) => {
        k.done = true
        k.release = release
        emit(name)
      }
      const hold = (ms: number, short: string, long: string, release?: string) => {
        if (elapsed >= ms) fire(long, release)
        else if (!down && short) fire(short)
      }
      if (!k.done) {
        if (lb?.release && [2, 5, 11].includes(i)) fire(i === 2 ? 'peekInfo' : i === 5 ? 'peekPage' : 'peekTag')
        else
          switch (i) {
            case 0:
              fire('Space', '-Space')
              break
            case 1:
              if (walk) fire('crouch')
              else if (Math.abs(speed) > 0.8) fire('moving')
              else hold(450, '', 'exitSeat')
              break
            case 2:
              fire('context')
              break
            case 3:
              hold(350, '', 'tools')
              break
            case 4:
              if (!down) fire('phone')
              break
            case 5:
              if (walk) fire('photo')
              else hold(350, 'radio', 'stations')
              break
            case 8:
              fire('M')
              break
            case 9:
              fire('Pause')
              break
            case 10:
              if (!down || elapsed >= 100) fire(walk ? 'ShiftLeft' : 'KeyH', walk ? '-ShiftLeft' : '-KeyH')
              break
            case 11:
              if (walk) {
                if (!down || elapsed >= 100) fire('camera')
              } else hold(280, 'crouch', 'rear', 'rearOff')
              break
            case 12:
              fire(walk ? 'tea' : 'bag')
              break
            case 13:
              hold(350, 'missions', 'contacts')
              break
            case 14:
              fire('chat')
              break
            case 15:
              if (!walk) fire('camera')
              else hold(350, 'lights', 'garage')
              break
          }
      }
      if (!down && serial === version) {
        keys.delete(i)
        if (k.release) emit(k.release)
      }
    }
  }
  return { update, clear }
}
export function followTime(
  previous: number,
  dt: number,
  speed: number,
  policy: string,
  delay: number,
  look: boolean,
) {
  if (policy === 'manual' || (policy === 'moving' && Math.abs(speed) < 12 / 3.6) || look)
    return Math.max(0.001, delay)
  return Math.max(0, previous - dt)
}
