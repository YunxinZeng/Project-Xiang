import type { Pt } from '../geo/geo.ts'
export const bay = { width: 3.65, length: 7.45, hold: 1.2, angle: Math.PI / 15 }
export function alignment(at: Pt, to: Pt, heading: number, yaw: number, speed: number) {
  const dx = to[0] - at[0],
    dz = to[1] - at[1]
  const forward = dx * Math.sin(heading) - dz * Math.cos(heading)
  const right = dx * Math.cos(heading) + dz * Math.sin(heading)
  const angle = Math.atan2(Math.sin(heading - yaw), Math.cos(heading - yaw))
  const s = Math.abs(Math.sin(angle)),
    c = Math.abs(Math.cos(angle))
  // Project both half-axes of the car (including the sides of the tyres) on the marked bay.
  const lateral = Math.abs(right) + 1.07 * c + 2.36 * s <= bay.width / 2
  const inside = Math.abs(forward) + 2.36 * c + 1.07 * s <= bay.length / 2
  const aligned = Math.abs(angle) <= bay.angle
  const stopped = Math.abs(speed) < 0.16
  return {
    forward,
    right,
    angle,
    lateral,
    inside,
    aligned,
    stopped,
    valid: lateral && inside && aligned && stopped,
  }
}
export function parkingHint(m: ReturnType<typeof alignment>, hold: number) {
  if (Math.abs(m.forward) > 5)
    return (m.forward > 0 ? '向前 ' : '倒车 ') + Math.abs(m.forward).toFixed(1) + ' m'
  if (!m.aligned)
    return (
      '车头朝' + (m.angle > 0 ? '右' : '左') + '转 ' + Math.round((Math.abs(m.angle) * 180) / Math.PI) + '°'
    )
  if (!m.lateral) return (m.right > 0 ? '向右 ' : '向左 ') + Math.abs(m.right).toFixed(1) + ' m'
  if (!m.inside) return (m.forward > 0 ? '向前 ' : '倒车 ') + Math.abs(m.forward).toFixed(1) + ' m'
  if (!m.stopped) return '制动至停稳'
  return '保持停车 ' + Math.max(0, bay.hold - hold).toFixed(1) + ' s'
}
