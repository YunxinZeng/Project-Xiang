import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { jobs, endlessJob, medalOf, comboBonus, comboCap } from '../src/missions/jobs.ts'
import { partition, dist, rng } from '../src/geo/geo.ts'
import { route, lengthOf } from '../src/geo/navigation.ts'
const list = JSON.parse(readFileSync('public/content/missions.json', 'utf8'))
const city = JSON.parse(readFileSync('public/xiang.json', 'utf8'))
const { lines } = partition(city)
const sprint = list.find((j) => j.id === 'sprint')
const finish = (j, time) => {
  const g = jobs(list)
  g.start(j)
  let out
  for (const s of j.steps) out = g.update(time / j.steps.length, s.slice(0, 2), 0, true, true)
  return { g, out }
}
test('medal thresholds scale sprint reward and personal best only improves', () => {
  assert.equal(medalOf(28, 16), '金')
  assert.equal(medalOf(28, 22), '银')
  assert.equal(medalOf(28, 27), '铜')
  const gold = finish(sprint, 16)
  assert.equal(gold.out.medal, '金')
  assert.equal(gold.out.reward, Math.round(sprint.reward * 1.5))
  assert.equal(gold.out.record, true)
  assert.equal(gold.g.p.best.sprint, 16)
  // Slower second run in the same progress: no new record, best kept.
  let out
  gold.g.start(sprint)
  for (const s of sprint.steps) out = gold.g.update(26 / 3, s.slice(0, 2), 0, true, true)
  assert.equal(out.record, false)
  assert.equal(out.medal, '铜')
  assert.equal(gold.g.p.best.sprint, 16)
})
test('combo bonus stacks per consecutive win, caps, and resets on timeout or cancel', () => {
  const g = jobs(list)
  const order = list.find((j) => j.id === 'order')
  const run = () => {
    g.start(order)
    for (const s of order.steps) g.update(1, s.slice(0, 2), 0, true, true)
  }
  run()
  assert.equal(g.p.streak, 1)
  run()
  assert.equal(g.p.streak, 2)
  assert.equal(comboBonus(2), 10)
  assert.equal(comboBonus(comboCap + 4), 10 * comboCap)
  g.start(sprint)
  assert.equal(g.update(99, [-126, -129], 0, true).result, '超时')
  assert.equal(g.p.streak, 0)
  run()
  g.start(order)
  assert.equal(g.cancel().result, '取消')
  assert.equal(g.p.streak, 0)
  assert.equal(g.current(), undefined)
})
test('endless orders spawn near the player, stay routable and pay by distance', () => {
  const from = [-125.9, -129]
  const rand = rng(20261214)
  for (const taxi of [false, true]) {
    for (let i = 0; i < 6; i++) {
      const j = endlessJob(from, lines, rand, taxi)
      assert.ok(j, 'generator should find a reachable target')
      assert.ok(j.id.startsWith('endless'))
      assert.equal(j.taxi ?? false, taxi)
      assert.ok(j.reward >= 30 && Number.isInteger(j.reward))
      assert.deepEqual(j.steps[0].slice(0, 2), [-125.9, -129])
      const to = j.steps[1].slice(0, 2)
      const path = route(from, to, lines, false)
      assert.ok(path.length > 1)
      assert.ok(dist(from, to) > 150)
      assert.ok(dist(path.at(-1), to) < 0.09, 'destination must be on a driveable segment')
      const expect = Math.max(30, Math.round(lengthOf(path) / (taxi ? 9 : 14)))
      assert.ok(Math.abs(j.reward - expect) <= 6, 'fare should track road distance')
    }
  }
  // Deterministic with a seeded generator.
  const a = endlessJob(from, lines, rng(7)),
    b = endlessJob(from, lines, rng(7))
  assert.deepEqual(a, b)
})
test('endless job survives save round trip through progress.active.job', () => {
  const g = jobs(list, lines)
  const j = endlessJob([-125.9, -129], lines, rng(11))
  g.start(j)
  const copy = structuredClone(g.p)
  const h = jobs(list, lines)
  Object.assign(h.p, copy)
  assert.equal(h.current().name, j.name)
  assert.deepEqual(h.target(), j.steps[0].slice(0, 2))
  const to = j.steps[1].slice(0, 2)
  assert.equal(h.update(1, j.steps[0].slice(0, 2), 0, true, true).result, '继续')
  assert.equal(h.update(1, to, 0, true, true).result, '完成')
})
test('new liberation sprint route is fully routable leg by leg', () => {
  const j = list.find((a) => a.id === 'liberation')
  assert.ok(j && j.seconds > 0)
  let p = [-125.9, -129]
  for (const [x, z] of j.steps) {
    const path = route(p, [x, z], lines, false)
    assert.ok(path.length > 1)
    p = [x, z]
  }
})
