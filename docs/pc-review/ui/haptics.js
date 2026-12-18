// Standalone PC preview. Amplitude is a request, never a measurement of the motors.
const feedback = [
  [
    'rumble',
    '手柄震动',
    offon,
    1,
    '关闭后立即停震。试震只发送给当前手柄，离开此页、切出窗口或断开连接时停止。',
  ],
  [
    'strength',
    '整体强度',
    [0, 100, 5, '%'],
    75,
    '同时缩放低频和高频马达。选中此项试震会依次演示路面、制动、碰撞和手机反馈。',
  ],
  ['road', '路面与接缝', [0, 100, 5, '%'], 35, '过桥面接缝时，轮胎先后传来两下轻振。平整路面保持安静。'],
  ['braking', '制动与侧滑', [0, 100, 5, '%'], 55, '急刹时高频震动逐步减弱。低速挪车或停车按手刹时不震。'],
  ['impact', '碰撞冲击', [0, 100, 5, '%'], 80, '撞击瞬间低频最强，随后快速衰减。连续接触同一面墙只触发一次。'],
  ['shift', '换挡', [0, 100, 5, '%'], 45, '汽车换挡时短促顿挫。共享电动车没有挡位，骑行时不触发。'],
  [
    'interact',
    '手机与互动',
    [0, 100, 5, '%'],
    45,
    '星笺打开和标记目标用短振确认。扫码成功与完成交付可用两次短振区分。',
  ],
  [
    'bikeScale',
    '骑行强度',
    [0, 100, 5, '%'],
    65,
    '单独缩放电动车的路面、制动和碰撞反馈。手机与其他操作沿用通用强度。',
  ],
]
for (const [id, , , v] of feedback) defaults[id] = edit[id] = saved[id] = v
// [delay, duration, strong, weak] in ms and normalized amplitudes
const pulses = {
  road: [
    [0, 75, 0.36, 0.9],
    [166, 75, 0.26, 0.72],
  ],
  braking: [
    [0, 75, 0.5, 0.96],
    [112, 65, 0.43, 0.78],
    [210, 63, 0.35, 0.61],
    [310, 54, 0.24, 0.42],
  ],
  impact: [
    [0, 144, 1, 0.74],
    [145, 112, 0.67, 0.35],
    [259, 98, 0.29, 0.18],
  ],
  shift: [[0, 96, 0.8, 0.26]],
  interact: [[0, 65, 0.13, 0.92]],
}
let outputPad = null,
  motor = null,
  rumbleTimers = [],
  generation = 0,
  playingPattern = false,
  rumbleState = ''
