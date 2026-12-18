import test from 'node:test'
import assert from 'node:assert/strict'
import { link, releaseForward, selectTablet } from '../tools/tablet-link.mjs'
test('disconnect rejects in-flight evaluations and never sends to a replacement process', async () => {
  const ws = Object.assign(new EventTarget(), { readyState: 1, send() {} })
  const send = link(ws)
  const results = Promise.allSettled([send('A'), send('B')])
  ws.dispatchEvent(new Event('close'))
  for (const r of await results) assert.match(r.reason.message, /disconnected/)
  await assert.rejects(send('C'), /disconnected/)
})
test('timeout ends this CDP session and does not delay subsequent diagnostics', async () => {
  const ws = Object.assign(new EventTarget(), { readyState: 1, send() {} })
  const request = link(ws, 8)
  await assert.rejects(request('failed'), /Timeout failed/)
  await assert.rejects(request('logs'), /Timeout failed/)
})
test('cleanup only removes an exact serial, port and process match', () => {
  const removed = []
  for (const row of [
    '',
    'x tcp:9 localabstract:webview_devtools_remote_10',
    'y tcp:9 localabstract:webview_devtools_remote_11',
    'y tcp:9 localabstract:webview_devtools_remote_10',
  ]) {
    releaseForward((...args) => (args[1] === '--list' ? row : removed.push(args)), 'y', '9', 10)
  }
  assert.deepEqual(removed, [['forward', '--remove', 'tcp:9']])
})

test('USB and TLS routes for a single Y700 favor wireless, explicit transport is respected', () => {
  const rows = [
    'pad1 device model:TB324ZC',
    '10.0.0.1:34901 device model:TB324ZC',
    'phone device model:OTHER',
    '10.0.0.1:33763 offline model:TB324ZC',
  ].join('\n')
  assert.equal(
    selectTablet(rows, () => 'pad1'),
    '10.0.0.1:34901',
  )
  assert.equal(
    selectTablet(rows, () => 'pad1', 'pad1'),
    'pad1',
  )
  assert.equal(
    selectTablet(rows.replace('10.0.0.1:34901', 'adb-id._adb-tls-connect._tcp'), () => 'pad1'),
    'adb-id._adb-tls-connect._tcp',
  )
  assert.throws(() => selectTablet(rows, (id) => id), /Ambiguous/)
  assert.throws(() => selectTablet(rows, () => 'unknown'), /Ambiguous/)
  assert.throws(() => selectTablet(rows, () => 'pad1', 'phone'), /ANDROID_SERIAL/)
  assert.throws(() => selectTablet('pad1 unauthorized model:TB324ZC', () => 'pad1'), /No authorized/)
})
