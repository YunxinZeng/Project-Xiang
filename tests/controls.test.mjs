import test from 'node:test'
import assert from 'node:assert/strict'
import { radial, aim } from '../src/input/axes.ts'
import { FixedStep, H } from '../src/physics/step.ts'
import { route, lengthOf } from '../src/geo/navigation.ts'
test('control curves respect dead zone and circular limits', () => {
  assert.deepEqual(radial(0.06, 0.06, 0.14), [0, 0])
  assert.ok(Math.abs(Math.hypot(...radial(1, 1, 0.1)) - 1) < 1e-7)
  assert.ok(radial(0.3, 0, 0.12)[0] < radial(0.6, 0, 0.12)[0])
})
test('same one second stick, pointing displacement and one rising edge at 30/60/120', () => {
  const trace = (fps) => {
    const clock = new FixedStep()
    let x = 0,
      yaw = 0,
      pitch = 0,
      count = 0,
      held = false
    for (let i = 0; i < fps; i++) {
      const active = i / fps >= 0.2 && i / fps < 0.6
      if (active && !held) count++
      held = active
      const [dx, dy] = aim(240 / fps, 50 / fps, 0.54, -0.6, 1 / fps, 1)
      yaw += dx
      pitch += dy
      clock.advance(1 / fps, () => {
        x += radial(0.8, 0.8, 0.14)[0] * H * 2.32
      })
    }
    return [x, yaw, pitch, count].map((n) => +n.toFixed(6))
  }
  assert.equal(trace(30)[3], 1)
  assert.deepEqual(trace(30), trace(60))
  assert.deepEqual(trace(60), trace(120))
})
test('successive projections preserve one-way and separate walking network', () => {
  const lines = [{ a: [0, 0], b: [10, 0], l: 10, dx: 1, dz: 0, r: { one: true } }]
  for (const x of [1, 3, 6, 7, 1]) {
    assert.equal(lengthOf(route([x, 0], [9, 0], lines, false)), 9 - x)
    assert.deepEqual(route([9, 0], [x, 0], lines, false), [])
    assert.equal(lengthOf(route([9, 0], [x, 0], lines, true)), 9 - x)
  }
})
