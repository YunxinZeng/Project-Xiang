export function radial(x: number, y: number, dead: number, curve = 1): [number, number] {
  const r = Math.hypot(x, y)
  if (!r || r <= dead) return [0, 0]
  const scale = Math.min(1, (r - dead) / (1 - dead)) ** curve / r
  return [x * scale, y * scale]
}
export function aim(dx: number, dy: number, rx: number, ry: number, dt: number, gain: number) {
  return [dx * 0.0043 + rx * 2.5 * dt * gain, dy * 0.003 + ry * 1.9 * dt * gain]
}
