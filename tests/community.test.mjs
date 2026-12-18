import assert from 'node:assert/strict'
import { test } from 'node:test'
import fs from 'node:fs'
import { jobs } from '../src/missions/jobs.ts'
import { validate, checkModel, apply } from '../src/geo/contributions.ts'
const load = (n) => JSON.parse(fs.readFileSync('public/content/' + n + '.json', 'utf8'))
test('deadline, parked pickup, no double payout or duplicate stamp', () => {
  const list = load('missions'),
    j = jobs(list)
  j.start(list[0])
  assert.equal(j.update(35, [-126, -129], 0, true).result, '超时')
  const order = list.find((a) => a.id === 'order')
  j.start(order)
  const a = order.steps[0].slice(0, 2),
    b = order.steps[1].slice(0, 2)
  for (const args of [
    [4, true, true],
    [0, false, true],
    [0, true, false],
  ])
    assert.equal(j.update(1, a, ...args), undefined)
  assert.equal(j.update(1, a, 0, true, true).result, '继续')
  assert.equal(j.update(1, b, 0, true, true).result, '完成')
  assert.equal(j.update(0, b, 0, true, true), undefined)
  j.stamp('坡子街')
  assert.equal(j.stamp('坡子街'), false)
  assert.equal(j.p.coins, 135)
})
test('district identity, geometry, model safety and edit replacement', () => {
  const d = load('district')
  d.changes = [
    {
      layer: 'buildings',
      entity: {
        id: -1,
        n: 'sample',
        k: 'retail',
        h: 12,
        p: [
          [0, 0],
          [9, 0],
          [9, 8],
          [0, 8],
        ],
      },
    },
  ]
  const city = { buildings: [], roads: [], facilities: [] }
  apply(city, d)
  apply(city, d)
  assert.equal(city.buildings.length, 1)
  assert.throws(() => validate({ ...d, version: 0 }))
  assert.throws(() => validate({ ...d, changes: [...d.changes, ...d.changes] }))
  d.changes[0].entity.p = [
    [0, 0],
    [8, 8],
    [9, 0],
    [0, 9],
  ]
  assert.throws(() => validate(d))
  const doc = { asset: { version: '2.0' }, meshes: [{}], images: [{ uri: 'https://example.org/test.jpg' }] }
  assert.throws(() => checkModel('data:application/octet-stream;base64,' + btoa(JSON.stringify(doc))))
})