function supported() {
  const a = outputPad?.vibrationActuator
  return !!(a?.playEffect && (!a.effects || Array.from(a.effects).includes('dual-rumble')))
}
function pattern(row, prefs = edit) {
  const id = feedback[row][0]
  const all = row < 2
  const sequence = all ? ['road', 'braking', 'impact', 'interact'] : id === 'bikeScale' ? ['road'] : [id]
  return sequence.flatMap((key, i) =>
    pulses[key].map(([at, len, a, b]) => {
      const bike = id === 'bikeScale' || (mode === 2 && ['road', 'braking', 'impact'].includes(key))
      const power = ((prefs.rumble * prefs.strength * prefs[key]) / 10000) * (bike ? prefs.bikeScale / 100 : 1)
      return [at + i * 505, len, a * power, b * power]
    }),
  )
}
function rumbleStatus() {
  const el = $('#hapticStatus')
  if (!el) return
  el.textContent =
    rumbleState ||
    (!edit.rumble
      ? '震动已关闭'
      : !outputPad
        ? '未连接手柄 · 仅预览波形'
        : supported()
          ? '手柄 ' + (outputPad.index + 1) + ' · 可请求双马达震动'
          : '此设备未提供双马达接口')
}
function stopFeedback() {
  generation++
  for (const timer of rumbleTimers) clearTimeout(timer)
  rumbleTimers = []
  playingPattern = false
  rumbleState = ''
  const a = motor
  motor = null
  if (a) {
    try {
      Promise.resolve(
        typeof a.reset === 'function'
          ? a.reset()
          : a.playEffect('dual-rumble', { duration: 0, weakMagnitude: 0, strongMagnitude: 0 }),
      ).catch(() => {})
    } catch {}
  }
  const line = $('#timeline')
  if (line) line.getAnimations().forEach((a) => a.cancel())
  rumbleStatus()
}
function emitSample(a, pulse, stamp) {
  const [, duration, strongMagnitude, weakMagnitude] = pulse
  if (!a || stamp !== generation || document.hidden || !document.hasFocus()) return
  motor = a
  const fail = () => {
    if (generation === stamp) {
      stopFeedback()
      rumbleState = '手柄未能执行震动，请检查连接'
      rumbleStatus()
    }
  }
  try {
    Promise.resolve(
      a.playEffect('dual-rumble', { duration, strongMagnitude, weakMagnitude, startDelay: 0 }),
    ).then((result) => {
      if (result === 'preempted' && generation === stamp) rumbleState = '上次脉冲已被覆盖'
    }, fail)
  } catch {
    fail()
  }
}
function phoneBuzz() {
  const prefs = trial ? edit : saved
  if (!supported() || !prefs.rumble || !prefs.strength || !prefs.interact) return
  stopFeedback()
  emitSample(outputPad.vibrationActuator, pattern(6, prefs)[0], generation)
}
function testFeedback() {
  if (sub !== 'haptic' || page !== 'settings') return
  if (playingPattern) {
    stopFeedback()
    return
  }
  stopFeedback()
  const seq = pattern(index)
  if (!seq.some((s) => s[2] || s[3]))
    return msg(edit.rumble ? '强度为零，请检查总强度与分项强度' : '请先开启手柄震动')
  const active = supported() ? outputPad.vibrationActuator : null,
    stamp = generation
  playingPattern = true
  rumbleState = active ? '已请求试震 · X 停止' : '仅预览波形 · 未向手柄输出'
  rumbleStatus()
  const total = seq.at(-1)[0] + seq.at(-1)[1] + 60
  $('#timeline').animate([{ left: '0%' }, { left: '100%' }], { duration: total, easing: 'linear' })
  if (active)
    for (const pulse of seq) {
      const send = () => emitSample(active, pulse, stamp)
      if (pulse[0]) rumbleTimers.push(setTimeout(send, pulse[0]))
      else send()
    }
  rumbleTimers.push(
    setTimeout(() => {
      if (generation === stamp) stopFeedback()
    }, total),
  )
}
function hapticPanel() {
  const row = feedback[index],
    seq = pattern(index),
    total = seq.at(-1)[0] + seq.at(-1)[1] + 60
  const wave = (n, y, color) =>
    Array.from({ length: 90 }, (_, i) => {
      const time = (total * (i + 0.5)) / 90
      const pulse = seq.find(([at, len]) => time >= at && time < at + len)
      const amp = pulse ? pulse[n] : 0,
        h = Math.max(1, amp * 43 * (0.9 + 0.1 * Math.sin(2.6 * i)))
      return (
        '<path stroke="' +
        color +
        '" opacity="' +
        (amp ? 1 : 0.28) +
        '" d="M' +
        (i * 5 + 2) +
        ' ' +
        (y - h) +
        'v' +
        h * 2 +
        '"/>'
      )
    }).join('')
  return (
    '<div class="columns"><div class="list"><h2>手柄震动　 /　' +
    modes[mode] +
    '</h2>' +
    feedback
      .map((a, i) =>
        button(
          'row' + i,
          '<span>' + a[1] + '</span><span class="val">' + value(a) + '</span>',
          'row pick ' + (i === index ? 'on' : ''),
        ),
      )
      .join('') +
    '</div>' +
    '<aside class="detail"><div class="hapticScope"><div class="flex between"><b class="cyan">低频马达</b><span class="mono">' +
    total +
    ' ms</span></div><div class="vibes"><svg viewBox="0 0 450 166" stroke-width="3">' +
    wave(2, 40, '#61f6ed') +
    wave(3, 124, '#ff5869') +
    '</svg><i id="timeline"></i></div><div class="flex between"><b class="red">高频马达</b><span class="mono">输出预览</span></div></div><h2>' +
    row[1] +
    '</h2><p>' +
    row[4] +
    '</p><div class="flex between try">' +
    button('pulse', k('X') + ' 试震 / 停止', 'action') +
    '<span class="cyan" id="hapticStatus"></span></div>' +
    (canDrive
      ? button('drive', k('Y') + ' 黄兴中路试驾', 'action')
      : '<p class="note">波形表示发送的强度。运行同目录的「试驾.cmd」，可在黄兴中路开车体验反馈。</p>') +
    '</aside></div>'
  )
}
for (const event of ['blur', 'pagehide', 'gamepaddisconnected']) window.addEventListener(event, stopFeedback)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopFeedback()
})
