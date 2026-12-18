import { clamp } from '../geo/geo.ts'
import { H } from './step.ts'
// Quarter-car model in metres around static equilibrium.
// Wheel order is left front, left rear, right front, right rear.
export function suspension() {
  const corners = [
    [-0.91, -1.39],
    [-0.91, 1.4],
    [0.91, -1.39],
    [0.91, 1.4],
  ].map(([x, z]) => ({ x, z, road: 0, y: 0, velocity: 0, load: 1 }))
  const pose = { pitch: 0, roll: 0, heave: 0, grip: 1, corners }
  function reset() {
    for (const c of corners) Object.assign(c, { road: 0, y: 0, velocity: 0, load: 1 })
    Object.assign(pose, { pitch: 0, roll: 0, heave: 0, grip: 1 })
  }
  function step(forward: number, lateral: number, sample: (x: number, z: number) => number) {
    let sum = 0,
      roll = 0,
      pitch = 0,
      grip = 0
    for (const c of corners) {
      c.road = clamp(sample(c.x, c.z), -0.13, 0.18)
      const load = clamp(1 + Math.sign(c.z) * forward * 0.03 - Math.sign(c.x) * lateral * 0.046, 0.15, 1.85)
      const spring = (c.road - c.y) * 34000 - c.velocity * 3550
      c.velocity += H * (spring / 370 - 9.81 * (load - 1))
      c.y = clamp(c.y + c.velocity * H, -0.14, 0.2)
      c.load = clamp(1 + spring / 3630, 0.1, 2.2)
      sum += c.y
      roll += Math.sign(c.x) * c.y
      pitch -= Math.sign(c.z) * c.y
      grip += Math.sqrt(c.load)
    }
    pose.heave = sum / 4
    pose.pitch = pitch / 5.58
    pose.roll = roll / 3.64
    pose.grip = clamp(grip / 4, 0.58, 1)
  }
  return { pose, step, reset }
}
