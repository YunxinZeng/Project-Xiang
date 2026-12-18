// XInput buttons are bitmasks, the web standard order is positional.
const masks = [4096, 8192, 16384, 32768, 256, 512, 0, 0, 32, 16, 64, 128, 1, 2, 4, 8]
export function xboxSample([index, bits, lt, rt, lx, ly, rx, ry]: number[]): Gamepad {
  const axis = (n: number) => n / (n < 0 ? 32768 : 32767)
  const buttons = masks.map((mask, i) => {
    const value = mask ? Number(!!(bits & mask)) : (i === 6 ? lt : rt) / 255
    return { value, pressed: value > 0.5, touched: value > 0 }
  })
  return {
    id: 'Xbox · XInput',
    index,
    connected: true,
    mapping: 'standard',
    axes: [axis(lx), -axis(ly), axis(rx), -axis(ry)],
    buttons,
    timestamp: performance.now(),
  } as unknown as Gamepad
}
function nativePads(): { active: boolean; slots: number[][] } | undefined {
  if (typeof window === 'undefined' || location.origin !== 'https://xiang.localhost' || parent === window)
    return
  return Reflect.get(parent, 'xiangLink')?.pads
}
export function padForeground() {
  return nativePads()?.active ?? (!document.hidden && document.hasFocus())
}
export function connectedPads() {
  try {
    const native = nativePads()
    if (native && !native.active) return []
    if (native?.slots.length) return native.slots.map(xboxSample)
    return Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p?.connected)
  } catch {
    // Permission policies can deny Gamepad API access. Keep other controls usable.
    return []
  }
}

type Sample = {
  pad: Gamepad
  id: string
  axes: number[]
  values: number[]
  intent: boolean
}
const buttonEdge = (v: number, before: number, i: number) => {
  const min = i === 6 || i === 7 ? 0.24 : 0.52
  return v > min && !(before > min)
}
const stick = (a: number[], i: number) => Math.hypot(a[i], a[i + 1])

// Browser slots can be sparse. A receiver or a virtual controller may occupy slot 0
// permanently. Never infer activity from timestamps (some drivers update every frame).
export function padPicker() {
  let previous = new Map<string, Sample>()
  return (pads: Gamepad[], preferred: number, active: string, order: number[]) => {
    if (!pads.length) {
      previous.clear()
      return undefined
    }
    const next = new Map<string, Sample>()
    let first: Sample | undefined,
      fixed: Sample | undefined,
      current: Sample | undefined,
      moved: Sample | undefined
    for (const pad of pads) {
      const id = pad.index + ':' + pad.mapping + ':' + pad.id
      const before = previous.get(id)
      const axes = order.map((i) => pad.axes[i] || 0)
      const values = pad.buttons.map((b) => b.value)
      const intent =
        values.some((v, i) => buttonEdge(v, before?.values[i] ?? 0, i)) ||
        [0, 2].some((i) => stick(axes, i) > 0.55 && (!before || stick(before.axes, i) <= 0.55))
      const sample = { pad, id, axes, values, intent }
      next.set(id, sample)
      if (pad.index === preferred) fixed = sample
      if (active === id) current = sample
      if (intent && (!moved || id === active)) moved = sample
      if (!first || (first.pad.mapping !== 'standard' && pad.mapping === 'standard')) first = sample
    }
    previous = next
    return fixed ?? moved ?? current ?? first
  }
}

// Suppress only what was held when the context changed. One drifting stick,
// a held trigger, or an extra vendor button must never disable the other inputs.
export function padReleaseGate() {
  const buttons = new Set<number>()
  const sticks = new Set<number>()
  return {
    arm(sample: Sample | undefined, dead: number, triggerDead: number) {
      buttons.clear()
      sticks.clear()
      if (!sample) return
      sample.values.forEach((v, i) => {
        if (v > (i === 6 || i === 7 ? triggerDead : 0.3)) buttons.add(i)
      })
      for (const i of [0, 2]) if (stick(sample.axes, i) > dead) sticks.add(i)
    },
    filter(sample: Sample, dead: number, triggerDead: number) {
      const values = buttons.size ? sample.values.slice() : sample.values
      const axes = sticks.size ? sample.axes.slice() : sample.axes
      for (const i of buttons) {
        if (!(values[i] > (i === 6 || i === 7 ? triggerDead : 0.3))) buttons.delete(i)
        values[i] = 0
      }
      for (const i of sticks) {
        if (stick(axes, i) <= dead) sticks.delete(i)
        axes[i] = axes[i + 1] = 0
      }
      return { values, axes }
    },
  }
}
