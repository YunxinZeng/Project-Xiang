import { test } from 'node:test'
import assert from 'node:assert/strict'
import { life, account, photograph, tea, migrateLife } from '../src/missions/life.ts'
import { makeWorld } from '../src/physics/physics.ts'
import { suspension } from '../src/physics/suspension.ts'
test('photo commission, wallet, old-save fallback and one-time rewards', () => {
  const p = { coins: 0 }
  const l = life(p)
  l.story = 1
  assert.equal(tea(p, true), false)
  photograph(p, '长沙街头')
  assert.equal(l.story, 1)
  photograph(p, '国金观景台')
  photograph(p, '国金观景台')
  assert.equal(p.coins, 80)
  assert.equal(l.story, 2)
  assert.equal(tea(p, true), true)
  assert.ok(l.jacket)
  assert.equal(p.coins, 148)
  assert.equal(tea(p, true), true)
  assert.equal(p.coins, 136)
  assert.equal(account(p, 'no debt', -150), false)
  assert.equal(
    l.log.reduce((n, [, v]) => n + v, 0),
    p.coins,
  )
  assert.deepEqual(life(JSON.parse(JSON.stringify(p))), l)
})
test('old L7 photos keep the guide and cannot award a second first photo after loading', () => {
  const p = { coins: 15 }
  migrateLife(p)
  assert.equal(p.life, undefined)
  const l = life(p)
  l.photos = ['湘水双环', '中山亭']
  l.log = [['湘水双环 · 首拍', 15]]
  l.messages = ['拍摄湘水双环']
  l.story = 1
  migrateLife(p)
  migrateLife(p)
  assert.deepEqual(l.photos, ['国金观景台', '中山亭'])
  assert.deepEqual(l.messages, ['拍摄国金观景台'])
  photograph(p, '国金观景台')
  assert.equal(p.coins, 80)
  assert.equal(l.story, 2)
  assert.deepEqual(l.log.at(-1), ['湘水双环 · 首拍', 15])
})
test('L7 floor and rail retain a walking character through a jump', async () => {
  const sim = await makeWorld([])
  sim.obstacle(0, 0, 16, 16, 0, 0.25, 60)
  sim.obstacle(0, -7.8, 16, 0.3, 0, 1.65, 60.2)
  sim.setPose([0, 0], 0, true, 60.25)
  let top = 0
  for (let i = 0; i < 230; i++) {
    sim.tick({ throttle: 1, turn: 0, brake: i === 20 }, 0, 0, true)
    top = Math.max(top, sim.state.y)
    assert.ok(sim.state.y > 60.9)
  }
  assert.ok(top > 61.9 && top < 62.4)
  assert.ok(sim.state.z > -7.7 && sim.state.z < -6.7)
  assert.ok(Math.abs(sim.state.y - 61.06) < 0.05)
  sim.events.free()
  sim.world.free()
})
test('quarter springs respond independently to road height and load transfer', () => {
  const s = suspension()
  for (let n = 0; n < 120; n++) s.step(0, 0, (x, z) => (x < 0 && z < 0 ? 0.1 : 0))
  assert.ok(Math.abs(s.pose.corners[0].y - 0.1) < 0.001)
  assert.ok(s.pose.corners.slice(1).every((a) => a.y === 0))
  s.reset()
  for (let n = 0; n < 90; n++) s.step(-8, 4, () => 0)
  assert.ok(s.pose.corners[0].load > s.pose.corners[1].load && s.pose.corners[0].load > s.pose.corners[2].load)
  assert.ok(s.pose.grip <= 1 && s.pose.grip > 0.6)
})
test('crouched collider cannot stand into a ceiling', async () => {
  const sim = await makeWorld([])
  sim.setPose([0, 0], 0, true)
  sim.toggleCrouch()
  const remove = sim.obstacle(0, 0, 4, 4, 0, 0.2, 1.35)
  sim.tick({ throttle: 0, turn: 0, brake: false }, 0, 0, false)
  sim.toggleCrouch()
  assert.ok(sim.state.crouch)
  remove()
  sim.tick({ throttle: 0, turn: 0, brake: false }, 0, 0, false)
  sim.toggleCrouch()
  assert.equal(sim.state.crouch, false)
  sim.events.free()
  sim.world.free()
})
