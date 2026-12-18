import { live } from '../render/live'
import { scooter } from '../vehicles/bike'
import { studio } from '../ui/studio'
import { gateGuide } from '../render/gates'
import { parkingGuide } from '../render/parking'
import { handset } from '../ui/phone'
import { coreSites, lift, entrance, terrace, clockSite } from '../city/coreSites'
import { showPrompt, promptFor, padName, slotsForScan } from '../input/actions'
import { router } from '../input/control'
import { aim } from '../input/axes'
import { diagnostics } from '../ui/diagnostics'
import { comparison } from '../platform/photos'
import { places } from '../city/places'
import { draftKey } from '../geo/contributions'
import { session } from '../missions/session'
import { shell } from '../ui/shell'
import { followTime } from '../input/classic'
import { confirmPulse, engineFeedback } from '../input/rumble'
import { device } from '../input/actions'
import { settings, platform, pc } from '../platform/runtime'
import { adapt, textureReport } from '../render/render'
import { FixedStep, interpolateAngle } from '../physics/step'
import { landmarks } from '../city/landmarks'
import { streetLife } from '../city/streets'
import * as T from 'three/webgpu'
import { init, render, camera, renderer, opt } from '../render/render'
import { cityScene } from '../city/city'
import { dist, stops, clamp, type Pt, type City, type Tile, type Segment } from '../geo/geo'
import { route, steerTo, lengthOf } from '../geo/navigation'
import { sportsCar } from '../vehicles/car'
import { makeWorld } from '../physics/physics'
import { actors } from '../traffic/actors'
import { hud } from '../ui/hud'
import '../ui/player.css'
import '../ui/pc.css'

const photoId = new URLSearchParams(location.search).get('compare')
const fixedCamera = photoId ? await comparison(photoId) : null
const worker = new Worker(new URL('../geo/map.worker.ts', import.meta.url), { type: 'module' })
const data = await new Promise<{ city: City; lines: Segment[]; tiles: Tile[] }>((resolve, reject) => {
  worker.onmessage = (e) => (e.data.error ? reject(Error(e.data.error)) : resolve(e.data))
  worker.onerror = reject
  worker.postMessage({
    desktopScene: pc,
    url: new URL(import.meta.env.BASE_URL + 'xiang.json', location.href).href,
    draft: new URLSearchParams(location.search).has('preview')
      ? JSON.parse(localStorage.getItem(draftKey) || 'null')
      : null,
  })
})
worker.terminate()
const [sim] = await Promise.all([makeWorld(data.tiles), init()])
const state = sim.state,
  car = sportsCar(),
  traffic = actors(data.lines, sim, car)
const showParking = parkingGuide()
const showGate = pc ? gateGuide() : undefined
const showBike = scooter()
const stream = cityScene(data.city, data.lines, data.tiles, sim.obstacle)
await places(data.city, data.lines, sim.obstacle)
const signals = streetLife(sim.obstacle, data.city)
await landmarks(sim.obstacle, data.city)
const syncClock = await coreSites(data.city, sim.obstacle)
const hasGarden = data.city.buildings.some((b) => b.id === 527545435 && !b.modified)
sim.obstacle(-117.1, -137, 1.6, 333, -0.018)
let red = false
const spawn: Pt = [-125.9, -129]
const pos = (): Pt => [state.x, state.z]
let fly = false,
  view = Math.PI,
  pitch = 0.065,
  zoom = settings.zoom,
  manual = 0,
  auto = false,
  arrived = false,
  destination = 2,
  nav: Pt[] = [],
  refresh = 0
const flight = new T.Vector3(),
  look = new T.Vector3(),
  arm = new T.Vector3()
const focus = (): Pt => (fixedCamera ? [fixedCamera.x, fixedCamera.z] : fly ? [flight.x, flight.z] : pos())
let queuedJump = false
let controls: ReturnType<typeof router> | undefined
const pressed = (k: string) => controls?.held(k) ?? false
let lights = true,
  scanning = false,
  peeking = false,
  peekPage = false,
  peekDetail = false,
  rear = false,
  simTime = 0,
  aimX = 0,
  aimY = 0
const cockpit = () => !fly && !state.walk && !state.bike && settings.cameraCar === 3
const eye = () => !fly && state.walk && settings.cameraWalk === 1
const mode = () => (fly ? '飞行' : state.walk ? '步行' : state.bike ? '骑行' : '驾驶')
const ui = hud(data.city, data.lines, action)
const clearInput = () => {
  controls?.reset()
  queuedJump = false
}
const debug = diagnostics(sim, data.city, data.lines)
let chunks = 0,
  previousRoute: Pt | undefined
const menu = shell(ui, action, clearInput)

document.addEventListener('contextmenu', (e) => {
  if (menu.active) e.preventDefault()
})
let lastSpeed = 0,
  weather = 0
