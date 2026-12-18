import test from 'node:test'
import assert from 'node:assert/strict'
import { gait } from '../src/physics/gait.ts'
import { sole } from '../src/audio/sole.ts'
test('same foot contacts at 30/60/120 Hz, no idle or airborne retrigger, single landing', () => {
  for (const hz of [30, 60, 120]) {
    for (const [v, n] of [
      [0, 0],
      [1.12, 17],
      [2.32, 23],
      [5.9, 34],
      [7.5, 35],
    ]) {
      const g = gait()
      for (let i = 0; i < hz * 10; i++) g.advance(1 / hz, v / hz, false, v === 1.12)
      assert.equal(g.serial, n)
      for (let i = 0; i < hz; i++) g.advance(1 / hz, 4 / hz, true, false)
      assert.equal(g.serial, n)
      for (let i = 0; i < hz; i++) g.advance(1 / hz, 0, false, false)
      assert.equal(g.serial, n + 1)
      assert.ok(g.landing)
      g.reset()
      assert.equal(g.phase, 0)
    }
  }
})
test('all heel, toe and wet textures start/end silent, normalized, varied and bounded', () => {
  for (const rate of [44100, 48000]) {
    const set = new Set()
    for (let i = 0; i < 16; i++) {
      const data = sole(rate, i % 8, i >= 8)
      assert.equal(Math.abs(data[0]) + Math.abs(data.at(-1)), 0)
      assert.equal(Math.max(...data.map(Math.abs)), 1)
      set.add(data[Math.round(rate * 0.079)])
    }
    assert.equal(set.size, 16)
  }
})
