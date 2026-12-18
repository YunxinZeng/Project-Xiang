import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { jobs } from '../src/missions/jobs.ts'
import { alignment, parkingHint } from '../src/missions/parking.ts'
const list = JSON.parse(readFileSync('public/content/missions.json', 'utf8'))
const j = list.find((t) => t.id === 'parking')
const yaw = j.parkingYaw,
  to = j.steps.at(-1).slice(0, 2)
function approach() {
  const game = jobs(list)
  game.start(j)
  assert.equal(game.update(0.016, to, 0, true, false, yaw), undefined)
  assert.equal(game.update(0.05, j.steps[0], 5, true, false, yaw).result, '继续')
  return game
}
test('approach, stationary dwell, one payment and persistent unlock', () => {
  const game = approach()
  for (let i = 0; i < 11; i++) assert.equal(game.update(0.1, to, 0, true, false, yaw - 2 * Math.PI), undefined)
  const done = game.update(0.1, to, 0, true, false, yaw)
  assert.equal(done.result, '完成')
  assert.equal(game.p.coins, done.reward)
  assert.ok(game.p.best.parking > 0)
  assert.equal(game.update(0.1, to, 0, true, false, yaw), undefined)
  assert.equal(game.p.wins, 1)
})
test('foot, lateral slip, overhang, wrong direction and moving each reset parking dwell', () => {
  const game = approach()
  for (const [at, v, drive, angle, ground] of [
    [to, 0, false, yaw],
    [to, 0, true, yaw, 2],
    [[to[0] + 1, to[1]], 0, true, yaw],
    [to, 0, true, yaw + Math.PI],
    [to, -1, true, yaw],
    [[to[0], to[1] + 1.5], 0, true, yaw],
  ]) {
    game.update(0.08, to, 0, true, false, yaw)
    assert.ok(game.p.active.hold > 0)
    game.update(0.08, at, v, drive, false, angle, ground)
    assert.equal(game.p.active.hold, 0)
  }
  assert.equal(game.update(46, to, 0, true, false, yaw).result, '超时')
  assert.equal(game.p.best.parking, undefined)
  assert.equal(game.p.coins, 0)
})
test('angle wrap and longitudinal guidance follow the target direction', () => {
  assert.ok(alignment(to, to, yaw, yaw - 2 * Math.PI, 0).valid)
  assert.match(parkingHint(alignment([to[0], to[1] + 4], to, yaw, yaw, 0), 0), /倒车/)
  assert.match(parkingHint(alignment([to[0] + 3, to[1]], to, yaw, yaw, 0), 0), /向右/)
  assert.equal(alignment(to, to, yaw, NaN, 0).valid, false)
})
