const $ = (s) => document.querySelector(s)
const qs = (s) => [...document.querySelectorAll(s)]
const stage = $('#stage'),
  screenEl = $('#screen')
function size() {
  stage.style.transform = 'translate(-50%,-50%) scale(' + Math.min(innerWidth / 1600, innerHeight / 900) + ')'
}
onresize = size
size()
const logo =
  '<svg class="logo" viewBox="0 0 51 42"><path d="M0 36 20 4h8L8 36zm14 0L34 4h8L22 36zm15-1 9-15 11 16H39l-1-3-1 3z"/></svg>'
function k(n) {
  return '<b class="k ' + (/^[ABXY]$/.test(n) ? 'circle' : '') + '">' + n + '</b>'
}
const button = (id, s, cls = '') => '<button class="' + cls + '" data-do="' + id + '">' + s + '</button>'
const hint = (id, key, text, cls = '') => button(id, k(key) + text, 'keyhelp ' + cls)
const foot = (a, b) =>
  '<footer class="bar"><div class="hints">' + a + '</div><div class="hints">' + b + '</div></footer>'
const modes = ['驾驶', '步行', '骑行']
const tabs = ['操控', '手柄', '键鼠', '镜头', '画面', 'RTX 图形', '声音']
const menu = [
  ['hud', '进入长沙', 'PLAY'],
  ['jobs', '城市任务', 'JOBS'],
  ['pad', '手柄布局', 'GAMEPAD'],
  ['setting', '游戏设置', 'SETTINGS'],
  ['film', '重播入场', 'INTRO'],
]
const names = ['master', 'vehicle', 'ambient', 'music', 'effects', 'steps']
const offon = ['关', '开']
const prefs = [
  [
    [
      'device',
      '输入设备',
      ['自动切换', '锁定键鼠', '锁定手柄'],
      0,
      '自动模式只响应有意操作。接入空闲手柄不抢走方向，设备断开或失焦时清空输入。',
      1,
    ],
    [
      'protect',
      '持续输入保护',
      offon,
      1,
      '按住 RT 或 W 时，鼠标环视不切断油门。松开后再接受另一设备的驾驶输入。',
      1,
    ],
    [
      'touch',
      '触控层',
      ['隐藏', '手动开启'],
      0,
      'PC 默认不展示油门、方向盘和虚拟摇杆。触屏设备可手动开启。',
      1,
    ],
    ['hints', '操作提示', offon, 1, '根据当前设备与场景切换提示，保留任务目标和导航。'],
    ['sprint', '左 Shift 切换冲刺', offon, 1, '步行时左 Shift 切换冲刺，右 Shift 按住冲刺。'],
    ['zoom', '镜头距离', [60, 200, 5, '%'], 100, '调整跟随距离。实际镜头仍需避开建筑和行人。'],
    ['contrast', '减少动效', offon, 0, '跳过入场片，减少界面切换动画。', 1],
  ],
  [
    [
      'dead',
      '摇杆死区',
      [5, 45, 1, '%'],
      14,
      '小于这个半径的摇杆偏移不触发移动或观察。进入输入测试可以观察实际输出。',
    ],
    ['trigger', '扳机死区', [0, 45, 1, '%'], 8, 'LT 与 RT 分别计算。越过阈值后线性映射到全部行程。'],
    ['gain', '观察灵敏度', [15, 300, 5, '%'], 100, '影响右摇杆观察速度，不改变方向盘转向。'],
    ['curve', '观察曲线', [65, 200, 5, '×'], 130, '数值越大，摇杆中心附近越柔和。右侧测试读数会应用这条曲线。'],
    ['delay', '菜单长按延迟', [200, 700, 20, ' ms'], 380, '按住方向键后，等待这段时间才开始连续移动。'],
    ['repeat', '连续移动间隔', [70, 240, 5, ' ms'], 115, '调小数值可以更快浏览长列表。'],
    ['ix', '反转水平观察', offon, 0, '反转右摇杆的水平观察方向。'],
    ['iy', '反转垂直观察', offon, 0, '反转右摇杆的垂直观察方向。'],
  ],
  [
    ['mouse', '鼠标灵敏度', [15, 300, 5, '%'], 100, '鼠标控制环视，滚轮调整镜头距离。'],
    ['capture', '自动捕获鼠标', offon, 1, '进入游戏时捕获指针，打开菜单时释放。'],
    ['sprint', '点按切换冲刺', offon, 1, '只影响步行的左 Shift。'],
    ['ix', '反转水平观察', offon, 0, '与手柄共享方向偏好。'],
    ['iy', '反转垂直观察', offon, 0, '与手柄共享方向偏好。'],
  ],
  [
    [
      'follow',
      '镜头回正',
      ['仅行驶时', '仅手动', '总是自动'],
      0,
      '松开右摇杆后，停车、低速和步行时保持角度。速度稳定超过 12 km/h 才开始等待回正。按 R3 或 C 立即回正。',
      1,
    ],
    ['hold', '回正等待', [0, 60, 5, ' s'], 25, '行驶中停止环视后等待的时间。仅手动模式忽略此项。', 1],
    ['car', '驾驶视角', ['近景', '中景', '远景', '驾驶舱'], 1, '驾驶时按十字键右或 Q 循环四种视角。'],
    ['bike', '骑行视角', ['近景', '中景', '远景'], 1, '单独记住骑行距离，不覆盖汽车的驾驶舱选择。', 1],
    ['walk', '步行视角', ['第三人称', '第一人称'], 0, '步行时按 R3 或 Q 切换第一和第三人称。'],
    ['smooth', '平滑时间', [0, 28, 1, ' ms ×10'], 12, '平滑过渡鼠标的短促输入。'],
    ['zoom', '镜头距离', [60, 200, 5, '%'], 100, '保留当前版本的视距范围。'],
  ],
  [
    [
      'quality',
      '画质预设',
      ['低', '均衡', '高', '极高'],
      2,
      '当前游戏保留四档画质，分包中的精细人物、树木和路面资源另行加载。',
    ],
    [
      'fps',
      '帧率上限',
      ['随显示器', '30', '60', '90', '120'],
      0,
      '此处选择游戏渲染帧率上限，不代表本机实测帧率。',
    ],
    ['fov', '视野角度', [42, 90, 1, '°'], 60, '控制基础视野。游戏驾驶镜头还会随车速变化。'],
    [
      'detail',
      '车辆与行人细节',
      [10, 85, 5, ' m'],
      38,
      '控制骨骼角色和车辆近景表现的距离，不等于所有人都启用精细角色。',
    ],
    ['distance', '街景距离', [160, 640, 10, ' m'], 465, '控制精细街区的加载半径。'],
    ['traffic', '交通上限', [0, 48, 1, ''], 26, '道路交通数量上限。'],
    ['crowd', '行人上限', [0, 120, 1, ''], 54, '当前场景总数上限，分布仍取决于路网和活动范围。'],
  ],
  [
    [
      'dlss',
      '场景重建',
      ['原生分辨率', 'DLSS 质量', 'DLAA'],
      1,
      '已有 RTX 桌面窗口支持三种模式。选择原生或 DLAA 会联动关闭光追与光线重建。',
    ],
    [
      'rays',
      '光照与反射',
      ['光栅化', '光线追踪', '间接光路径追踪'],
      0,
      '选择光追会同步切换到 DLSS 质量。当前游戏的路径追踪用于间接光。',
    ],
    ['rr', 'DLSS 光线重建', offon, 0, '需要光追和兼容的 NVIDIA 运行环境。'],
    ['reflex', 'Reflex 低延迟', offon, 0, '关闭后会同步关闭帧生成。'],
    ['fg', '帧生成 ×2', offon, 0, '启用时同步开启 Reflex。游戏暂停和镜头突变时不生成中间帧。'],
    ['nr', 'DLSS 5 神经渲染', offon, 0, '实验功能，实际运行需本机已有模型并通过检测。'],
  ],
  ['主音量', '车辆', '环境', '音乐', '交互音效', '脚步声'].map((s, i) => [
    names[i],
    s,
    [0, 100, 1, '%'],
    [82, 64, 55, 16, 64, 55][i],
    '沿用当前游戏的独立音量通道。此预览不播放游戏音频。',
  ]),
]
const defaults = Object.fromEntries(prefs.flat().map(([id, , , value]) => [id, value]))
defaults.bind = padKey.map((_, i) => i)
let saved = structuredClone(defaults),
  edit = structuredClone(saved)
