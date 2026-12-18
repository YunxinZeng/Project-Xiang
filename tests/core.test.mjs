import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { partition, area, dist, stops, project } from '../src/geo/geo.ts'
import { route, lengthOf, steerTo } from '../src/geo/navigation.ts'
import { makeWorld } from '../src/physics/physics.ts'
const city = JSON.parse(readFileSync('public/xiang.json', 'utf8'))
const { lines, tiles } = partition(city)
test('OSM landmarks, orientation and heights', () => {
  for (const [id, h] of [
    [527545453, 452],
    [527545451, 315],
    [527545435, 60],
  ]) {
    const b = city.buildings.find((b) => b.id === id)
    assert.equal(b.h, h)
    assert.ok(area(b.p) > 1900)
  }
  for (const name of ['黄兴中路', '五一大道', '坡子街', '解放西路', '黄兴路步行街'])
    assert.ok(lines.some((s) => s.r.n === name))
  assert.ok(city.parks.some((p) => p.n === '湘江' && p.p.length > 20))
  assert.ok(tiles.length > 100 && city.buildings.length > 3000)
})
test('longitude and latitude scaling is in metres, east positive and north negative', () => {
  assert.ok(city.east > 98000 && city.east < 98500)
  assert.ok(city.north > 110700 && city.north < 111000)
  const road = lines.find((s) => s.a[0] === -124.89)
  assert.ok(road)
  assert.equal(dist(project(road.a, road), road.a), 0)
})
test('directed routing respects one-way streets and pedestrian shortcuts', () => {
  const segment = { a: [0, 0], b: [0, 100], l: 100, dx: 0, dz: 1, r: { one: true, walk: false } }
  assert.deepEqual(route([0, 75], [0, 30], [segment], false), [])
  assert.equal(lengthOf(route([0, 75], [0, 30], [segment], true)), 45)
  const walk = { ...segment, r: { one: false, walk: true } }
  assert.deepEqual(route([0, 25], [0, 90], [walk], false), [])
  assert.equal(lengthOf(route([0, 25], [0, 90], [walk], true)), 65)
})
test('six destinations connected in both modes from spawn', () => {
  for (const { p } of stops)
    for (const walk of [true, false]) {
      const path = route([-125.9, -129], p, lines, walk)
      assert.ok(path.length > 1)
      assert.ok(dist(path.at(-1), p) < 60)
    }
})
test('Rapier CCD and switchable capsule stop at IFS west facade', async () => {
  const sim = await makeWorld(tiles)
  try {
    for (const walk of [false, true]) {
      sim.setPose([-99, 0], Math.PI / 2, walk)
      for (let i = 0; i < 420; i++) sim.tick({ turn: 0, throttle: 1, brake: false }, 0.7, Math.PI / 2, true)
      assert.ok(sim.state.x < -74 && sim.state.x > -84)
    }
    assert.ok(sim.state.hits > 0)
  } finally {
    sim.events.free()
    sim.world.free()
  }
})
test('closed-loop route following takes Huangxing turn without wall penetration', async () => {
  const sim = await makeWorld(tiles)
  const target = stops[2].p
  try {
    sim.setPose([-125.9, -129], Math.PI + 0.024)
    const s = sim.state
    let nav = []
    for (let i = 0; i < 3000; i++) {
      const p = [s.x, s.z]
      if (i % 5 === 0) nav = route(p, target, lines, false)
      if (lengthOf(nav) < 5) break
      const err = steerTo(p, s.yaw, s.speed, nav)
      const turn = Math.min(1, Math.max(-1, err * 2.55))
      const goal = Math.min(14 / (1 + Math.abs(err) * 2.4), Math.sqrt(Math.max(0, lengthOf(nav) - 2) * 10))
      sim.tick(
        { turn, throttle: Math.max(-1, Math.min(1, (goal - s.speed) * 0.83)), brake: false },
        0.74,
        0,
        false,
      )
    }
    assert.ok(dist([s.x, s.z], target) < 8)
    assert.equal(s.hits, 0)
  } finally {
    sim.events.free()
    sim.world.free()
  }
})
