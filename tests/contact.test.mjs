import fs from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { makeWorld } from '../src/physics/physics.ts'
import { FixedStep } from '../src/physics/step.ts'
const idle = { throttle: 0, turn: 0, brake: false }
const dispose = (sim) => {
  sim.events.free()
  sim.world.free()
}
for (const [speed, angle, moving, hz] of [
  [3, 0, false, 60],
  [32, 0.52, true, 60],
  [32, 0.52, true, 15],
  [32, 0.52, true, 20],
  [27, -0.3, false, 8],
]) {
  test('physical contact ' + [speed, angle, moving, hz].join('/'), async () => {
    const s = await makeWorld([]),
      c = new FixedStep()
    const dx = Math.sin(angle),
      dz = -Math.cos(angle)
    s.setPose([0, 0], angle)
    s.body.setLinvel({ x: dx * speed, y: 0, z: dz * speed }, true)
    const person = s.npc(true),
      distance = speed < 5 ? 5 : 13,
      t = distance / speed
    person.spawn([dx * distance + (moving ? dz * t : 0), dz * distance - (moving ? dx * t : 0)])
    let nearest = Infinity
    for (let i = 0; i < hz * 2; i++)
      c.advance(1 / hz, () => {
        person.move(moving ? -dz : 0, moving ? dx : 0)
        s.tick(idle, 0, angle, false)
        const b = person.rigid.translation()
        nearest = Math.min(nearest, Math.hypot(b.x - s.state.x, b.z - s.state.z))
      })
    assert.ok(s.state.pedHits > 0)
    assert.ok(nearest > 1.7, 'overlap ' + nearest)
    assert.ok(person.rigid.isEnabled())
    dispose(s)
  })
}
test('dense pedestrian and vehicle contact, braking and recovery', async () => {
  const s = await makeWorld([])
  const people = Array.from({ length: 15 }, (_, i) => {
    const p = s.npc(true)
    p.spawn([(i % 5) - 2, -9 - Math.floor(i / 5)])
    return p
  })
  const car = s.npc()
  car.spawn([0, -17])
  s.setPose([0, 0], 0)
  s.body.setLinvel({ x: 0, y: 0, z: -21 }, true)
  for (let i = 0; i < 240; i++) {
    for (const p of people) p.move(0.01, 0)
    s.tick({ ...idle, brake: i > 30 }, 0, 0, false)
  }
  assert.ok(s.state.hits > 0 && s.state.damage > 0 && Math.abs(s.state.speed) < 1)
  for (const p of people) assert.ok(Number.isFinite(p.rigid.translation().x))
  s.setPose([10, 0], 0)
  car.spawn([10, -9])
  s.body.setLinvel({ x: 0, y: 0, z: -19 }, true)
  const hits = s.state.hits
  for (let i = 0; i < 70; i++) {
    car.drive(0, 0)
    s.tick(idle, 0, 0, false)
  }
  assert.ok(s.state.hits > hits && s.state.z > car.rigid.translation().z + 3.7)
  dispose(s)
})
test('camera sweep and repeated tile obstacle lifecycle', async () => {
  const s = await makeWorld([])
  s.setPose([0, 0], 0)
  const n = s.world.colliders.len()
  for (let i = 0; i < 25; i++) {
    const remove = s.obstacle(0, 4, 6, 0.13)
    s.tick(idle, 0, 0, false)
    assert.ok(s.cameraRange(0, 0, 1, 0, 1, 0, 7) < 3.9)
    remove()
    s.tick(idle, 0, 0, false)
    assert.equal(s.cameraRange(0, 0, 1, 0, 1, 0, 7), 7)
    assert.equal(s.world.colliders.len(), n)
  }
  dispose(s)
})
test('bounded catch-up, turning, handbrake and long-run stability', async () => {
  const s = await makeWorld([]),
    clock = new FixedStep()
  let n = 0
  clock.advance(1.7, () => n++)
  assert.equal(n, 15)
  assert.ok(clock.dropped > 1)
  s.setPose([0, 0], 0)
  for (let i = 0; i < 140; i++) s.tick({ turn: 0.6, throttle: 1, brake: false }, 0.6, 0, false)
  assert.ok(s.state.x > 4)
  for (let i = 0; i < 36000; i++) s.tick({ ...idle, brake: true }, 0.6, 0, false)
  assert.ok(Number.isFinite(s.state.x) && Math.abs(s.state.speed) < 0.02)
  dispose(s)
})
test('controller walks over a low step and ramp, stops before tall barrier', async () => {
  const s = await makeWorld([])
  s.setPose([0, 0], Math.PI / 2, true)
  s.obstacle(2, 0, 1, 3, 0, 0.14, 0)
  s.obstacle(4, 0, 2, 3, 0, 0.25, -0.07, 0.135)
  s.obstacle(7, 0, 0.4, 3, 0, 2, 0)
  let high = 0
  for (let i = 0; i < 280; i++) {
    s.tick({ ...idle, throttle: 1 }, 0, Math.PI / 2, false)
    high = Math.max(high, s.state.y)
  }
  assert.ok(s.state.x > 6 && s.state.x < 6.6 && high > 0.9, JSON.stringify([s.state, high]))
  dispose(s)
})
test('same Rapier integration at low-end frame cadences, including frame spikes', async () => {
  const results = []
  for (const { hz } of JSON.parse(fs.readFileSync('tests/profiles.json', 'utf8'))) {
    const sim = await makeWorld([]),
      time = new FixedStep()
    sim.setPose([0, 0], 0)
    const actor = sim.npc(true)
    actor.spawn([0, -12])
    let ticks = 0
    for (let i = 0; i < hz * 3; i++)
      time.advance(i === 1 ? 0.49 : 1 / hz, () => {
        if (ticks++ >= 180) return
        actor.move(0.25, 0)
        sim.tick({ ...idle, throttle: 1 }, 0.7, 0, false)
      })
    assert.ok(ticks >= 180 && sim.state.pedHits > 0)
    results.push([sim.state.z, sim.state.speed, actor.rigid.translation().z])
    dispose(sim)
  }
  assert.deepEqual(results[0], results[1])
  assert.deepEqual(results[1], results[2])
})