function reset(at = spawn, yaw = Math.PI + 0.024, walk = false, level = 0) {
  fly = false
  auto = false
  arrived = false
  view = yaw
  pitch = 0.05
  manual = 0
  sim.setPose(at, yaw, walk, level)
  refresh = 0
  clearInput()
}
reset()
stream(...spawn, true)
// Prepare the actual traffic draws before entering play. Spawn only, without advancing simulation.
if (live) traffic.populate(spawn)
const game = await session(
  sim,
  menu,
  ui.toast,
  reset,
  () => {
    refresh = 0
    destination = -1
    auto = false
  },
  () => fly,
  () => traffic.walkers.some((w) => w.live && dist(pos(), w.p) < 4),
  car.style,
  data.lines,
)
const showcase = studio(menu, game, sim, () => reset(), car, ui.toast)
let beforeSelfie: number | undefined
const phone = handset(
  menu,
  game,
  sim,
  action,
  ui.toast,
  () => {
    if (beforeSelfie === undefined) {
      beforeSelfie = view
      view = state.yaw + Math.PI
    } else {
      view = beforeSelfie
      beforeSelfie = undefined
    }
    pitch = 0.035
    manual = pc ? settings.recenterDelay : 2
  },
  (dx, dy) => {
    view += dx * 0.0043 * (settings.invertX ? -1 : 1)
    pitch = clamp(pitch - dy * 0.003 * (settings.invertY ? -1 : 1), -1.23, 1.31)
    manual = pc ? settings.recenterDelay : 2
  },
)
platform.lifecycle(
  () => {
    menu.pause()
    game.save()
    clearInput()
    menu.persist()
  },
  () => {
    opt.distance = 190
    opt.traffic = 8
    opt.crowd = 14
  },
)
menu.main.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).dataset.job === 'taiping') action('go5')
})
function toggleFlight() {
  refresh = 0
  if (!fly) {
    flight.copy(camera.position)
    pitch = 0
    auto = false
  } else {
    view = state.yaw
    pitch = 0.05
  }
  fly = !fly
}
const scanBox = document.createElement('aside')
scanBox.id = 'districtScan'
scanBox.hidden = true
document.body.append(scanBox)
function nearestPlace() {
  const p = pos()
  return stops.map((a, i) => ({ i, name: a.name, d: dist(a.at, p) })).sort((a, b) => a.d - b.d)[0]
}
function scanCard() {
  const t = nearestPlace(),
    j = game.job.current(),
    keypad = device() === 'pad'
  const name = peekPage ? (j?.name ?? '自由探索') : game.nearBike() ? '共享电动车 CS01' : t.name
  const note = peekPage
    ? game.label() || '暂无进行中的任务'
    : game.nearBike()
      ? '在车旁互动扫码'
      : Math.round(t.d) + ' m　 /　' + (destination === t.i ? '正在导航' : '附近地标')
  scanBox.textContent = ''
  for (const [type, text] of [
    ['small', '星笺　 /　' + (peekPage ? '城市任务' : '街区速览')],
    ['strong', name],
    ['span', note],
    ['p', peekDetail ? '当前状态　' + mode() + '　 /　已打卡 ' + game.job.p.stamps.length + ' 处' : ''],
    [
      'b',
      keypad
        ? slotsForScan()
            .map((n, i) => padName(n) + ' ' + ['切页', '详情', '标记'][i])
            .join('　')
        : 'Z 切页　F 详情　T 标记',
    ],
  ]) {
    if (!text) continue
    const el = document.createElement(type)
    el.textContent = text
    scanBox.append(el)
  }
}
function releaseOverlay() {
  rear = peeking = peekPage = peekDetail = false
  scanBox.hidden = true
}
menu.main.addEventListener('click', (e) => {
  const id = (e.target as Element).closest<HTMLElement>('[data-quick]')?.dataset.quick
  if (!id) return
  menu.resume()
  if (id.startsWith('station')) {
    settings.station = Number(id.at(-1))
    menu.persist()
    ui.toast(['电台关闭', '湘江慢拍', '夜行五一'][settings.station])
    return
  }
  action(id)
})
function action(k: string) {
  if (pc && ['C', 'V'].includes(k)) return
  if (k === 'rear' || k === 'rearOff') {
    rear = k === 'rear'
    return
  }
  if (k === 'moving') {
    ui.toast('请停稳后再长按')
    return
  }
  if (k === 'exitSeat') {
    if (!state.walk && Math.abs(state.speed) <= 0.8) {
      clearInput()
      const before = pos(),
        rental = state.bike
      game.board()
      if (!rental && state.walk && !eye() && !cockpit()) traffic.changeSeat(before, pos(), false)
    }
    return
  }
  if (k === 'context') {
    const task = game.job.current(),
      target = game.job.target()
    if (task && !task.seconds && target && dist(pos(), target) <= (task.shift != null ? 3.5 : 7)) k = 'Interact'
    else if (!state.walk) k = 'lights'
    else if (game.nearBike() || (hasGarden && lift(pos(), state.y))) k = 'Interact'
    else k = game.canBoard() ? 'F' : 'Interact'
  }
  if (k === 'peekOff') {
    peeking = false
    scanBox.hidden = true
    return
  }
  if (k === 'peek') {
    peeking = true
    peekDetail = peekPage = false
    scanBox.hidden = false
    scanCard()
    return
  }
  if (peeking && k.startsWith('peek')) {
    if (k === 'peekPage') peekPage = !peekPage
    if (k === 'peekInfo') peekDetail = !peekDetail
    if (k === 'peekTag') {
      if (game.job.current()) ui.toast('任务导航中，已保留当前路线')
      else {
        const a = nearestPlace()
        action('go' + a.i)
        ui.toast('导航至 ' + a.name)
        confirmPulse()
      }
    }
    scanCard()
    return
  }
  if (k === 'stations' || k === 'tools') {
    const tools = k === 'tools'
    const items = tools
      ? [
          ['photo', '相机'],
          ['bag', '背包'],
          ['M', '地图'],
          ['missions', '任务'],
          ['guide', '图鉴'],
          ['garage', '车库'],
        ]
      : [
          ['station0', '关闭电台'],
          ['station1', '湘江慢拍'],
          ['station2', '夜行五一'],
        ]
    menu.content(
      tools ? '城市工具' : '选择电台',
      '<div class="' +
        (tools ? 'toolRing' : 'stationList') +
        '">' +
        items
          .map(
            ([id, label], i) => '<button style="--i:' + i + '" data-quick="' + id + '">' + label + '</button>',
          )
          .join('') +
        '</div><button data-quick="continueDrive">继续探索</button>',
    )
    return
  }
  if (k === 'continueDrive') return
  if (k === 'tea') {
    phone.drink()
    return
  }
  if (['contacts', 'chat', 'guide'].includes(k)) {
    phone.open(k)
    return
  }
  if (k === 'Interact' && state.walk && menu.active) traffic.interact()
  if (k === 'scooter') {
    game.findBike()
    return
  }
  if (k === 'scanBike') {
    game.scan()
    return
  }
  if (
    state.bike &&
    (['monument', 'clock', 'garden', 'R', 'C', 'V', 'AUX'].includes(k) || k.startsWith('jump'))
  ) {
    ui.toast('请先停稳并还车')
    return
  }
  if (k === 'careers') {
    game.careers()
    return
  }
  if (k === 'creator' || k === 'garage') {
    showcase.open(k)
    return
  }
  if (menu.page === 'phone' && ['Pause', 'Escape', 'phone'].includes(k)) {
    phone.leave()
    return
  }
  if (['phone', 'bag', 'photo'].includes(k)) {
    phone.open(k === 'phone' ? 'home' : k)
    if (device() === 'pad') confirmPulse()
    return
  }
  if (k === 'jumpPress') {
    queuedJump = state.walk && !fly
    return
  }
  if (
    (k === 'Interact' || k === 'F') &&
    hasGarden &&
    !fly &&
    state.walk &&
    lift(pos(), state.y) &&
    !game.job.current()
  ) {
    const up = state.y < 50
    reset(up ? terrace : entrance, -Math.PI / 2, true, up ? 60.25 : 0)
    pitch = up ? 0.196 : 0.04
    ui.toast(up ? 'L7  ·  雕塑花园   /   国金观景台' : '1F  ·  黄兴中路')
    return
  }
  if (k === 'garden' || k === 'clock' || k === 'monument') {
    if (game.job.current() || (!hasGarden && k === 'garden')) {
      ui.toast('当前无法快速前往')
      return
    }
    game.parked()
    destination = -1
    nav = []
    if (k === 'monument') reset([-105.5, 70], Math.PI + 0.47, true)
    else reset(k === 'garden' ? [-88, -44] : clockSite, k === 'garden' ? Math.PI / 2 : 0.146, true)
    pitch = k === 'clock' ? 0.29 : k === 'monument' ? 0.31 : 0.14
    menu.resume()
    return
  }
  if (k === 'settings') {
    menu.open('controls')
    return
  }
  if (k === 'camera' || k === 'perspective') {
    if (state.walk) settings.cameraWalk = 1 - settings.cameraWalk
    else if (state.bike) {
      settings.cameraBike = (settings.cameraBike + 1) % 3
    } else settings.cameraCar = k === 'perspective' ? (cockpit() ? 1 : 3) : (settings.cameraCar + 1) % 4
    view = state.yaw
    pitch = 0.035
    manual = 0
    menu.persist()
    ui.toast(
      state.walk
        ? eye()
          ? '第一人称'
          : '第三人称'
        : ['近景', '中景', '远景', '驾驶舱'][state.bike ? settings.cameraBike : settings.cameraCar],
    )
    return
  }
  if (k === 'crouch' && fly) return
  if (k === 'crouch') {
    if (state.walk) sim.toggleCrouch()
    else {
      view = state.yaw
      pitch = 0.04
      manual = 0
    }
    return
  }
  if (k === 'lights') {
    if (state.walk) {
      if (fly || state.y > 1.4 || game.job.current()) {
        ui.toast('当前无法呼车')
        return
      }
      const site = sim.parking()
      if (site) {
        game.parked({ at: site, yaw: state.yaw })
        ui.toast('车辆已送到身旁')
      } else ui.toast('附近没有足够停车空间')
    } else {
      lights = !lights
      car.beam.visible = lights
      car.white.color.setScalar(lights ? 4 : 0.23)
      ui.toast(lights ? '车灯已开' : '车灯已关')
    }
    return
  }
  if (k === 'radio') {
    settings.station = (settings.station + 1) % 3
    menu.persist()
    ui.toast(['电台关闭', '湘江慢拍', '夜行五一'][settings.station])
    return
  }
  if (k === 'scan') {
    scanning = !scanning
    ui.toast(scanning ? '街区扫描已开启' : '扫描结束')
    return
  }
  if (k === 'save') {
    game.save(3)

    return
  }
  if (k === 'load') {
    game.restore(3)
    return
  }
  if (
    k === 'F' &&
    state.walk &&
    !fly &&
    !game.park &&
    traffic.walkers.some((w) => w.live && dist(pos(), w.p) < 3)
  )
    k = 'Interact'
  if (
    k === 'F' &&
    !game.job.current()?.seconds &&
    game.job.target() &&
    dist(pos(), game.job.target()!) < 7 &&
    !state.walk
  )
    k = 'Interact'
  if (k === 'exitGame') {
    void Promise.resolve(game.save()).then((ok) => {
      if (ok !== false) {
        menu.open('end')
        void platform.exit()
      }
    })
    menu.persist()
    return
  }
  if (k === 'Full') {
    void menu.fullscreen()
    return
  }
  if (k === 'Escape' || k === 'Pause') {
    if (menu.active) menu.pause()
    else if (menu.page === 'home') menu.resume()
    else menu.open('home')
    return
  }
  if (k === 'M' || k === 'P') {
    if (menu.page === k) menu.resume()
    else menu.open(k)
    return
  }
  if (k === 'L') {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ errors: window.xiangErrors, opt, stats, mode: mode(), position: pos() }, null, 2)],
        { type: 'application/json' },
      ),
    )
    a.download = 'xiang-log.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
    return
  }
  if (k === 'missions') {
    game.show()
    return
  }
  if (k === 'saves') {
    game.saves()
    return
  }
  if (k === 'Interact') {
    if (!fly) game.tick(0, true)
    return
  }
  if (
    game.job.current() &&
    (['R', 'V', 'C', 'N', 'AUX'].includes(k) || k.startsWith('go') || k.startsWith('jump'))
  ) {
    ui.toast('请先完成或放弃当前任务')
    return
  }
  if (!menu.active) menu.resume()
  menu.audio?.click()
  if (k === 'R') {
    game.parked()
    reset()
    destination = 2
    clearInput()
    ui.toast('已返回黄兴中路')
  }
  if (k === 'F' || k === 'C') {
    clearInput()
    if (fly && k === 'C' && state.walk) {
      toggleFlight()
      if (game.park && dist(pos(), game.park.at) <= 6) game.board()
    } else if (fly || (k === 'C' && state.walk)) toggleFlight()
    else {
      const rental = state.bike
      const before = pos(),
        enter = state.walk
      game.board()
      if (!rental && enter !== state.walk && !eye() && !cockpit())
        traffic.changeSeat(enter ? before : pos(), enter ? pos() : before, enter)
    }
  }
  if (k === 'V') {
    fly = true
    auto = false
    flight.set(340, 242, 507)
    refresh = 0
    view = -0.258
    pitch = -0.087
  }
  if (k === 'T') {
    weather = (weather + 1) % 4
    const [hour, rain, wet] = [
      [17.65, 0, 0.74],
      [21, 0.83, 1],
      [10.3, 0, 0.08],
      [18.3, 0.24, 0.87],
    ][weather]
    Object.assign(opt, { hour, rain, wet })
    ui.toast(['日落', '雨夜', '晴天', '暮色小雨'][weather])
  }
  if (k === 'N') {
    destination = -1
    nav = []
    auto = false
  }
  if (k === 'AUX') {
    if (fly || state.walk || destination < 0) {
      ui.toast('请先进入驾驶模式并选择目的地')
      return
    }
    auto = !auto
    refresh = 0
    ui.toast(auto ? '自动驾驶　·　转向或制动接管' : '已切换手动驾驶')
  }
  if (k.startsWith('go')) {
    destination = +k.slice(2)
    arrived = false
    refresh = 0
    if (fly) toggleFlight()
    ui.toast('正在导航至 ' + stops[destination].name)
  }
  if (k.startsWith('jump')) {
    const i = +k.slice(4),
      a = stops[i]
    game.parked()
    reset(a.at, a.yaw, i >= 3)
    destination = -1
    nav = []
    ui.toast(a.name)
  }
}
const canvas = renderer.domElement
controls = router({
  menu,
  action,
  fly: () => fly,
  walk: () => state.walk,
  speed: () => state.speed,
  toast: ui.toast,
  look: (x, y) => {
    if (menu.active) {
      aimX += x
      aimY += y
      manual = pc ? settings.recenterDelay : 2
    } else if (phone.front || phone.rear) {
      view += x * 0.0043
      pitch = clamp(pitch - y * 0.003, -1.23, 1.31)
    }
  },
  stop: () => {
    releaseOverlay()
    aimX = aimY = 0
    queuedJump = false
    auto = false
  },
})
function input(dt: number) {
  const factor = settings.smoothing > 0 ? 1 - Math.exp(-dt / settings.smoothing) : 1
  let { throttle, turn, brake, service, sprint, rx, ry } = controls!.read(dt)
  const [dx, dy] = aim(aimX * factor, aimY * factor, rx, ry, dt, settings.padSensitivity)
  view += dx * (settings.invertX ? -1 : 1)
  pitch = clamp(pitch - dy * (settings.invertY ? -1 : 1), -1.23, 1.31)
  if (rx || ry) manual = pc ? settings.recenterDelay : 2
  aimX *= 1 - factor
  aimY *= 1 - factor
  zoom += (settings.zoom - zoom) * factor
  if (brake || service || throttle || turn) {
    auto = false
    arrived = false
  }
  // Near the target cap drive torque for accurate keyboard, controller and touch corrections.
  if (
    !state.walk &&
    game.job.current()?.parkingYaw != null &&
    dist(pos(), game.job.target()!) < 7 &&
    game.job.p.active?.i === 1 &&
    throttle * state.speed >= 0
  ) {
    throttle *= clamp((2.5 - Math.abs(state.speed)) * 0.32, 0, 0.42)
  }
  if (auto && nav.length) {
    const err = steerTo(pos(), state.yaw, state.speed, nav)
    turn = clamp(err * 2.55, -1, 1)
    const light = red && state.x > -133 && state.x < -120 && state.z > 2 && state.z < 31
    const speed = Math.min(
      Math.sqrt(Math.max(0, sim.ahead(sim.body, Math.sin(state.yaw), -Math.cos(state.yaw), 24) - 1.8) * 12),
      light ? Math.sqrt(Math.max(0, 29 - state.z) * 10) : 99,
      14 / (1 + Math.abs(err) * 2.4),
      Math.sqrt(Math.max(0, lengthOf(nav) - 2) * 10),
    )
    throttle = clamp((speed - state.speed) * 0.83, -1, 1)
  }
  if (arrived && Math.abs(state.speed) > 0.01) brake = true
  if (fly) {
    const v = sprint || pressed('ShiftLeft') ? 111 : 28,
      c = Math.cos(view),
      s = Math.sin(view)
    const dy =
      Number(pressed('Interact')) - Number(pressed('camera') || pressed('KeyQ')) + Number(pressed('Space'))
    flight.x = clamp(flight.x + (throttle * s * Math.cos(pitch) + turn * c) * v * dt, -1040, 1040)
    flight.z = clamp(flight.z + (-throttle * c * Math.cos(pitch) + turn * s) * v * dt, -1040, 1040)
    flight.y = clamp(flight.y + (throttle * Math.sin(pitch) + dy) * v * dt, 1.2, 780)
    lastSpeed = Math.hypot(throttle, turn, dy) * v
    throttle = 0
    turn = 0
    brake = true
  }
  return { control: { throttle, turn, brake, service }, sprint }
}
function cameraUpdate(dt: number, [x, z]: Pt) {
  manual = followTime(
    manual,
    dt,
    state.speed,
    pc ? settings.recenter : 'always',
    pc ? settings.recenterDelay : 2,
    !!controls?.looking || rear,
  )
  const normalView = view,
    normalPitch = pitch
  if (rear && !state.walk) {
    view = state.yaw + Math.PI
    pitch = 0.01
  }
  if ((phone.rear && state.walk && !fly) || ((eye() || cockpit()) && !phone.front)) {
    if (state.walk)
      camera.position.set(x, state.y + (settings.avatar % 2 ? 0.735 : 0.813) - (state.crouch ? 0.32 : 0), z)
    else {
      // Follow the driver's actual seat and suspension, including the scale of low roof cars.
      car.body.localToWorld(camera.position.set(-0.34, 1.166, 0.095))

      if (!controls?.looking && manual <= 0) {
        const d = state.yaw - view
        view += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 13))
        pitch += (0.035 - pitch) * (1 - Math.exp(-dt * 5))
      }
    }
    const elevation = pitch - (state.walk ? 0.045 : 0.104)
    look
      .set(Math.sin(view) * Math.cos(elevation), Math.sin(elevation), -Math.cos(view) * Math.cos(elevation))
      .add(camera.position)
    lastSpeed = state.speed
  } else if (state.walk && phone.front && !fly) {
    const y = state.y + (settings.avatar % 2 ? 0.625 : 0.701) - (state.crouch ? 0.32 : 0)
    const angle = 0.12 - pitch
    arm.set(-Math.sin(view) * Math.cos(angle), Math.sin(angle), Math.cos(view) * Math.cos(angle))
    const range = sim.cameraRange(x, z, y, arm.x, arm.z, arm.y, 1.22)
    camera.position.set(x, y, z).addScaledVector(arm, Math.max(0.36, range))
    look.set(x, y + Math.sin(pitch) * 0.24, z)
    lastSpeed = state.speed
  } else if (fly) {
    camera.position.copy(flight)
    look.set(Math.sin(view) * Math.cos(pitch), Math.sin(pitch), -Math.cos(view) * Math.cos(pitch)).add(flight)
  } else {
    if (!controls?.looking && manual <= 0 && !state.walk) {
      const d = state.yaw - view
      view += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-dt * 6.1))
      pitch += (0.047 - pitch) * (1 - Math.exp(-dt * 3.1))
    }
    const l =
      (state.walk
        ? state.crouch
          ? 3.1
          : 4.25
        : state.bike
          ? [3.2, 4.2, 5.9][settings.cameraBike]
          : [4.85, 6.46, 9.2, 6.46][settings.cameraCar] + Math.abs(state.speed) * 0.042) *
      zoom *
      (camera.aspect < 0.85 ? 1.29 : 1)
    const a = (state.walk ? 0.2 : 0.268) - pitch
    arm.set(-Math.sin(view) * Math.cos(a), Math.sin(a), Math.cos(view) * Math.cos(a))
    const y = state.walk ? 0.5 + state.y : state.bike ? 1 : 1.14
    let range = sim.cameraRange(x, z, y, arm.x, arm.z, arm.y, l)
    // Lean overhead if a planter or pedestrian would push the camera through the rider.
    if (range < 1.3 && (state.bike || state.walk)) {
      for (const angle of [0.64, 1.01, 1.36]) {
        const dx = -Math.sin(view) * Math.cos(angle),
          dy = Math.sin(angle),
          dz = Math.cos(view) * Math.cos(angle)
        const next = sim.cameraRange(x, z, y, dx, dz, dy, l)
        if (next > range) {
          range = next
          arm.set(dx, dy, dz)
        }
        if (next > 2.55) break
      }
    }
    camera.position.set(x, y, z).addScaledVector(arm, range)
    camera.position.y = Math.max(state.y > 50 ? 60.6 : 0.36, camera.position.y)
    look.set(x, y + Math.sin(pitch) * l, z)
    if (pitch > 0.22 || pitch < -0.2) look.y = y + Math.sin(pitch) * l * 0.4
    lastSpeed = state.speed
  }
  const transfer = traffic.seatView()
  car.door(transfer?.k ?? 0)
  if (transfer && !fly && !eye() && !cockpit() && !phone.rear && !phone.front) {
    const { from, to, k } = transfer
    const orbit = Math.sin(Math.PI * k)
    const sideX = from[0] - to[0],
      sideZ = from[1] - to[1]
    const distance = Math.max(Math.hypot(sideX, sideZ), 0.1)
    const dx = sideX / distance,
      dz = sideZ / distance
    const mix = T.MathUtils.smoothstep(k, 0, 1)
    const cx = from[0] - sideX * mix,
      cz = from[1] - sideZ * mix
    arm
      .set(-Math.sin(view) + dx * orbit * 1.32, 0.202 + orbit * 0.04, Math.cos(view) + dz * orbit * 1.32)
      .normalize()
    const len = 4.25 + mix * ([4.85, 6.46, 9.2, 6.46][settings.cameraCar] - 4.25) - orbit * 1.68
    const height = 1.305 - 0.165 * mix
    // Start the camera sweep above the stationary chassis. Keep world and pedestrian contacts enabled.
    const lift = state.walk ? Math.max(0, 1.72 - height) : 0
    const range = sim.cameraRange(cx, cz, height + lift, arm.x, arm.z, arm.y - lift / len, len)
    look.set(cx, height, cz)
    camera.position.copy(look).addScaledVector(arm, Math.max(1.35, range))
    look.y += Math.sin(pitch) * len
  }
  camera.near = eye() || cockpit() ? 0.035 : fly ? clamp(camera.position.y * 0.014, 0.14, 4) : 0.14
  camera.lookAt(look)
  camera.fov = phone.front && state.walk ? 41 : opt.fov + (fly ? 0 : Math.min(12, Math.abs(state.speed) * 0.38))
  if (phone.zoom > 1)
    camera.fov = T.MathUtils.radToDeg(
      2 * Math.atan(Math.tan(T.MathUtils.degToRad(camera.fov / 2)) / phone.zoom),
    )
  if (fixedCamera) {
    const { x, y, z, yaw, pitch, fov } = fixedCamera
    camera.position.set(x, y, z)
    camera.rotation.set((pitch * Math.PI) / 180, (-yaw * Math.PI) / 180, 0, 'YXZ')
    camera.fov = fov
  }
  camera.updateProjectionMatrix()
  if (rear) {
    view = normalView
    pitch = normalPitch
  }
}
if (fixedCamera) {
  document.getElementById('shell')!.hidden = true
  document.getElementById('ui')!.hidden = true
}
const info = renderer.info
const backend = renderer.backend as typeof renderer.backend & {
  trackTimestamp: boolean
  isWebGPUBackend: boolean
}
const stats = {
  fps: 0,
  frameMs: 0,
  cpuMs: 0,
  stages: [0, 0, 0, 0, 0],
  gpuMs: null as number | null,
  draw: 0,
  tri: 0,
  bytes: 0,
  backend: backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2',
  count: 0,
}
const samples: number[] = []
const physicsClock = new FixedStep()
let last = performance.now(),
  nextHUD = 0,
  readPending = false,
  lastTime = 0
