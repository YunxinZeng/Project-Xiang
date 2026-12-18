import { customize } from './personal'
import { settings } from '../platform/runtime'
import { recentPhotos, capture, album } from '../platform/album'
import { life, photograph, tea, clockPhoto } from '../missions/life'
import { dist, stops, type Pt } from '../geo/geo'
import { overlook, entrance } from '../city/coreSites'
import { opt, camera, renderer } from '../render/render'
import type { session } from '../missions/session'
import type { Simulation } from '../physics/physics'
import type { shell } from './shell'
import * as T from 'three/webgpu'
import './phone.css'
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
const btn = (k: string, s: string) => '<button data-app="' + k + '">' + s + '</button>'
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function handset(
  menu: ReturnType<typeof shell>,
  game: Awaited<ReturnType<typeof session>>,
  sim: Simulation,
  action: (k: string) => void,
  toast: (s: string) => void,
  flip: () => void,
  pan: (x: number, y: number) => void,
) {
  const el = document.createElement('aside')
  el.id = 'phone'
  document.body.append(el)
  let app = 'home',
    selfie = false,
    magnification = 1,
    take = false,
    busy = false,
    albumGeneration = 0,
    urls: string[] = []
  const p = game.job.p,
    s = sim.state,
    at = (): Pt => [s.x, s.z]
  const albumUrls = () => {
    albumGeneration++
    for (const url of urls) URL.revokeObjectURL(url)
    urls = []
  }
  const money = () => '<strong>余额　' + p.coins + ' 元</strong>'
  const title = () =>
    [
      '初到星城 · 阿沅的邀约',
      '前往国金 L7，拍下国金观景台',
      '回到西侧入口，用星城生活买桂花茶',
      '初到星城 · 已完成',
    ][life(p).story]
  let drag: { id: number; x: number; y: number } | undefined
  el.addEventListener('pointerdown', (e) => {
    if (app !== 'photo' || drag || e.target !== el || e.button !== 0) return
    el.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  el.addEventListener('pointermove', (e) => {
    if (app !== 'photo' || drag?.id !== e.pointerId) return
    const gain = (e.pointerType === 'touch' ? settings.touchSensitivity : settings.sensitivity) / magnification
    pan((e.clientX - drag.x) * gain, (e.clientY - drag.y) * gain)
    drag.x = e.clientX
    drag.y = e.clientY
  })
  el.addEventListener('lostpointercapture', (e) => {
    if (drag?.id === e.pointerId) drag = undefined
  })
  function closeCamera() {
    drag = undefined
    magnification = 1
    if (selfie) flip()
    selfie = false
    take = false
    el.classList.remove('shoot')
  }
  function open(next = 'home', before?: number) {
    closeCamera()
    albumUrls()
    if (menu.page !== 'phone') menu.open('phone')
    app = next
    const l = life(p),
      h = Math.floor(opt.hour * 60)
    const clock = [Math.floor(h / 60), h % 60].map((n) => String(n).padStart(2, '0')).join(':')
    const message = (t: string) => '<p>' + escape(t) + '</p>'
    const link = (id: string, name: string) => btn('do:' + id, name + '　↗')
    const lift = link('garden', '国金中心 · 西侧电梯')
    let content = ''
    if (app === 'home')
      content =
        '<div class="capsule">' +
        btn('notice', title() + '　›') +
        '</div><div class="time">' +
        clock +
        '</div><small>长沙　 /　 ' +
        (opt.rain > 0.1 ? '有雨 · 路面湿滑' : opt.cloud > 0.6 ? '多云' : '晴 · 暂无雨') +
        '　 ·　 ' +
        p.coins +
        ' 元</small>' +
        '<div class="apps">' +
        apps
          .map(([id, name, path], i) =>
            btn(id, '<svg style="--i:' + i + '" viewBox="0 0 24 24"><path d="' + path + '"/></svg>' + name),
          )
          .join('') +
        '</div>'
    if (app === 'map')
      content =
        link('M', '查看实景路网') +
        lift +
        link('clock', '中山亭 · 老钟楼') +
        link('monument', '黄兴铜像 · 步行街北口') +
        stops
          .map(
            (a, i) =>
              '<div class="pair">' +
              link('go' + i, a.name) +
              btn('star' + i, l.favorites.includes(i) ? '★' : '☆') +
              '</div>',
          )
          .join('')
    if (app === 'contacts')
      content =
        btn('chat', '阿沅　·　街头摄影师') +
        btn('dispatch', '调度中心　·　接送与配送') +
        btn('city', '茶铺　·　桂花茶')
    if (app === 'guide') {
      const shots = l.clockShots ?? 0
      content =
        message('钟楼朝暮　·　' + (shots === 3 ? '已收稿　+90 元' : '组照稿酬 90 元')) +
        message((shots & 1 ? '✓' : '○') + ' 早上 6–12 时　' + (shots & 2 ? '✓' : '○') + ' 傍晚 17–22 时') +
        (shots === 3
          ? ''
          : message('到中山亭，步行时用后置相机拍下两个时段的钟面。轻触街头时钟可以切换天气和时间。') +
            link('clock', '前往中山亭') +
            btn('photo', '打开相机')) +
        message(
          '地标首拍　' +
            ['国金观景台', '中山亭', '黄兴铜像', '五一广场'].filter((n) => l.photos.includes(n)).length +
            ' / 4　·　每处 +15 元',
        ) +
        [
          ['国金观景台', 'garden'],
          ['中山亭', 'clock'],
          ['黄兴铜像', 'monument'],
          ['五一广场', 'go1'],
        ]
          .map(([n, a]) => link(a, (l.photos.includes(n) ? '已拍　' : '待拍　') + n))
          .join('') +
        (shots === 3 ? btn('photo', '打开相机') : '') +
        btn('album', '查看照片') +
        message('街区依据　/　路网和建筑轮廓取自 OpenStreetMap，外墙、店铺与路面细节按资料估建。') +
        message('国金中心　/　双塔按 452 米与 315 米建模。裙楼地上六层商业空间，入口与露台的细部待核。') +
        message('中山亭　/　黄兴路与中山路交会处，两层主楼连接五层钟楼。') +
        message('黄兴铜像　/　铜像 5.7 米，基座 2.8 米。西装、右手挽衣，面容和背面仍是估建。') +
        message('接单地点、租车点及价格均为游戏设定。')
    }
    if (app === 'dispatch') {
      const active = game.job.current()
      content = link('careers', '职业中心') + message('已完成 ' + p.wins + ' 单　·　连续 ' + p.streak + ' 单')
      if (active)
        content +=
          message(active.name) +
          message('下一站　' + active.steps[p.active!.i][2]) +
          btn('exit', '返回导航') +
          link('missions', '订单详情 / 放弃')
      else {
        for (const kind of ['ride', 'order'] as const) {
          const j = game.offer(kind)
          if (j)
            content +=
              message(j.name + '　·　+' + j.reward + ' 元') +
              message(j.steps[1][2]) +
              '<div class="pair">' +
              btn('take-' + kind, '接单') +
              btn('next-' + kind, '换一单') +
              '</div>'
        }
        if (!game.offer('order') && !game.offer('ride'))
          content += message('请上车停稳，在可通行的道路上接单。')
        content += link('missions', '固定路线与计时挑战')
      }
    }
    if (app === 'chat')
      content =
        message('阿沅　·　街头摄影师') +
        message(title()) +
        (l.story === 0 ? btn('accept', '接受摄影委托') : l.story < 3 ? lift : '') +
        l.messages.slice(0, 16).map(message).join('')
    if (app === 'city')
      content =
        message(title()) +
        lift +
        btn('tea', '街角茶铺　·　桂花茶　−12 元') +
        link('scanBike', '扫码骑行') +
        link('careers', '选择职业') +
        link('scooter', '寻找共享电动车') +
        link('missions', '配送 / 出租 / 计时') +
        link('T', '切换天气') +
        message('城市动态　/　已完成 ' + p.wins + ' 单') +
        message('打卡　' + (p.stamps.join('、') || '到地标使用互动')) +
        message('摄影图鉴　' + (l.photos.join('、') || '拍摄钟楼、铜像、广场或观景台'))
    if (app === 'wallet')
      content =
        money() +
        l.log.map(([name, n]) => message(name + '　' + (n > 0 ? '+' : '') + n + ' 元')).join('') +
        (l.log.length ? '' : message('完成订单或打卡可以赚钱'))
    if (app === 'bag')
      content =
        '<div class="actor-card"><img alt="角色头像" width="66" height="66" src="' +
        import.meta.env.BASE_URL +
        'people/cs' +
        String(settings.avatar + 1).padStart(2, '0') +
        '.webp"><span>' +
        (settings.jacket ? '夜游' : '日常') +
        '</span></div>' +
        message('桂花茶　× ' + l.tea) +
        (l.tea ? btn('drink', '喝一杯 · 奔跑加速 60 秒') : '') +
        link('creator', '选择形象') +
        btn('portrait', '导入本地头像') +
        btn('wallpaper', '导入手机壁纸') +
        '<div class="pair">' +
        btn('portrait-reset', '默认头像') +
        btn('wallpaper-reset', '默认壁纸') +
        '</div>' +
        (l.jacket
          ? btn('wear', '换装　·　' + (settings.jacket ? '夜游' : '日常'))
          : message('完成阿沅的委托解锁夜游外套')) +
        link('saves', '本地存档')
    if (app === 'car')
      content =
        link('scanBike', '扫一扫 · 共享电动车') +
        message(s.bike ? '骑行中 · CS01' : game.cars[s.model].name + '　·　车损 ' + Math.ceil(s.damage) + '%') +
        (s.walk ? link('lights', '呼叫车辆') : link('lights', '切换车灯')) +
        link('garage', '跑车展厅') +
        link('missions', '更换车辆 / 维修 / 动力升级') +
        message(game.cars.map((c) => c.name).join('　·　'))
    if (app === 'music')
      content =
        message('原创合成乐　/　选择后回到街头播放') +
        ['静音', '湘江慢拍', '夜行五一']
          .map((n, i) => btn('station' + i, (i === settings.station ? '◉　' : '〇　') + n))
          .join('') +
        '<label>音乐音量<input type="range" min="0" max="1" step=".01" value="' +
        settings.music +
        '"></label>'
    if (app === 'album') {
      content = '<div id="gallery">读取本机相册…</div>'
      const generation = albumGeneration
      void recentPhotos(before)
        .then((items) => {
          if (albumGeneration !== generation || app !== 'album' || menu.page !== 'phone') return
          const parent = document.getElementById('gallery')!
          parent.textContent = items.length ? '' : '还没有照片'
          for (const item of items.slice(0, 30)) {
            const url = URL.createObjectURL(item.blob)
            urls.push(url)
            const a = document.createElement('a')
            a.href = url
            a.download = 'Xiang-' + item.at + '.jpg'
            const img = new Image()
            img.loading = 'lazy'
            img.decoding = 'async'
            img.src = url
            a.append(img, item.place + ' · ' + new Date(item.at).toLocaleTimeString())
            parent.append(a)
            parent.insertAdjacentHTML('beforeend', btn('remove:' + item.at, '删除这张照片'))
          }
          if (items.length > 30)
            parent.insertAdjacentHTML('afterend', btn('older:' + items[29].at, '更早的照片'))
          if (before) parent.insertAdjacentHTML('afterend', btn('album', '回到最新'))
        })
        .catch(() => toast('本机相册不可用'))
    }
    if (app === 'photo') {
      el.classList.add('shoot')
      el.innerHTML =
        '<div class="viewfinder">' +
        btn('home', '返回') +
        btn('zoom', '1×') +
        btn('snap', '拍照') +
        btn('flip', '转向') +
        '</div>'
      return
    }
    el.innerHTML =
      '<div class="device"><div class="signal">XIANG　/　' +
      (app === 'home' ? '星笺' : clock) +
      '<b>●●●</b></div><div class="phoneBody">' +
      (app === 'home' ? '' : '<h3>' + apps.find((a) => a[0] === app)?.[1] + '</h3>') +
      content +
      '</div>' +
      (app === 'home'
        ? '<div class="dock">' +
          [
            ['contacts', '电话', '<path d="m3 3 4-1 4 6-3 3a18 18 0 0 0 5 5l3-3 6 4-1 4C10 25-1 14 3 3z"/>'],
            ['chat', '短信', '<path d="M21 3H3v14h4v5l6-5h8zM7 8h10m-10 4h7"/>'],
            ['city', '社交', '<circle cx="12" cy="12" r="9"/><path d="m7 16 3-7 7-2-3 7z"/>'],
            ['photo', '相机', '<path d="m7 6 2-3h6l2 3h5v15H2V6z"/><circle cx="12" cy="13" r="4"/>'],
          ]
            .map(([app, label, path], i) =>
              btn('dock-' + app, '<svg style="--i:' + i + '" viewBox="0 0 24 24">' + path + '</svg>' + label),
            )
            .join('') +
          '</div>'
        : '') +
      '<footer>' +
      btn('home', '主页') +
      btn('exit', '收起') +
      '</footer></div>'
  }
  function leave() {
    closeCamera()
    albumUrls()
    menu.resume()
  }
  el.oninput = (e) => {
    settings.music = Number((e.target as HTMLInputElement).value)
    menu.audio?.apply()
    menu.persist()
  }
  // After a drag Android WebView may omit the synthesized click for the next tap.
  // Route touch shutter release directly. Keep click for keyboard, mouse and accessibility.
  let shutter = -1,
    lastRelease = -Infinity
  el.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' && (e.target as HTMLElement).closest('[data-app="snap"]'))
      shutter = e.pointerId
  })
  el.addEventListener('pointercancel', (e) => {
    if (shutter === e.pointerId) shutter = -1
  })
  el.addEventListener('pointerup', (e) => {
    if (shutter !== e.pointerId) return
    shutter = -1
    if (app !== 'photo' || !document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-app="snap"]'))
      return
    lastRelease = performance.now()
    if (!busy) take = true
  })
  el.onclick = (e) => {
    const k = (e.target as Element).closest('button')?.dataset.app
    if (!k) return
    const l = life(p)
    if (k === 'notice') return open('chat')
    if (k.startsWith('dock-')) return open(k.slice(5))
    if (k.startsWith('remove:')) {
      const target = (e.target as Element).closest('button')!
      target.textContent = '再次确认删除'
      target.dataset.app = 'delete:' + k.slice(7)
      return
    }
    if (k.startsWith('delete:')) {
      const at = Number(k.slice(7))
      void album((store) => store.delete(at))
        .then(() => {
          if (app === 'album' && menu.page === 'phone') open('album')
        })
        .catch(() => toast('未能删除照片'))
      return
    }
    if (k.startsWith('older:')) return open('album', Number(k.slice(6)))
    if (k === 'exit') return leave()
    if (k.startsWith('do:')) {
      const a = k.slice(3)
      closeCamera()
      albumUrls()
      if (['T', 'lights'].includes(a)) menu.resume()
      action(a)
      return
    }
    if ((k.startsWith('take-') || k.startsWith('next-')) && app === 'dispatch') {
      const kind = k.endsWith('ride') ? 'ride' : 'order'
      if (k.startsWith('next-')) {
        game.offer(kind, true)
        open('dispatch')
      } else if (!game.accept(kind)) toast('请先停稳并确认当前订单')
      return
    }
    if (k === 'flip') {
      flip()
      selfie = !selfie
      return
    }
    if (k === 'zoom') {
      magnification = magnification === 3 ? 1 : magnification + 1
      el.querySelector('[data-app="zoom"]')!.textContent = magnification + '×'
      return
    }
    if (k === 'snap') {
      if (!busy && (!e.detail || performance.now() - lastRelease > 550)) take = true
      return
    }
    if (k.startsWith('station')) {
      settings.station = +k.slice(-1)
      menu.persist()
      leave()
      return
    }
    if (k === 'home' || apps.some((a) => a[0] === k)) {
      open(k)
      return
    }
    if (k === 'accept') {
      if (game.job.current()) {
        toast('请先完成当前驾驶任务')
        return
      }
      l.story = 1
      l.messages.unshift('阿沅 · 到西侧电梯按互动，再打开手机相机拍摄观景台，报酬 65 元。')
    }
    if (k.startsWith('star')) {
      const i = +k.slice(-1)
      l.favorites = l.favorites.includes(i) ? l.favorites.filter((n) => n !== i) : [...l.favorites, i]
    }
    if (k === 'tea') {
      const near = s.y < 3 && dist(entrance, at()) < 12
      if (l.story === 2 && !near) {
        toast('请先回到西侧电梯街面')
        return
      }
      if (!tea(p, near)) {
        toast('余额不足')
        return
      }
      if (l.jacket && settings.jacket === 0) toast('已解锁夜游外套，打开我的试穿')
    }
    if (['portrait', 'wallpaper', 'portrait-reset', 'wallpaper-reset'].includes(k))
      return customize(k.startsWith('portrait') ? 'portrait' : 'wallpaper', k.endsWith('-reset'), toast)
    if (k === 'wear' && l.jacket) settings.jacket = 1 - settings.jacket
    if (k === 'drink' && l.tea) {
      l.tea--
      s.boost = 60
    }
    menu.persist()
    game.save()
    open(app)
  }
  function frame() {
    if (menu.page !== 'phone') {
      if (selfie) closeCamera()
      if (urls.length) albumUrls()
      return
    }
    if (!take || busy) return
    take = false
    busy = true
    const visible = (p: Pt, y: number) => {
      const v = new T.Vector3(p[0], y, p[1]).project(camera)
      return Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98 && Math.abs(v.z) < 1
    }
    const place =
      s.y > 50 && visible(overlook, 61.6)
        ? '国金观景台'
        : dist(at(), [-144, -917]) < 60 && visible([-144, -917], 12.3)
          ? '中山亭'
          : dist(at(), [-109, 84]) < 40 && visible([-109, 84], 6)
            ? '黄兴铜像'
            : dist(at(), [-80, -404]) < 95 && visible([-57, -393], 2)
              ? '五一广场'
              : '长沙街头'
    const clearDial = () => {
      const { x, y, z } = camera.position
      const dir = new T.Vector3(-144.43, 12.31, -913.45).sub(camera.position)
      const range = dir.length()
      if (range < 5 || range > 61 || Math.abs(y - 1.6) > 1.1) return false
      dir.normalize()
      // The four dials project roughly 3.5 m from the tower's central axis.
      const end = range - 4.9
      return sim.cameraRange(x, z, y, dir.x, dir.z, dir.y, end) >= end && visible([-144.43, -913.45], 12.31)
    }
    const tower = place === '中山亭' && !selfie && s.walk && s.y < 2 && clearDial()
    const hour = opt.hour
    const owner = life(p),
      generation = albumGeneration
    void capture(renderer.domElement, place)
      .then(() => {
        if (p.life !== owner) return
        photograph(p, place)
        const paid = tower && clockPhoto(p, hour)
        game.save()
        toast(paid ? '钟楼朝暮 · 稿酬 +90' : '已保存 · ' + place)
        if (albumGeneration === generation && menu.page === 'phone' && app === 'photo') open('album')
      })
      .catch(() => toast('相册写入失败，请检查本机空间'))
      .finally(() => (busy = false))
  }
  return {
    open,
    leave,
    drink() {
      const l = life(p)
      if (!l.tea) {
        toast('背包里没有桂花茶，可到星城生活购买')
        return
      }
      l.tea--
      s.boost = 60
      game.save()
      toast('桂花茶　·　奔跑加速 60 秒')
    },
    frame,
    get zoom() {
      return menu.page === 'phone' && app === 'photo' ? magnification : 1
    },
    get rear() {
      return menu.page === 'phone' && app === 'photo' && !selfie
    },
    get front() {
      return menu.page === 'phone' && app === 'photo' && selfie
    },
    hint() {
      const stage = p.life?.story
      return stage === 1
        ? s.y > 50
          ? '相机 · 拍下国金观景台'
          : '手机 · 消息 · 前往西侧电梯'
        : stage === 2
          ? s.y > 50
            ? '互动 · 乘电梯下楼'
            : '手机 · 星城生活 · 购买桂花茶'
          : ''
    },
  }
}
