import test from 'node:test'
import assert from 'node:assert/strict'
import { gestures, slots, validSlots, followTime } from '../src/input/classic.ts'
import { partition } from '../src/geo/geo.ts'
import { jobs } from '../src/missions/jobs.ts'
function trial() {
  const events = []
  const pad = gestures((a) => events.push(a))
  const send = (time, pressed = [], walk = false, v = 0) =>
    pad.update(
      Array.from({ length: 16 }, (_, i) => Number(pressed.includes(i))),
      time,
      walk,
      v,
    )
  return { events, send, clear: pad.clear }
}
test('metro entrance height precedes partition only on desktop, and respects local edits', () => {
  const city = (modified = false) => ({
    roads: [],
    buildings: [
      {
        id: 1182862291,
        k: 'transportation',
        h: 0,
        modified,
        p: [
          [-115.94, 229.39],
          [-108.8, 229.67],
          [-109.4, 245.22],
          [-116.54, 244.94],
        ],
      },
    ],
    facilities: [{ id: 12987075915, k: 'metro', p: [[-112.09, 237.17]] }],
  })
  const read = (c, desktop) => partition(c, desktop).tiles[0].blocks[0]
  assert.equal(read(city(), true).h, 4.2)
  assert.equal(read(city(), false).h, 13.6)
  assert(!read(city(true), true).stationExit)
  const edited = city()
  edited.facilities[0].modified = true
  assert(!read(edited, true).stationExit)
})
test('LB has exclusive tap/hold actions and scan modifiers are consumed', () => {
  const { events, send } = trial()
  send(0, [4])
  send(125)
  send(300, [4])
  send(580, [4])
  send(630, [4, 5])
  send(670, [4, 2])
  send(730, [4, 11])
  send(770)
  assert.deepEqual(events, ['phone', 'peek', 'peekPage', 'peekInfo', 'peekTag', 'peekOff'])
})
test('R3 rear view, photo chord and exit speed interlock', () => {
  const { events, send } = trial()
  send(0, [11])
  send(300, [11])
  send(330)
  send(450, [11])
  send(505, [10, 11])
  send(590)
  send(600, [1])
  send(670)
  send(700, [1])
  send(900, [1], false, 3)
  send(1250)
  send(1300, [1])
  send(1800, [1])
  send(1870)
  assert.deepEqual(events, ['rear', 'rearOff', 'photo', 'moving', 'exitSeat'])
})
test('canceling menu gestures clears pending state, walk and ride use distinct B', () => {
  const { events, send, clear } = trial()
  send(0, [4])
  clear()
  send(999)
  send(1300, [1], true)
  send(1800, [], true)
  send(1900, [0])
  send(2100)
  assert.deepEqual(events, ['crouch', 'Space', '-Space'])
})
test('custom slots must be a complete permutation preserving axes, phone and pause', () => {
  const base = slots({})
  assert(validSlots(base))
  assert.deepEqual(slots({ Space: 1, crouch: 0 }).slice(0, 2), [1, 0])
  assert.deepEqual(slots({ phone: 0, Space: 4 }), base)
  assert.deepEqual(slots({ Pause: 1, crouch: 9 }), base)
  assert.deepEqual(slots({ F: 2 }), base)
})
test('look persists at rest and in reverse at low speed, then waits for continuous motion', () => {
  assert.equal(followTime(0, 10, -3, 'moving', 2.5, false), 2.5)
  assert.equal(followTime(2.5, 2, 8, 'moving', 2.5, false), 0.5)
  assert.equal(followTime(0.1, 0.2, 13, 'moving', 2.5, false), 0)
  assert.equal(followTime(0.1, 3, 24, 'manual', 2.5, false), 2.5)
  assert.equal(followTime(0.1, 0.2, 0, 'always', 2.5, false), 0)
})
test('race requires finite forward crossings, wrong way and sideways misses do not score', () => {
  const j = {
    id: 'trial',
    steps: [
      [0, 10, 's'],
      [-20, 10, 'w'],
    ],
    startAt: [0, 0],
    gateAxes: ['south', 'west'],
    seconds: 99,
    name: 'trial',
    reward: 10,
  }
  const g = jobs([j])
  g.start(j)
  for (const p of [
    [12, 8],
    [12, 13],
    [0, 9],
  ])
    assert.equal(g.update(0.2, p, 14, true), undefined)
  assert.equal(g.update(0.2, [0, 11], 14, true).result, '继续')
  assert.equal(g.update(0.1, [-20, 10], 12, true, false, 0, 12, true), undefined)
  g.update(0.1, [0, 10], 10, true)
  const out = g.update(1.2367, [-25, 10], 10, true)
  assert.deepEqual(out.splits, [0.8, 2.237])
  assert.equal(out.time, g.p.best.trial)
  assert.equal(out.time, out.splits[1])
})