function metrics() {
  const memory = (performance as Performance & { memory?: { usedJSHeapSize: number } }).memory
  return [
    textureReport().profile + ' · ' + textureReport().device + ' · ' + textureReport().adapter,
    'CSS ' +
      innerWidth +
      ' × ' +
      innerHeight +
      ' · DPR ' +
      devicePixelRatio +
      ' · 实际倍率 ' +
      (canvas.width / innerWidth / devicePixelRatio).toFixed(2) +
      ' · 动态 ' +
      textureReport().dynamicFactor.toFixed(3),
    '近景 LOD 车辆 ' +
      traffic.count.nearCars +
      ' · 骨骼角色 ' +
      traffic.count.nearPeople +
      ' · 路段 ' +
      data.lines.length,
    '细节区块 ' +
      chunks +
      ' / ' +
      data.tiles.length +
      '　车辆 ' +
      traffic.count.cars +
      '　行人 ' +
      traffic.count.people,
    '避让 ' +
      traffic.count.yielding +
      '　恢复 ' +
      traffic.count.stagger +
      '　制动 ' +
      traffic.cars.filter((c) => c.live && c.stop).length +
      '　碰撞体 ' +
      sim.world.colliders.len(),
    '行人接触 ' +
      state.pedHits +
      '　车损 ' +
      state.damage.toFixed(1) +
      '%　丢弃积压 ' +
      physicsClock.dropped.toFixed(2) +
      's',
    '纹理 ' +
      textureReport().source +
      ' · ' +
      textureReport().format +
      ' / ' +
      textureReport().mips +
      ' 级 · ' +
      textureReport().aa,
    'CPU 主线程 ' + stats.cpuMs.toFixed(2) + ' ms / 利用率不可用',
    stats.backend + '  ' + canvas.width + ' × ' + canvas.height,
    stats.fps.toFixed(1) + ' FPS    ' + stats.frameMs.toFixed(2) + ' ms / 帧',
    'Draw Calls  ' + stats.draw + '   三角形  ' + stats.tri.toLocaleString(),
    'GPU 渲染  ' + (stats.gpuMs ? stats.gpuMs.toFixed(2) + ' ms' : '不可用') + '  利用率 不可用',
    '渲染资源  ' + (stats.bytes ? (stats.bytes / 1048576).toFixed(1) + ' MiB' : '不可用') + '  显存 不可用',
    'JS 堆  ' +
      (memory ? (memory.usedJSHeapSize / 1048576).toFixed(1) + ' MiB' : '不可用') +
      '    碰撞 ' +
      state.hits,
  ].join('\n')
}
let deadline = 0,
  thermal = 0,
  previousLimit = 0
