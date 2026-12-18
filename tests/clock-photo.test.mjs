import test from 'node:test'
import assert from 'node:assert/strict'
import { clockPhoto, life } from '../src/missions/life.ts'
test('morning/evening collection survives JSON and pays once, with exclusive upper time limits', () => {
  const old = { coins: 4 }
  life(old)
  for (const h of [5.99, 12, 16.99, 22]) assert.equal(clockPhoto(old, h), false)
  assert.equal(old.life.clockShots, undefined)
  for (const h of [6, 10, 11.99]) assert.equal(clockPhoto(old, h), false)
  const p = JSON.parse(JSON.stringify(old))
  assert.equal(clockPhoto(p, 17), true)
  for (const h of [17, 21.99, 10]) assert.equal(clockPhoto(p, h), false)
  assert.equal(p.coins, 94)
  assert.equal(p.life.log.length, 1)
})