let page = 'settings',
  tab = 1,
  mode = 0,
  index = 1,
  sub = 'layout',
  dialog = null,
  notice,
  connected = false,
  historyPage = 'home',
  homeIndex = 2
const layout = () => page === 'settings' && tab === 1 && ['layout', 'test'].includes(sub)
const dirty = () => JSON.stringify(saved) !== JSON.stringify(edit)
const actionName = (i) => mapping[edit.bind[i]][mode] || mapping[edit.bind[i]][0]
const activePad = () => padOrder[index]
function msg(s) {
  clearTimeout(notice)
  $('#toast').textContent = s
  $('#toast').className = 'show'
  notice = setTimeout(() => ($('#toast').className = ''), 1850)
}
function home() {
  return (
    '<section class="home page"><div class="shade"></div><div class="topline"><div class="brand">' +
    logo +
    'PROJECT <b>XIANG</b></div><div class="version">PC　 /　交互预览　 <span class="slash"></span>　0.6.6</div></div>' +
    '<div class="titleBox"><div class="logotype">数字长沙</div><div class="subtitle">CHANGSHA</div></div><nav class="menu">' +
    menu
      .map(([id, title, en], i) =>
        button(id, title + '<em>' + en + '</em>', 'pick ' + (i === index ? 'on' : '')),
      )
      .join('') +
    '</nav>' +
    '<div class="loc"><span>五一商圈　 /　黄兴中路</span><strong>浮光 RS</strong></div>' +
    foot(
      '<span class="version">长沙国金中心　 /　 雨后黄昏</span>',
      hint('next', '↑ ↓', '选择') + hint('ok', 'A', '确认') + hint('setting', 'Menu', '设置'),
    ) +
    '</section>'
  )
}
function modesBar() {
  return (
    '<div class="modes">' +
    k('LT') +
    modes.map((s, i) => button('m' + i, s, mode === i ? 'active' : '')).join('') +
    k('RT') +
    '</div>'
  )
}
function pad() {
  const testing = sub === 'test'
  return (
    '<div class="flex between padhead">' +
    (testing
      ? '<strong class="yellow">输入测试　 /　' +
        modes[mode] +
        '</strong><span id="outcome" class="cyan">短按、长按或同时按下 L3 与 R3</span>'
      : modesBar()) +
    '<div class="actions">' +
    (testing
      ? button('leaveTest', '结束测试　 Esc', 'action')
      : button('vibes', k('L3') + ' 震动反馈', 'action') +
        button('adjust', k('X') + ' 参数调整', 'action') +
        button('test', k('Y') + ' 输入测试', 'action')) +
    '</div></div>' +
    '<div class="padview">' +
    gamepadArt() +
    padOrder
      .map(
        (id, i) =>
          '<button style="top:' +
          (8 + (i % 9) * 57) +
          'px;' +
          (i < 9 ? 'left' : 'right') +
          ':0" data-do="bind' +
          id +
          '" class="pick bind ' +
          (i >= 9 ? 'right' : '') +
          '">' +
          k(padKey[id]) +
          '<span>' +
          actionName(id) +
          (future(edit.bind[id], mode) ? '<sup>＋</sup>' : '') +
          '</span></button>',
      )
      .join('') +
    '<div class="chord">' +
    k('L3') +
    ' + ' +
    k('R3') +
    '　拍照模式<sup>＋</sup></div><div class="proposed">＋ 含待开发操作</div></div>' +
    '<div class="strip">' +
    (testing
      ? '<div id="values" class="mono cyan"></div>'
      : '<span class="slash red"></span><span id="explain"></span><span class="stat">' +
        button('tryPhone', '试用手机　R3 / T ↗', 'action') +
        '</span>') +
    '</div>'
  )
}
function value(r) {
  const [id, , choices] = r,
    v = edit[id]
  if (typeof choices[0] === 'string') return choices[v]
  const [a, b, , unit] = choices
  const text =
    id === 'curve'
      ? (v / 100).toFixed(2) + '×'
      : id === 'hold'
        ? (v / 10).toFixed(1) + ' s'
        : id === 'smooth'
          ? v * 10 + ' ms'
          : v + unit
  return (
    '<span class="scale"><i style="width:' +
    ((v - a) / (b - a)) * 100 +
    '%"></i></span><output>' +
    text +
    '</output>'
  )
}
function panel() {
  if (tab === 1 && sub === 'haptic') return hapticPanel()
  const rows = prefs[tab],
    r = rows[index]
  const note =
    tab === 5
      ? '仅模拟原生窗口的依赖关系。此页不运行 D3D12，也不会改动实际图形选项。'
      : tab === 2
        ? 'WASD 移动　 ·　F 互动 / 上下车　 ·　E 交付　 ·　Q 视角　 ·　Tab 手机　 ·　J 任务　 ·　M 地图'
        : '带「提案」的项目等待审核。所有修改仅在当前预览页暂存。'
  return (
    '<div class="columns"><div class="list"><h2>' +
    ['输入与辅助', '手柄参数', '键盘与鼠标', '镜头行为', '显示与细节', 'RTX 桌面版', '音量混合'][tab] +
    '</h2>' +
    rows
      .map((a, i) =>
        button(
          'row' + i,
          '<span>' +
            a[1] +
            (a[5] ? '<small class="mark">提案</small>' : '') +
            '</span><span class="val">' +
            value(a) +
            '</span>',
          'row pick ' + (i === index ? 'on' : ''),
        ),
      )
      .join('') +
    '</div>' +
    '<aside class="detail"><div class="scope"><img src="ui/' +
    (tab === 3 || tab === 4 ? 'drive' : 'cover') +
    '.jpg"><span class="tag">黄兴中路　 /　 GAME CAPTURE</span></div><h2>' +
    r[1] +
    '</h2><p>' +
    r[4] +
    '</p><p class="note">' +
    note +
    '</p>' +
    (tab === 1
      ? '<div class="actions">' +
        button('vibes', k('L3') + '　震动反馈', 'action') +
        button('test', k('Y') + '　输入测试', 'action') +
        '</div>'
      : '') +
    '</aside></div>'
  )
}
function settings() {
  const testing = layout() && sub === 'test'
  const first = testing
    ? '按住 Menu 一秒结束测试'
    : layout()
      ? hint('next', '十字键', '选择') + hint('ok', 'A', '重新绑定')
      : hint('next', '↑ ↓', '选择') + hint('adjustRight', '← →', '调整')
  return (
    '<section class="inner page"><div class="topline"><div class="flex">' +
    button('back', '<span class="arr">‹</span> 设置', 'back') +
    '<span class="part">数字长沙　/　PC 交互预览</span></div><div class="device"><i class="dot"></i><span id="device"></span><span class="slash"></span> Xbox · 提案 02</div></div>' +
    '<nav class="tabs">' +
    k('LB') +
    tabs.map((s, i) => button('tab' + i, s, tab === i ? 'active' : '')).join('') +
    k('RB') +
    '</nav>' +
    (layout() ? pad() : panel()) +
    foot(
      first,
      testing
        ? hint('leaveTest', 'Esc', '返回')
        : hint('reset', 'View', '恢复本页') +
            hint('apply', 'Menu', dirty() ? '应用修改 *' : '应用', dirty() ? 'primary' : 'off') +
            hint('back', 'B', '返回'),
    ) +
    '</section>'
  )
}
function advice(id) {
  if (id >= 16) return '摇杆方向固定，可在参数页调整。'
  if ([6, 7].includes(id)) return '扳机保留模拟行程。按 X 调整死区。'
  const cmd = edit.bind[id]
  if (cmd === 1 && mode !== 1) return '停稳后按住 0.45 秒。提前松开或车辆移动即取消。'
  if (cmd === 2)
    return mode === 1
      ? '只操作提示中的目标。扫码需在车旁二次确认。'
      : '停车且有任务提示时只执行交付。其他时候切换车灯。'
  if (cmd === 3) return '拟加入城市工具轮盘，集中放置相机、背包、导航和任务。'
  if (cmd === 5 && mode !== 1) return '轻点切换电台，按住 0.35 秒选择频道，B 取消。'
  if (cmd === 11)
    return mode === 1
      ? '平时切换人称。按住手机速览时，标记当前目标。'
      : '轻点回正，按住 0.28 秒向后看，松开回到原角度。'
  if (cmd === 10) return '与 R3 同按打开拍照模式，不触发单键。'
  if (cmd === 9) return '固定按键。在设置中用于应用当前草稿。'
  if (cmd === 15 && mode === 1) return '轻点呼车，按住 0.35 秒选车。执行任务时沿用当前限制。'
  return '选择两个按键互换。三种状态共享绑定，菜单按键不变。'
}
function mark() {
  if (!layout()) return
  const id = activePad()
  qs('.bind').forEach((a, i) => a.classList.toggle('on', sub !== 'test' && i === index))
  qs('[data-wire],[data-slot]').forEach((a) =>
    a.classList.toggle('on', sub !== 'test' && +(a.dataset.wire ?? a.dataset.slot) === id),
  )
  if ($('#explain'))
    $('#explain').textContent =
      pending !== -1
        ? '已选 ' + padKey[pending] + '　 /　再选择另一个按键互换，B 取消。'
        : edit.bind[id] === 4
          ? '星笺手机　 /　' +
            padKey[id] +
            (id === 4 ? ' · L1' : '') +
            ' · Tab　　轻点固定打开，按住 0.28 秒速览，松开收起。'
          : padKey[id] + '　' + actionName(id) + '　 /　' + advice(id)
}
function draw(animate = false) {
  if (playingPattern) stopFeedback()
  screenEl.innerHTML = page === 'home' ? home() : page === 'settings' ? settings() : other()
  rumbleStatus()
  if (animate && !edit.contrast) screenEl.firstChild.classList.add('enter')
  if ($('#device')) $('#device').textContent = connected ? '手柄已连接' : '手柄未连接'
  mark()
}