window.addEventListener('xiang-thermal', (e) => {
  thermal = (e as CustomEvent).detail?.status ?? (e as Event & { status?: number }).status ?? 0
})
function frame(now: number) {
  if (!live) controls?.poll(now)
  const limit = menu.active
    ? thermal >= 3
      ? Math.min(30, settings.frameLimit || 60)
      : settings.frameLimit
    : phone.rear || phone.front
      ? 30
      : platform.coarse
        ? 12
        : 30
  if (limit !== previousLimit) {
    previousLimit = limit
    deadline = 0
    last = now - 16
  }
  if (limit > 0) {
    if (now < deadline - 0.4) {
      requestAnimationFrame(frame)
      return
    }
    const n = 1000 / limit
    deadline = Math.max(now - n * 0.9, deadline) + n
  } else deadline = now
  if (live) {
    live.begin(menu.active)
    controls?.poll(now)
  }
  const delta = now - last
  last = now
  const started = performance.now()
  if (!menu.active) controls?.read(Math.min(0.1, delta * 0.001))
  const dt = menu.active ? clamp(delta * 0.001, 0, 0.1) : 0
  if (delta > 0) {
    samples.push(delta)
    if (samples.length > 90) samples.shift()
  }
  const p = focus()
  if (refresh === 0) previousRoute = undefined
  refresh -= dt
  if (
    refresh <= 0 &&
    (refresh === 0 || !previousRoute || dist(previousRoute, p) > 0.28 || auto || refresh < -3)
  ) {
    previousRoute = p
    const goal = game.job.target()
    nav = goal
      ? game.job.current()?.shift != null && game.job.current()?.travel !== 'drive' && dist(p, goal) < 38
        ? [p]
        : route(p, goal, data.lines, state.walk)
      : destination >= 0 && !fly
        ? route(p, stops[destination].p, data.lines, state.walk)
        : []
    if (goal) {
      if (!nav.length) nav = [p]
      nav.push(goal)
    } else if (!nav.length) auto = false
    else if (lengthOf(nav) < 5 && dist(p, nav.at(-1)!) < 10) {
      arrived = auto
      destination = -1
      auto = false
      nav = []
      ui.toast('已到达目的地附近')
    }
    refresh = auto ? 0.075 : 0.35
  }
  const { control, sprint } = menu.active
    ? input(dt)
    : { control: { throttle: 0, turn: 0, brake: false, service: false }, sprint: false }
  simTime += dt
  red = signals(simTime)
  let impact = 0
  const alpha = physicsClock.advance(menu.active ? delta / 1000 : 0, () => {
    traffic.step(p, pos(), red, pressed('KeyH'))
    sim.tick(queuedJump && state.walk ? { ...control, brake: true } : control, opt.wet, view, sprint)
    queuedJump = false
    impact = Math.max(state.impact, impact)
  })
  const simulated = performance.now()
  const prev = sim.previous
  const visual: Pt = [prev.x + (state.x - prev.x) * alpha, prev.z + (state.z - prev.z) * alpha]
  const yaw = interpolateAngle(prev.yaw, state.yaw, alpha)
  traffic.draw(
    alpha,
    visual,
    yaw,
    state.walk && (!eye() || phone.front) && !phone.rear,
    !fly && !cockpit() && !state.bike,
    menu.page === 'phone' && !phone.front && !phone.rear,
    phone.front,
  )
  const park = game.park
  showBike(
    state,
    visual,
    yaw,
    dt,
    game.job.current()?.shift != null ? game.job.target() : undefined,
    lights,
    game.scooterPark,
  )
  car.root.visible = !state.bike && (!state.walk || !!park)
  car.root.position.set(park?.at[0] ?? visual[0], 0, park?.at[1] ?? visual[1])
  car.root.rotation.y = -(park?.yaw ?? yaw)
  car.update(
    dt,
    park ? 0 : state.speed,
    state.turn,
    control.brake || control.service || control.throttle * state.speed < 0,
    state.suspension,
    cockpit(),
  )
  cameraUpdate(dt, visual)
  if (menu.active) {
    const vel = sim.body.linvel()
    if (pc && !fly)
      engineFeedback(
        state,
        now,
        impact,
        control.brake || !!control.service || control.throttle * state.speed < 0,
        Math.abs(vel.x * Math.cos(state.yaw) + vel.z * Math.sin(state.yaw)),
      )
    game.tick(game.job.current()?.gateAxes ? Math.max(0, delta / 1000) : dt)
  }
  showParking(game.parking())
  showGate?.(game.job)
  const animated = performance.now()
  chunks = stream(...p)
  const streamed = performance.now()
  debug(now, p, samples)
  if (menu.active) {
    adapt(delta)
    menu.audio?.update(
      state.stride,
      lastSpeed,
      state.turn,
      control.throttle,
      control.brake || control.service || state.speed * control.throttle < 0,
      pressed('KeyH'),
      state.walk,
      fly,
      opt.rain,
      impact,
      p,
      view,
      traffic.cars,
      state.bike,
    )
  }
  syncClock?.(opt.hour)
  if (!showcase.render()) render(dt)
  else if (canvas.style.opacity === '0') canvas.style.opacity = '1'
  phone.frame()
  const submitted = performance.now()
  stats.cpuMs = submitted - started
  if (backend.trackTimestamp && !readPending) {
    readPending = true
    renderer
      .resolveTimestampsAsync()
      .then((n) => {
        if (n && n > 0) {
          stats.gpuMs = n
          lastTime = performance.now()
        }
      })
      .finally(() => (readPending = false))
  }
  if (now - lastTime > 1500) stats.gpuMs = null
  stats.count++
  stats.frameMs = samples.reduce((a, b) => a + b, 0) / Math.max(1, samples.length)
  stats.fps = stats.frameMs ? 1000 / stats.frameMs : 0
  stats.draw = info.render.drawCalls
  stats.tri = info.render.triangles
  stats.bytes = info.memory.total
  if (now > nextHUD) {
    if (peeking) scanCard()
    ui.update(
      p,
      view,
      lastSpeed,
      mode(),
      nav,
      destination,
      auto,
      menu.page === 'P' ? metrics() : '',
      game.canBoard(),
      !!(state.walk && hasGarden && lift(pos(), state.y)) ||
        !!(game.job.current() && !game.job.current()!.seconds) ||
        game.nearBike() ||
        game.nearNpc() ||
        stops.some((a) => !game.job.p.stamps.includes(a.name) && Math.min(dist(a.p, p), dist(a.at, p)) < 26),
    )
    ui.coins(game.job.p.coins, game.job.p.streak)
    showPrompt(
      document.getElementById('quest')!,
      scanning
        ? stops
            .map((a) => [a.name, Math.round(dist(a.at, p))] as const)
            .sort((a, b) => a[1] - b[1])
            .slice(0, 3)
            .map((a) => a.join(' ') + 'm')
            .join(' · ')
        : state.walk && hasGarden && lift(pos(), state.y)
          ? state.y > 50
            ? promptFor('Interact', '电梯回到街面')
            : promptFor('Interact', '乘电梯前往 L7')
          : game.job.current()
            ? game.label()
            : phone.hint() || game.label(),
    )
    if (game.job.current())
      document.getElementById('dest')!.textContent = game.job.current()!.name.split(' · ')[0]
    nextHUD = now + 85
  }
  stats.stages = [
    simulated - started,
    animated - simulated,
    streamed - animated,
    submitted - streamed,
    performance.now() - submitted,
  ]
  if (stats.count === 1) {
    document.querySelector('#loading')?.remove()
    if (menu.page === 'home' && new URLSearchParams(location.search).get('padtest') === '1')
      menu.open('padtest')
  }
  window.dispatchEvent(new CustomEvent('xiang-frame', { detail: { delta, ...stats } }))
  requestAnimationFrame(frame)
}
declare global {
  interface Window {
    xiangErrors: string[]
  }
}
Object.assign(window, {
  ready: true,
  stats,
  xiang: {
    isolated: platform.isolated,
    controls,
    state,
    sim,
    traffic,
    menu,
    settings,
    game,
    data,
    opt,
    action,
    reset,
    mode,
    focus,
    status: () => ({
      auto,
      arrived,
      destination,
      remaining: lengthOf(nav),
      eye: eye(),
      cockpit: cockpit(),
      view,
      y: camera.position.y,
    }),
    metrics,
    thermal: () => thermal,
    textureReport,
  },
})
requestAnimationFrame(frame)
