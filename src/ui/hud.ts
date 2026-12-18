import { live } from '../render/live'
import { ultra } from '../packs/runtime'
import { atlas } from './atlas'
import { keyName, device, actionGlyph, classic } from '../input/actions'
import { settings as prefs, pc } from '../platform/runtime'
import { type Pt, type City, type Segment, stops, dist } from '../geo/geo'
import { opt, resize, quality, textureReport, renderer } from '../render/render'
import { lengthOf, nearest } from '../geo/navigation'
import './style.css'
const $ = (id: string) => document.getElementById(id)!
const icon = (s: string) =>
  '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round">' +
  s +
  '</svg>'
const gear = icon(
  '<circle cx="12" cy="12" r="3"/><path d="m10 2-.7 2.5-2 .9L5 4.2 2.7 8l1.8 1.9v4L2.7 16 5 19.8l2.3-1.2 2 .9.7 2.5h4l.7-2.5 2-.9 2.3 1.2 2.3-3.8-1.8-2v-4L21.3 8 19 4.2l-2.3 1.2-2-.9L14 2z"/>',
)
const glyphs: Record<string, string> = {
  person: '<circle cx="12" cy="6" r="3"/><path d="M5 21v-3a7 7 0 0 1 14 0v3"/>',
  phone: '<rect x="6" y="2" width="12" height="20" rx="3"/><path d="M10 5h4m-3 14h2"/>',
  view: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  quest: '<path d="M5 3h14v19H5zM9 3V1h6v2m-7 6h8m-8 5h8m-8 4h5"/>',
  jump: '<circle cx="14" cy="4" r="2"/><path d="m11 8 4 3 5-3M11 8l-5 3-4-2m9-1-1 7-5 5m5-5 6 2 3 4"/>',
  run: '<circle cx="15" cy="4" r="2"/><path d="m11 8 5 4 4-1M11 8l-4 4-4-1m8-3-1 7 6 2 2 5m-8-7-5 6"/>',
  crouch: '<circle cx="15" cy="5" r="2"/><path d="m12 9-3 5 8 2-3 5h6m-8-12 5 4h5M9 14l-6 4 5 3"/>',
  hand: '<path d="M7 13V6a1.5 1.5 0 0 1 3 0v6-9a1.5 1.5 0 0 1 3 0v9-7a1.5 1.5 0 0 1 3 0v7-5a1.5 1.5 0 0 1 3 0v9c0 4-2 6-6 6-3 0-5-1-7-4l-3-5c-1-2 1-3 2-2l2 2"/>',
  pedal: '<path d="M7 20 9 4h8l2 16zM12 7h3m-3 4h3m-4 4h5"/>',
  brake:
    '<circle cx="12" cy="12" r="7"/><path d="M12 8v5m0 3h.01M3 4a12 12 0 0 0 0 16M21 4a12 12 0 0 1 0 16"/>',
  horn: '<path d="m5 9 13-5v16L5 15zM5 9H2v6h3m3 1 1 5h4l-2-4M21 9v6"/>',
  exit: '<path d="M11 3H3v18h8m3-14 5 5-5 5m-5-5h13"/>',
  car: '<path d="m4 9 2-5h12l2 5M2 11l2-2h16l2 2v7H2zM4 18v3m16-3v3M5 13h3m8 0h3"/>',
  map: '<path d="m2 5 6-3 8 4 6-3v17l-6 3-8-4-6 3zM8 2v17M16 6v17"/>',
}
const glyph = (name: string) => icon(glyphs[name])
const sun = icon(
  '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19"/>',
)
const wet = icon('<path d="M6 15a5 5 0 1 1 1-10 6 6 0 0 1 11 3 4 4 0 1 1 0 8M8 14l-1 5m5-4-1 6m5-7-1 5"/>')
const moon = icon('<path d="M19 16A9 9 0 0 1 8 3a9.6 9.6 0 1 0 11 13Z"/>')
const north = icon('<path d="m12 3-9 18 9-5 9 5z" fill="currentColor"/>')
export function hud(city: City, lines: Segment[], action: (a: string) => void) {
  const el = document.createElement('div')
  el.id = 'ui'
  document.body.append(el)
  el.innerHTML = `
 <header><nav>
 <button data-k="bag" id="portrait" aria-label="角色外观"></button>
 <button data-k="settings" aria-label="游戏设置">${gear}</button>
 <button data-k="phone" aria-label="手机">${glyph('phone')}</button>
 <button data-k="perspective" aria-label="切换人称">${glyph('view')}<small id="viewTag"></small></button>
 <button data-k="missions" aria-label="任务">${glyph('quest')}<b id="coins">0</b><i id="streak" hidden></i></button>
 <button data-k="Pause" aria-label="暂停">Ⅱ</button></nav>
 <button data-k="T" id="weather"></button><span id="mode" hidden></span>
 </header>
 <div class="hud-bottom">
 <div class="left"><button class="navline" data-k="M"><i id="mapShortcut"></i><span id="arrow">${north}</span><strong id="dest"></strong><b id="distance"></b></button>
 <button data-k="M" class="radar"><canvas id="map" width="528" height="336"></canvas><span>N</span><strong id="street"></strong></button>
 <a class="copy" target="_blank" rel="noopener" href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a></div>
 <div id="keys"></div>
 <div class="dash"><div class="meter"><span id="gear"></span><b id="speed"></b><small id="unit"></small></div><div id="tach"></div><div class="caption"><span id="status"></span><span>XIANG　/　01</span></div></div>
 </div>
 <section id="panel" hidden><button data-k="Escape" class="close">×</button><h2>画面设置</h2><small>PROJECT XIANG　/　DEVELOPER</small>
 <pre id="metrics"></pre><div class="row"><label>画质预设</label><select id="quality"><option>移动 · 低</option><option>均衡</option><option>超宽 · 高</option><option>极高</option></select></div>
 <label class="row">帧率上限<select id="cap">${[0, 30, 60, 90, 120].map((n) => '<option value="' + n + '" ' + (prefs.frameLimit === n ? 'selected' : '') + '>' + (n || '随显示器') + '</option>').join('')}</select></label><output id="resolution"></output><div id="sliders"></div><button data-k="L" class="link">导出运行日志</button> <a class="notice" href="./licenses/NOTICE.txt" target="_blank" rel="noopener">开源许可</a></section>
 <section id="routes" hidden><button data-k="Escape" class="close">×</button><h2>探索长沙</h2><small>CHANGSHA　/　目的地</small><canvas id="full" width="840" height="520"></canvas>
 <div id="places"></div><div class="actions">${pc ? '' : '<button data-k="V">俯瞰双塔</button>'}<button data-k="N">结束导航</button><button data-k="AUX" id="pilot">自动驾驶</button></div></section>
 <div id="quest"></div><div id="message"></div><div id="touch"><div id="stickArea"><div id="joystick"><b></b></div></div><div id="arrows"><button data-hold="KeyA">◀</button><button data-hold="KeyD">▶</button></div>
 <div id="pedals">
 <button data-k="Interact" id="interact">${glyph('hand')}互动</button><button data-k="F" id="board"></button>
 <button class="car" data-hold="KeyH">${glyph('horn')}鸣笛</button>
 <button class="car" data-hold="KeyS">${glyph('car')}倒车</button><button class="car" data-hold="Service">${glyph('brake')}刹车</button><button class="car gas" data-hold="KeyW">${glyph('pedal')}油门</button>
 <button class="air" data-hold="KeyQ">下降</button><button class="foot" data-k="lights" id="hail">${glyph('car')}呼车</button><button class="foot" data-k="crouch">${glyph('crouch')}蹲下</button><button class="foot" data-hold="ShiftLeft">${glyph('run')}奔跑</button><button data-hold="Space" id="brake"></button></div></div>`
  document.body.insertAdjacentHTML('beforeend', '<span id="padHint"></span>')
  ;($('cap') as HTMLSelectElement).onchange = (e) => {
    prefs.frameLimit = Number((e.target as HTMLSelectElement).value)
  }
  const settings: [keyof typeof opt, string, number, number, number][] = [
    ['hour', '时刻', 0, 23.99, 0.01],
    ['cycle', '时间流速 · 分/秒', 0, 45, 1],
    ['rain', '降雨', 0, 1, 0.01],
    ['wet', '地面积水', 0, 1, 0.01],
    ['cloud', '云量', 0, 1, 0.01],
    ['haze', '雾密度', 0, 3, 0.05],
    ['light', '光照强度', 0.2, 2, 0.05],
    ['night', '夜间亮灯', 0, 2, 0.05],
    ['exposure', '曝光', 0.4, 2, 0.02],
    ['bloom', '辉光', 0, 0.85, 0.01],
    ['ao', '环境光遮蔽', 0, 1, 0.02],
    ['shadow', '阴影强度', 0, 1, 0.05],
    ['reflection', '路面反射', 0, 1.5, 0.05],
    ['fov', '镜头视角', 42, 90, 1],
    ['scale', '渲染倍率', 0.45, matchMedia('(pointer:coarse)').matches ? 1 : 1.5, 0.05],
    ['aa', 'FXAA · 均衡及以上', 0, 1, 1],
    ['sharp', '锐化 · 均衡及以上', 0, 0.45, 0.025],
    ['filtering', '路面各向异性', 1, 16, 1],
    ['detail', '角色车辆细节 · m', 10, 85, 5],
    ['distance', '街景距离 · m', 160, 640, 10],
    ['traffic', '交通上限', 0, 48, 1],
    ['crowd', '行人上限', 0, 120, 1],
  ]
  for (let i = settings.length - 1; i >= 0; i--) {
    const key = settings[i][0]
    if ((live && ['scale', 'aa', 'sharp'].includes(key)) || (ultra && key === 'filtering'))
      settings.splice(i, 1)
  }
  $('sliders').innerHTML = settings
    .map(
      ([k, n, a, b, s]) =>
        `<label class="row">${n}<input id="s-${k}" type="range" min="${a}" max="${b}" step="${s}" value="${opt[k]}"><output id="o-${k}"></output></label>`,
    )
    .join('')
  for (const [k] of settings) {
    const input = $('s-' + k) as HTMLInputElement
    input.oninput = () => {
      const switchEffect = opt[k] === 0 || +input.value === 0
      opt[k] = +input.value
      if (k === 'scale') resize()
      if (k === 'aa' || k === 'filtering') quality()
      if (switchEffect && ['shadow', 'bloom', 'ao', 'reflection', 'sharp'].includes(k)) quality()
    }
  }
  const q = $('quality') as HTMLSelectElement
  q.selectedIndex = opt.quality
  q.onchange = () => {
    const i = q.selectedIndex
    Object.assign(opt, {
      quality: i,
      scale: [0.65, 0.85, 1, 1][i],
      distance: [190, 320, 465, 590][i],
      traffic: [8, 17, 26, 38][i],
      crowd: [14, 32, 54, 78][i],
    })
    quality()
  }
  $('places').innerHTML = stops
    .map(
      ({ name }, i) =>
        `<div><strong>${name}</strong><button data-k="go${i}">导航</button><button data-k="jump${i}">前往</button></div>`,
    )
    .join('')
  el.querySelectorAll<HTMLElement>('[data-k]').forEach(
    (b) =>
      (b.onclick = () => {
        if (!b.closest('#pedals')) action(b.dataset.k!)
      }),
  )
  $('places').insertAdjacentHTML(
    'afterbegin',
    '<div><strong>黄兴铜像</strong><button id="monument">前往</button></div><div><strong>国金中心 · 西侧电梯</strong><button id="garden">前往</button></div><div><strong>中山亭 · 钟楼</strong><button id="clock">前往</button></div>',
  )
  $('monument').onclick = () => action('monument')
  $('garden').onclick = () => action('garden')
  $('clock').onclick = () => action('clock')
  $('tach').innerHTML = '<i></i>'.repeat(29)
  let timeout = 0
  function toast(text: string) {
    $('message').textContent = text
    clearTimeout(timeout)
    timeout = window.setTimeout(() => ($('message').textContent = ''), 2600)
  }
  const chart = atlas()
  function toggle(key: string) {
    chart.reset()
    for (const [a, b] of [
      ['M', 'routes'],
      ['P', 'panel'],
    ])
      $(b).hidden = key === a ? !$(b).hidden : true
  }
  const base = document.createElement('canvas')
  base.width = base.height = 3072
  const g = base.getContext('2d')!
  g.translate(1536, 1536)
  g.scale(1.25, 1.25)
  g.fillStyle = '#12212c'
  g.fillRect(-1300, -1300, 2600, 2600)
  function drawPath(g: CanvasRenderingContext2D, p: Pt[]) {
    g.beginPath()
    p.forEach(([x, z]) => g.lineTo(x, z))
  }
  for (const a of city.buildings) {
    g.fillStyle = '#243542'
    drawPath(g, a.p)
    g.fill()
  }
  for (const a of city.parks) {
    g.fillStyle = a.water ? '#16506a' : '#204339'
    drawPath(g, a.p)
    g.fill()
  }
  g.lineCap = 'round'
  g.lineJoin = 'round'
  for (const r of city.roads) {
    g.strokeStyle = r.walk ? '#364858' : r.w > 6 ? '#64717b' : '#455564'
    g.lineWidth = r.w + 1
    drawPath(g, r.p)
    g.stroke()
  }
  const named = lines.filter((s) => s.r.n)
  function radar(id: string, p: Pt, yaw: number, path: Pt[]) {
    const full = id === 'full',
      cn = $(id) as HTMLCanvasElement,
      c = cn.getContext('2d')!,
      w = cn.width,
      h = cn.height,
      chartView = full ? chart.view(p) : null,
      k = chartView?.scale ?? 1.29
    c.save()
    c.fillStyle = '#111f29'
    c.fillRect(0, 0, w, h)
    if (chartView?.earth) {
      chart.globe(c)
      c.restore()
      return
    }
    c.translate(w / 2, h / 2)
    c.scale(k, k)
    c.translate(-(chartView?.x ?? p[0]), -(chartView?.z ?? p[1]))
    c.drawImage(base, -1228.8, -1228.8, 2457.6, 2457.6)
    if (path.length) {
      drawPath(c, path)
      c.strokeStyle = '#66f7d8'
      c.lineWidth = (full ? 4 : 8) / k
      c.lineJoin = 'round'
      c.stroke()
      c.beginPath()
      c.arc(...path[path.length - 1], 10 / k, 0, 7)
      c.fillStyle = '#ffb554'
      c.fill()
    }
    for (const [i, a] of stops.entries()) {
      const [x, z] = [
        [27, -53],
        [-58, -420],
        [-338, 3],
        [-399, 192],
        [-49, 182],
        [-678, -172],
      ][i]
      if (chartView) {
        c.beginPath()
        c.arc(...a.p, 8 / k, 0, 7)
        c.fillStyle = i === chartView.selected ? '#ffe098' : '#71edca'
        c.fill()
        c.textAlign = 'left'
        c.font = '600 ' + (k < 0.79 ? 16 : 21) / k + 'px sans-serif'
        c.fillText(a.name, a.p[0] + 14 / k, a.p[1] + 6 / k)
        continue
      }
      c.fillStyle = '#cad5db'
      c.textAlign = 'center'
      c.font = (full ? 21 : 22) / k + 'px Microsoft YaHei'
      if (full || dist([x, z], p) > 42) c.fillText(a.name, x, z)
    }
    c.translate(...p)
    c.rotate(yaw)
    c.scale(1 / k, 1 / k)
    drawPath(c, [
      [0, -22],
      [-15, 16],
      [0, 10],
      [15, 16],
      [0, -22],
    ])
    c.fillStyle = 'white'
    c.shadowColor = 'black'
    c.shadowBlur = 9
    c.fill()
    c.strokeStyle = '#102234'
    c.lineWidth = 2
    c.stroke()
    c.restore()
  }
  let lastMode = '',
    lastWx = '',
    lastCoins = -1,
    lastStreak = -1
  function coins(value: number, streak: number) {
    if (value !== lastCoins) {
      $('coins').textContent = String(value)
      lastCoins = value
    }
    if (streak !== lastStreak) {
      $('streak').hidden = streak < 2
      $('streak').textContent = '×' + streak
      lastStreak = streak
    }
  }
  function update(
    p: Pt,
    yaw: number,
    speed: number,
    mode: string,
    path: Pt[],
    target: number,
    auto: boolean,
    metrics: string,
    near: boolean,
    interact: boolean,
  ) {
    const riding = mode === '骑行',
      drive = mode === '驾驶' || riding,
      walk = mode === '步行',
      d = device(),
      first = drive ? !riding && prefs.cameraCar === 3 : prefs.cameraWalk === 1
    const hintKey = [
      mode,
      d,
      near,
      interact,
      first,
      prefs.hints,
      prefs.keySprintToggle,
      prefs.avatar,
      prefs.jacket,
      document.body.dataset.legend,
      prefs.padLayout,
      JSON.stringify(prefs.binds),
      JSON.stringify(prefs.padBinds),
    ].join()
    if (lastMode !== hintKey) {
      $('mode').textContent = mode
      document.body.classList.toggle('rental', riding)
      document.body.classList.toggle('cockpit', drive && first)
      document.body.dataset.movement = drive ? 'drive' : walk ? 'walk' : 'air'
      const face = new Image()
      face.src = import.meta.env.BASE_URL + 'people/cs' + String(prefs.avatar + 1).padStart(2, '0') + '.webp'
      face.alt = ''
      $('portrait').replaceChildren(face)
      $('viewTag').textContent = first ? '1P' : '3P'
      $('viewTag').parentElement!.title = first ? '第一人称 · 切换视角' : '第三人称 · 切换视角'
      $('board').hidden = walk && !near
      $('hail').hidden = near
      $('interact').hidden = !interact
      $('board').innerHTML = drive
        ? glyph('exit') + (riding ? '还车' : '下车')
        : walk
          ? glyph('car') + '上车'
          : '返回'
      $('brake').innerHTML = drive ? glyph('brake') + '手刹' : walk ? glyph('jump') + '跳跃' : '上升'
      const hints = drive
        ? [
            ['KeyW', '油门'],
            ['KeyS', '制动 / 倒车'],
            ['Space', '手刹'],
            ['F', (d === 'pad' && classic() ? '长按' : '') + (riding ? '还车' : '下车')],
          ]
        : walk
          ? [
              ['Space', '跳跃'],
              ['crouch', '蹲下'],
              near ? ['F', '上车'] : ['lights', '呼车'],
              ['ShiftLeft', d === 'keyboard' && prefs.keySprintToggle ? '切换奔跑' : '奔跑'],
            ]
          : [
              ['camera', '下降'],
              ['Space', '上升'],
              ['F', '返回'],
            ]
      if (interact) {
        if (drive) hints.splice(3, 0, ['Interact', '互动'])
        else if (walk && !(d === 'pad' && classic() && near)) hints.splice(2, 0, ['Interact', '互动'])
      }
      if (d === 'pad' && walk) hints[hints.length - 1] = ['ShiftLeft', '按住奔跑']
      for (const k of ['phone', 'perspective', 'missions', 'Pause']) {
        const el = document.querySelector<HTMLElement>('#ui header nav [data-k="' + k + '"]')!
        el.querySelector('.padKey')?.remove()
        if (d === 'pad' && prefs.hints)
          el.insertAdjacentHTML('beforeend', actionGlyph(k === 'perspective' ? 'camera' : k))
      }
      $('mapShortcut').innerHTML = d === 'pad' && prefs.hints ? actionGlyph('M') : ''
      $('keys').innerHTML =
        d === 'touch' || !prefs.hints
          ? ''
          : hints
              .map(
                ([a, n]) =>
                  '<span data-action="' +
                  a +
                  '">' +
                  (d === 'pad' ? actionGlyph(a) : '<kbd>' + keyName(a) + '</kbd>') +
                  n +
                  '</span>',
              )
              .join('')
      lastMode = hintKey
    }
    if (document.body.dataset.page === 'play') {
      const street = nearest(p, named).s.r.n
      if ($('street').textContent !== street) $('street').textContent = street
      const wx = opt.rain > 0.1 ? wet : opt.hour >= 18.5 || opt.hour < 6 ? moon : sun
      const h = Math.floor(opt.hour * 60)
      const text =
        wx +
        [Math.floor(h / 60), h % 60].map((t) => String(t).padStart(2, '0')).join(':') +
        '　' +
        (opt.rain > 0.1 ? '有雨 · 路湿' : opt.cloud > 0.6 ? '多云 · 暂无雨' : '晴 · 暂无雨')
      if (lastWx !== text) {
        $('weather').innerHTML = text
        lastWx = text
      }
      if (drive) {
        const v = Math.round(Math.abs(speed) * 3.6)
        $('speed').textContent = String(v).padStart(3, '0')
        $('gear').textContent =
          mode !== '驾驶' ? mode[0] : speed < -0.2 ? 'R' : 'D' + Math.min(6, 1 + Math.floor(v / 26))
        $('unit').textContent = 'KM/H'
        $('status').textContent = auto
          ? '自动驾驶'
          : riding
            ? '共享电动车'
            : mode === '驾驶'
              ? '后轮驱动'
              : '自由探索'
        Array.from($('tach').children).forEach((e, i) => e.classList.toggle('on', i < 1 + v / 5))
      }
      $('dest').textContent = mode === '飞行' ? '自由飞行' : target < 0 ? '选择目的地' : stops[target].name
      $('distance').textContent = path.length
        ? Math.round(lengthOf(path)) + ' m'
        : target < 0 || mode === '飞行'
          ? d === 'pad'
            ? ''
            : keyName('M')
          : '无路线'
      const pt = path[Math.min(3, path.length - 1)]
      $('arrow').style.transform = 'rotate(' + (pt ? Math.atan2(pt[0] - p[0], p[1] - pt[1]) - yaw : 0) + 'rad)'
      radar('map', p, yaw, path)
    }
    if (!$('routes').hidden) {
      radar('full', p, yaw, path)
      $('pilot').textContent = auto ? '结束自动驾驶' : '自动驾驶'
    }
    if (!$('panel').hidden) {
      $('metrics').textContent = metrics
      const screenCanvas = $('world') as HTMLCanvasElement
      const report = textureReport()
      $('resolution').textContent =
        (Reflect.get(renderer.backend, 'isWebGPUBackend') ? 'WebGPU' : 'WebGL 2') +
        '　场景 ' +
        report.sceneTarget.join(' × ') +
        '　画布 ' +
        screenCanvas.width +
        ' × ' +
        screenCanvas.height +
        '　DPR ' +
        devicePixelRatio +
        '　动态倍率 ' +
        (live ? '由 RTX 图形控制' : prefs.dynamic ? report.dynamicFactor.toFixed(2) : '关闭')
      for (const [k] of settings) {
        const input = $('s-' + k) as HTMLInputElement
        if (document.activeElement !== input) input.value = String(opt[k])
        $('o-' + k).textContent = String(+opt[k].toFixed(2))
        input.disabled = opt.quality === 0 && ['bloom', 'shadow', 'ao', 'reflection', 'sharp', 'aa'].includes(k)
      }
    }
  }
  return { toast, toggle, update, coins, menu: () => !$('routes').hidden || !$('panel').hidden }
}
