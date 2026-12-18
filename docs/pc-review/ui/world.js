const apps = [
  ['map', '地图', 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15'],
  ['chat', '消息', 'M4 4h16v13h-8l-6 4v-4H4zM8 9h8m-8 4h4'],
  ['photo', '相机', 'M2 7h5l2-3h6l2 3h5v13H2z M16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0'],
  ['album', '相册', 'M3 3h18v18H3zM4 17l6-6 5 6 3-3 3 4M15 8h2'],
  ['car', '车库', 'M3 17v-5l3-7h12l3 7v5zM4 11h16M5 17v3m14-3v3M7 14h2m6 0h2'],
  ['city', '星城生活', 'M3 21V8h5v13m0-1V3h8v17m0-11h5v12M1 21h22M11 7h2m-2 4h2'],
  ['wallet', '钱包', 'M20 7H4V5l13-2v4M4 7v13h16V7M21 12h-6v4h6z'],
  ['music', '随身听', 'M9 17V6l11-3v11M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0m11-3a3 3 0 1 1-6 0 3 3 0 1 1 6 0'],
  ['dispatch', '接单', 'M3 5h18v15H3zM6 5V2m12 3V2M7 10h10M7 15h6'],
  ['contacts', '通讯录', 'M4 3h16v18H4zM2 7h4m-4 5h4m-4 5h4M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0M7 18q5-9 10 0'],
  ['guide', '城市图鉴', 'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1zM12 6v15'],
  ['bag', '我的', 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21q1-8 8-8t8 8'],
]
let infoTab = 0,
  tagged = false,
  quickDetail = false
function quick(command) {
  if (phoneState !== 'peek') return
  if (command === 5) {
    infoTab = 1 - infoTab
    quickDetail = false
  } else if (command === 11) {
    tagged = !tagged
    if (tagged) phoneBuzz()
  } else if (command === 2) quickDetail = !quickDetail
  else return
  draw()
}
let trial = false,
  phoneState = '',
  pressSource = '',
  timer,
  appIndex = 0,
  inApp = false
function phoneBinding() {
  return (trial ? edit : saved).bind.indexOf(4)
}
function clearPhone() {
  clearTimeout(timer)
  pressSource = ''
  phoneState = ''
  inApp = false
  appIndex = 0
  infoTab = 0
  tagged = false
  quickDetail = false
}
function togglePin() {
  if (phoneState) {
    stopFeedback()
    clearPhone()
  } else {
    phoneState = 'pin'
    phoneBuzz()
  }
  draw(true)
}
function phoneDown(source) {
  if (pressSource || page !== 'hud') return
  pressSource = source
  timer = setTimeout(() => {
    if (page === 'hud' && pressSource === source && !phoneState) {
      phoneState = 'peek'
      draw(true)
    }
  }, 280)
}
function phoneUp(source) {
  if (source !== pressSource) return
  clearTimeout(timer)
  pressSource = ''
  if (page === 'hud') togglePin()
}
function cancelHeld() {
  if (!pressSource) return
  clearTimeout(timer)
  pressSource = ''
  if (phoneState === 'peek') {
    clearPhone()
    draw()
  }
}
window.addEventListener('blur', cancelHeld)
window.addEventListener('gamepaddisconnected', cancelHeld)
function openApp(n) {
  if (phoneState !== 'pin') return
  inApp = true
  appIndex = n
  draw()
}
function phoneNavigate(key) {
  if (key === 'back') {
    stopFeedback()
    if (inApp) {
      inApp = false
      draw()
      return
    }
    clearPhone()
    draw()
    return
  }
  if (phoneState !== 'pin' || inApp) return
  if (key === 'ok') return openApp(appIndex)
  appIndex = mod(appIndex + ({ left: -1, right: 1, up: -3, down: 3 }[key] || 0), apps.length)
  draw()
}
const appInfo = [
  '长沙国金中心 · 黄兴路步行街 · 太平街',
  '阿沅　/　国金中心楼顶摄影委托',
  '切换前后镜头 · 缩放 · 拍照',
  '本地相册 · 导出 · 删除',
  '共享电动车扫码 · 维修 · 动力升级',
  '街角茶铺 · 选择职业 · 切换天气',
  '余额与最近收支',
  '电台关闭 · 湘江慢拍 · 夜行五一',
  '职业中心 · 街区配送 · 商圈接送',
  '游戏内联系人与消息',
  '铜像、观景台与钟楼摄影进度',
  '桂花茶 · 换装 · 存档',
]
function handset() {
  if (phoneState === 'peek') {
    const label = (cmd, key) => (pressSource === 'key' ? key : padKey[(trial ? edit : saved).bind.indexOf(cmd)])
    const info = infoTab
      ? ['暮色西行　·　检查点 02 / 06', '外卖配送员　·　核对尾号', '骑行订单　·　核对交付点']
      : ['解放西路　·　前方右转', '近距离　·　可扫码骑行', 'CS01　·　骑行中']
    return (
      '<aside class="peek"><div class="sub">星笺　 /　' +
      (infoTab ? '任务速览' : '街区速览') +
      (tagged ? '　 ◆ 已标记' : '') +
      '</div><h2>' +
      ['长沙国金中心', '共享电动车　CS01', '黄兴中路'][mode] +
      '</h2><p>' +
      info[mode] +
      '</p>' +
      (quickDetail
        ? '<p>' + ['沿黄兴中路向南，路口右转。', '扫码后需确认租用。', '停稳后再还车。'][mode] + '</p>'
        : '') +
      '<div class="quick">' +
      k(label(5, 'Z')) +
      ' 切页　' +
      k(label(2, 'F')) +
      ' 详情　' +
      k(label(11, 'T')) +
      ' 标记</div><strong>松开收起　 /　轻点固定手机</strong></aside><div class="cross"></div>'
    )
  }
  return (
    '<aside class="phone"><div class="flex between"><b class="mono">18:14</b><span class="cyan"> ▂▅▇　▰▰▰ </span></div><div class="flex between"><h1>星笺</h1><span class="sub">XIANG　/　OS</span></div>' +
    (inApp
      ? '<div class="appinfo"><h2>' +
        apps[appIndex][1] +
        '</h2><p>' +
        appInfo[appIndex] +
        '</p><small>仅展示功能入口，未连接游戏存档。</small></div>'
      : '<div class="grid">' +
        apps
          .map(([, n, d], i) =>
            button(
              'app' + i,
              '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>' + n,
              appIndex === i ? 'selected' : '',
            ),
          )
          .join('') +
        '</div>') +
    '<div class="between flex">' +
    button('phoneBack', k('B') + (inApp ? '　返回' : '　关闭')) +
    hint('phone', padKey[phoneBinding()], '收起手机') +
    '</div></aside>'
  )
}
const jobs = [
  [
    '暮色西行',
    '新路线试跑',
    '639 m　 /　 6 个检查点',
    '从黄兴中路起步，经过国金中心，右转解放西路。分段计时，单次挑战结束后比较个人纪录。',
  ],
  ['黄兴中路', '短程计时', '28 s　 /　 160 元', '通过起点，沿商场西侧直行，冲过终点。'],
  ['解放西路', '夜奔计时', '34 s　 /　 240 元', '经过商场西侧，右转进入解放西路，冲过酒吧街西段终点。'],
  ['精准停车', '车库挑战', '45 s　 /　 85 元', '驶过引导线，对准车位。整车入框，停稳 1.2 秒。'],
  ['街区配送', '街头订单', '2 站　 /　 按路程计酬', '停稳后接单，在取货点和交付点分别互动。'],
  ['巡游接单', '商圈接送', '2 站　 /　 按路程计酬', '根据导航，在指定地点停车接送乘客。'],
]
function other() {
  if (page === 'film')
    return (
      '<section class="page film"><video muted playsinline src="ui/intro.mp4"></video><div class="movietitle"><span class="sub">PROJECT XIANG　 /　 01</span><h2>黄兴中路</h2><span class="cyan mono">28°11′ N　112°58′ E</span></div>' +
      button('home', k('B') + '　跳过', 'skip') +
      '</section>'
    )
  if (page === 'jobs')
    return (
      '<section class="page inner"><div class="topline">' +
      button('home', '‹　城市任务', 'back') +
      '<span class="sub">五一商圈　 /　赛事与委托</span></div><div class="columns"><div class="list">' +
      jobs
        .map((j, i) =>
          button(
            'job' + i,
            '<b>' + j[0] + '</b><span class="mono">' + j[1] + '</span>',
            'row pick ' + (i === index ? 'on' : ''),
          ),
        )
        .join('') +
      '</div><div class="detail"><div class="scope"><img src="ui/gate1.jpg"></div><h2>' +
      jobs[index][0] +
      '</h2><p class="mono">' +
      jobs[index][2] +
      '</p><p>' +
      jobs[index][3] +
      '</p><p class="note">' +
      (index ? '已有任务 · 仅展示任务卡' : '路线提案 · 已在关闭交通的环境下用脚本跑通') +
      '</p></div></div>' +
      foot(
        hint('next', '↑ ↓', '选择'),
        (index === 0 ? hint('ok', 'A', '查看驾驶界面') : '') + hint('home', 'B', '返回'),
      ) +
      '</section>'
    )
  const pos = [
      [-126, -50],
      [-137, -127],
      [-135, -120],
    ][mode],
    x = pos[0],
    z = pos[1]
  const map =
    '<svg viewBox="' +
    [x - 151, z - 72, 302, 242].join(' ') +
    '"><g fill="none" stroke="#5a4356" stroke-linejoin="round">' +
    streets +
    '</g>' +
    (mode
      ? ''
      : '<path d="M-126 -50 L-128 61 L-390 37 L-574 21" fill="none" stroke="#ffec39" stroke-width="5"/>') +
    '<path d="M-9 8L0 -14L9 8L0 4Z" transform="translate(' +
    x +
    ' ' +
    z +
    ') rotate(180)" fill="#5cffff" stroke="#040516" stroke-width="2"/></svg>'
  const title = ['暮色西行', '扫码骑行', '共享电动车'][mode]
  const bind = (cmd) => padKey[(trial ? edit : saved).bind.indexOf(cmd)]
  const desc = [
    '02 / 06　　  106 m　↱  解放西路',
    'CS01　 /　按 ' + bind(2) + ' 查看车身码',
    'CS01　 /　停稳后长按 ' + bind(1) + ' 还车',
  ][mode]
  const pin = phoneState === 'pin'
  return (
    '<section class="page world"><img class="picture" src="ui/' +
    ['gate1', 'walk', 'ride'][mode] +
    '.jpg"><div class="hudShade"></div><div class="hTitle"><span class="sub">' +
    (mode ? '自由探索' : '计时挑战　 /　00:04.90') +
    '</span><h2>' +
    title +
    '</h2><span class="mono">' +
    desc +
    '</span></div>' +
    '<div class="map">' +
    map +
    '<b>黄兴中路</b><small>© OpenStreetMap contributors</small></div>' +
    (mode
      ? ''
      : '<div class="speed"><em>094</em><strong>KM/H</strong><b>D4</b><div class="scale"><i style="width:75%"></i></div></div>') +
    (phoneState ? '<div class="phoneVeil ' + (pin ? 'pin' : '') + '"></div>' + handset() : '') +
    (!pin
      ? '<div class="hudBottom"><div class="hints">' +
        hint('phone', padKey[phoneBinding()], '星笺手机') +
        hint('back', 'B', trial ? '返回布局' : '返回') +
        '</div><div class="statusline">交互预览　 /　实机定帧　 ·　1 / 2 / 3 切换场景</div>' +
        modes.map((n, i) => button('m' + i, n, 'sceneBtn ' + (i === mode ? 'active' : ''))).join('') +
        '</div>'
      : '') +
    '</section>'
  )
}
function startFilm() {
  const v = $('video')
  v.onended = () => {
    homeIndex = 0
    go('home')
  }
  v.play().catch(() => {
    if (page === 'film') {
      go('home')
      msg('视频解码失败，可直接打开 intro.mp4 查看')
    }
  })
}
