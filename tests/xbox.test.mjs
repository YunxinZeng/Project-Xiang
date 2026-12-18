import { padPicker, padReleaseGate } from '../src/input/pads.ts'
import assert from 'node:assert/strict'
import test from 'node:test'
import { detectLegend, buttonName, keycap } from '../src/input/legend.ts'
test('Windows and browser-standard positions use Xbox legends, never raw B numbers', () => {
  for (const id of [
    'XInput STANDARD GAMEPAD',
    'Xbox 360 Controller (XInput STANDARD GAMEPAD)',
    'Xbox Wireless Controller',
    'GameSir adapter',
    '',
  ]) {
    const layout = detectLegend({ id, mapping: 'standard' })
    assert.equal(layout, 'xbox')
    const keys = Array.from({ length: 16 }, (_, i) => buttonName(i, layout))
    assert.deepEqual(keys, [
      'A',
      'B',
      'X',
      'Y',
      'LB',
      'RB',
      'LT',
      'RT',
      'View',
      'Menu',
      'LS',
      'RS',
      '↑',
      '↓',
      '←',
      '→',
    ])
    for (let i = 0; i < 16; i++) assert.match(keycap(i, layout), new RegExp('data-button="' + i + '"'))
  }
})
test('Unknown raw input is not identified as Xbox. Keep other layouts separate', () => {
  assert.equal(detectLegend({ id: 'GameSir adapter', mapping: '' }), 'numbers')
  assert.equal(detectLegend({ id: 'Xbox Controller (raw)', mapping: '' }), 'numbers')
  assert.equal(buttonName(7, 'numbers'), '键 8')
  assert.equal(
    detectLegend({
      id: 'Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)',
      mapping: 'standard',
    }),
    'ps',
  )
  assert.equal(buttonName(0, 'ps'), '×')
  assert.equal(buttonName(0, 'switch'), 'B')
  assert.equal(keycap(99, 'xbox'), '')
})

const mock = (index) => ({
  index,
  id: 'Xbox Wireless Controller',
  connected: true,
  mapping: 'standard',
  axes: [0, 0, 0, 0],
  buttons: Array.from({ length: 18 }, () => ({ value: 0 })),
})
const order = [0, 1, 2, 3]
test('idle receivers, sparse slots, manual lock and per-controller intent', () => {
  const first = mock(0),
    xbox = mock(3)
  const pick = padPicker()
  let current = ''
  const poll = (lock = -1) => {
    const pad = pick([first, xbox], lock, current, order)
    current = pad.id
    return pad.pad.index
  }
  assert.equal(poll(), 0)
  xbox.axes[3] = 0.13
  assert.equal(poll(), 0)
  xbox.buttons[7].value = 0.38
  assert.equal(poll(), 3)
  first.axes[0] = 0.2
  assert.equal(poll(), 3)
  first.buttons[0].value = 1
  assert.equal(poll(3), 3)
  assert.equal(poll(0), 0)
  assert.equal(pick([], 0, current, order), undefined)
  assert.equal(pick([xbox], 0, current, order).pad.index, 3)
})
test('hotplug and menu close block stale controls independently without blocking the rest of the pad', () => {
  const pad = mock(0),
    pick = padPicker(),
    gate = padReleaseGate()
  const sample = () => pick([pad], -1, '', order)
  const read = () => gate.filter(sample(), 0.14, 0.08)
  pad.axes[2] = 0.48
  for (const i of [3, 7, 17]) pad.buttons[i].value = 1
  gate.arm(sample(), 0.14, 0.08)
  pad.axes[0] = 0.9
  pad.buttons[0].value = 1
  const first = read()
  assert.deepEqual(first.axes, [0.9, 0, 0, 0])
  assert.deepEqual(first.values.filter(Boolean), [1])
  assert.equal(first.values[0], 1)
  pad.buttons[7].value = 0
  pad.axes[2] = 0
  read()
  pad.buttons[7].value = 0.86
  pad.axes[2] = -0.65
  const next = read()
  assert.equal(next.values[7], 0.86)
  assert.equal(next.axes[2], -0.65)
  assert.equal(next.values[3], 0)
})