test('reset after crouch restores standing capsule and foot contact never issues a traffic penalty', async () => {
  const s = await makeWorld([])
  s.setPose([0, 0], 0, true)
  s.toggleCrouch()
  assert.ok(s.state.crouch)
  s.setPose([0, 0], 0, false)
  s.setPose([0, 0], 0, true)
  const foot = s.body.collider(1)
  assert.ok(Math.abs(foot.halfHeight() - 0.48) < 1e-4)
  const other = s.npc(true)
  other.spawn([0, -1.4])
  for (let i = 0; i < 65; i++) {
    other.move(0, 0)
    s.tick({ ...idle, throttle: 1 }, 0, 0, false)
  }
  assert.ok(s.state.hits > 0)
  assert.equal(s.state.pedHits, 0)
  assert.equal(s.state.damage, 0)
  dispose(s)
})
test('NPC driver brakes on a pedestrian collision despite continuous AI throttle', async () => {
  const s = await makeWorld([])
  s.setPose([0, 0], 0, true)
  const car = s.npc()
  car.spawn([0, 10])
  let stop = false
  for (let i = 0; i < 48; i++) {
    car.drive(18, 0)
    s.tick(idle, 0, 0, false)
    if (s.state.hits && Math.abs(car.rigid.linvel().z) < 0.1) stop = true
    assert.ok(car.rigid.translation().z - s.state.z > 2.2)
  }
  assert.ok(s.state.hits && stop)
  assert.equal(s.state.pedHits, 0)
  dispose(s)
})
test('foot brake overrides throttle without shifting into reverse', async () => {
  const s = await makeWorld([])
  s.setPose([0, 0], 0)
  for (let i = 0; i < 60; i++) s.tick({ ...idle, throttle: 1 }, 0, 0, false)
  assert.ok(s.state.speed > 5)
  for (let i = 0; i < 85; i++) s.tick({ ...idle, throttle: 1, service: true }, 0, 0, false)
  assert.ok(Math.abs(s.state.speed) < 0.01)
  dispose(s)
})
