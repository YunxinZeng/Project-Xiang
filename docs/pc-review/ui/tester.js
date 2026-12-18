let testPointer = -1
const pressing = new Map()
function resetTester() {
  pressing.clear()
  testPointer = -1
}
document.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.bind')
  if (!el || !layout() || sub !== 'test' || e.button !== 0) return
  testPointer = Number(el.dataset.do.slice(4))
  el.setPointerCapture(e.pointerId)
})
for (const kind of ['pointerup', 'pointercancel', 'lostpointercapture'])
  document.addEventListener(kind, () => (testPointer = -1))
function testRule(cmd) {
  switch (cmd) {
    case 1:
      if (mode !== 1) return [450, '提前松开，已取消', mode ? '停稳还车' : '停稳下车']
      break
    case 3:
      return [350, '未打开轮盘', '打开工具轮盘']
    case 4:
      return [280, '固定显示星笺', '街区速览', '速览已收起']
    case 5:
      if (mode !== 1) return [350, '切换电台', '选择频道']
      break
    case 11:
      if (mode !== 1) return [280, '镜头回正', '查看后方', '恢复观察角度']
      break
    case 13:
      return [350, '城市任务', '通讯录']
    case 15:
      if (mode === 1) return [350, '呼车', '打开车库']
  }
  return [0, mapping[cmd][mode] || mapping[cmd][0]]
}
// Simulates the proposed input layer only. Never dispatch a game command.
function sampleTest(values, now) {
  const out = $('#outcome')
  if (!out) return
  const show = (id, message) => (out.textContent = padKey[id] + '　/　' + message)
  for (let i = 0; i < values.length; i++) {
    if (values[i] > (i === 6 || i === 7 ? edit.trigger / 100 : 0.5) && !pressing.has(i)) {
      pressing.set(i, { since: now, done: false })
    }
  }
  const left = pressing.get(10),
    right = pressing.get(11)
  if (left && right && !left.done && !right.done && Math.abs(left.since - right.since) <= 100) {
    left.done = right.done = true
    out.textContent = 'L3 + R3　/　拍照模式　 ·　单键已拦截'
  }
  const phone = pressing.get(edit.bind.indexOf(4))
  for (const [i, entry] of pressing) {
    const down = values[i] > (i === 6 || i === 7 ? edit.trigger / 100 : 0.5)
    const dt = now - entry.since,
      cmd = edit.bind[i]
    const [ms, tap, hold, end] = testRule(cmd)
    if (!entry.done) {
      const scanned = phone?.active && { 2: '查看详情', 5: '切换速览页', 11: '标记目标' }[cmd]
      if (scanned) {
        entry.done = true
        show(i, scanned)
      } else if (!down) {
        show(i, ms && dt >= ms ? end || hold : tap)
      } else if ((i === 10 || i === 11) && dt < 100) continue
      else if (dt >= ms) {
        entry.active = ms > 0
        entry.done = true
        show(i, ms ? hold : tap)
      } else show(i, '长按　' + Math.round((100 * dt) / ms) + '%')
    }
    if (!down) {
      if (entry.active && end) show(i, end)
      pressing.delete(i)
    }
  }
}
