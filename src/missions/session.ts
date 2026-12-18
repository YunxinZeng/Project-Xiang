import { confirmPulse } from '../input/rumble'
import { ticket, readTicket } from '../vehicles/bike'
import { shifts, shiftJob, answers, allows, dock } from './careers'
import { promptFor } from '../input/actions'
import { alignment, parkingHint } from './parking'
import { account, life, migrateLife } from './life'
import { platform } from '../platform/runtime'
import { jobs, endlessJob, stampPay, comboBonus, type Job, type Progress, type Outcome } from './jobs'
import { stops, dist, type Pt, type Segment } from '../geo/geo'
import type { Simulation } from '../physics/physics'
import type { shell } from '../ui/shell'
import { opt } from '../render/render'
type Vehicle = {
  profile?: import('../vehicles/car').Profile
  id: string
  name: string
  paint: string
  requires?: string
  estate?: boolean
  taxi: boolean
  accel: number
  top: number
}
type Park = { at: Pt; yaw: number }
type Save = {
  version: 2
  date: string
  at: Pt
  yaw: number
  walk: boolean
  bike?: boolean
  scooter?: Park
  progress: Progress
  damage: number
  model: number
  hour: number
  wet: number
  rain: number
  level?: number
  park?: Park
  upgrade?: number
}
const stageCost = [240, 560, 980]
export const pedFine = 25
const fmt = (n: number) => n.toFixed(3) + ' s'
export async function session(
  sim: Simulation,
  menu: ReturnType<typeof shell>,
  toast: (s: string) => void,
  reset: (p: Pt, y: number, w: boolean, level?: number) => void,
  route: () => void,
  fly: () => boolean,
  npc: () => boolean,
  paint: (v: Vehicle) => void,
  lines: Segment[] = [],
) {
  const list = await platform.content<Job[]>('content/missions.json'),
    cars = await platform.content<Vehicle[]>('content/vehicles.json')
  const job = jobs(list, lines),
    { p } = job,
    s = sim.state,
    position = (): Pt => [s.x, s.z]
  const slots = await platform.load<(Save | null)[]>('xiang.slots.2', [null, null, null])
  let park: Park | undefined,
    remove: (() => void) | undefined,
    clock = 0,
    playing = false,
    upgrade = 0,
    lastPeds = 0,
    offered: { order?: Job; ride?: Job } = {}
  function parked(a?: Park) {
    remove?.()
    park = a
    remove = a ? sim.obstacle(...a.at, 1.9, 4.4, -a.yaw, 1.5) : undefined
  }
  const unlocked = (v: Vehicle) => !v.requires || p.best[v.requires] != null
  function change(i: number) {
    if (!cars[i] || !unlocked(cars[i])) return
    const v = cars[i]
    s.model = i
    s.accel = v.accel * (1 + 0.09 * upgrade)
    s.top = v.top * (1 + 0.05 * upgrade)
    paint(v)
  }
  change(0)
  let scooterPark: Park = { at: [...dock], yaw: Math.PI }
  let removeDock: (() => void) | undefined
  function rental(on: boolean) {
    sim.rental(on)
    removeDock?.()
    removeDock = on ? undefined : sim.obstacle(...scooterPark.at, 0.62, 1.8, -scooterPark.yaw, 1.07)
  }
  rental(false)
  const nearBike = () =>
    s.walk &&
    !fly() &&
    s.y < 1.6 &&
    !s.airborne &&
    dist(position(), scooterPark.at) < 3.2 &&
    (!p.active || job.current()?.travel === 'either')
  function findBike() {
    if (s.bike || p.active) {
      menu.content(
        '共享电动车',
        '<p>请先完成当前行程。配送途中可在车旁扫码。</p>' + btn('continue', '回到街道'),
      )
      return
    }
    if (!s.walk && Math.abs(s.speed) > 0.8) {
      menu.content('请先停车', '<p>停稳后再前往租车点。</p>')
      return
    }
    const [x, z] = scooterPark.at
    const side = sim.safeApproach(scooterPark.at, scooterPark.yaw)
    if (!side) {
      toast('车辆周围空间不足，请从街道步行靠近')
      return
    }
    parked()
    route()
    reset(side, Math.atan2(x - side[0], side[1] - z), true)
    menu.resume()
    toast('靠近黄色电动车，互动扫码')
  }
  function scan() {
    if (!nearBike()) {
      menu.content('扫一扫', '<p>请步行靠近黄色共享电动车。</p>' + btn('findBike', '前往租车点'))
      return
    }
    menu.content(
      '扫码骑行',
      '<p>共享电动车　 /　 CS01　 ·　 本次 0 元</p><div class="reader"><img alt="CS01 车身码" src="' +
        ticket +
        '"></div>' +
        '<p>游戏内模拟扫码，停车后选择还车。无需真实摄像头或支付。</p>' +
        btn('unlock', '扫描车身码并解锁') +
        btn('continue', '暂不骑行'),
    )
  }
  function save(i = 0) {
    if (!playing && !i) return
    slots[i] = {
      version: 2,
      date: new Date().toLocaleString('zh-CN'),
      level: s.y > 50 ? 60.25 : 0,
      at: position(),
      yaw: s.yaw,
      walk: s.walk,
      bike: s.bike,
      scooter: structuredClone(scooterPark),
      progress: structuredClone(p),
      model: s.model,
      damage: s.damage,
      hour: opt.hour,
      wet: opt.wet,
      rain: opt.rain,
      park,
      upgrade,
    }
    clock = 0
    return platform.save('xiang.slots.2', slots).then((ok) => {
      if (!ok) toast('存档写入失败')
      else if (i === 3) toast('已快速保存')
      return ok
    })
  }
  function restore(i: number) {
    const v = slots[i]
    if (
      !v ||
      v.version !== 2 ||
      !cars[v.model] ||
      (cars[v.model].requires && v.progress?.best?.[cars[v.model].requires!] == null) ||
      !v.at?.every((n) => Number.isFinite(n) && Math.abs(n) < 1040)
    ) {
      toast('未找到有效存档')
      return
    }
    delete p.life
    delete p.active
    const progress = structuredClone(v.progress)
    if (progress.active) {
      delete progress.active.hold
      const index = progress.active.job?.shift
      if (index != null) {
        if (!shifts[index] || ![0, 1].includes(progress.active.i)) delete progress.active
        else progress.active.job = shiftJob(index)
      }
    }
    Object.assign(p, { streak: 0, best: {} }, progress)
    migrateLife(p)
    if (!job.target()) delete p.active
    upgrade = Math.min(3, Math.max(0, v.upgrade ?? 0))
    change(v.model)
    s.damage = v.damage
    lastPeds = s.pedHits
    scooterPark =
      v.scooter?.at?.length === 2 &&
      v.scooter.at.every((n) => Number.isFinite(n) && Math.abs(n) < 1040) &&
      Number.isFinite(v.scooter.yaw)
        ? structuredClone(v.scooter)
        : { at: [...dock], yaw: Math.PI }
    offered = {}
    rental(!!v.bike && !v.walk)
    reset(v.at, v.yaw, v.walk, v.walk && v.level === 60.25 ? 60.25 : 0)
    parked(v.park)
    route()
    Object.assign(opt, { hour: v.hour, wet: v.wet, rain: v.rain })
    menu.resume()
    toast('已读取本地存档')
  }
  const btn = (k: string, n: string) => '<button data-job="' + k + '">' + n + '</button>'
  function refreshOffers() {
    if (s.bike || s.walk || fly() || Math.abs(s.speed) > 0.8 || p.active) return
    offer('order')
    offer('ride')
  }
  function offer(kind: 'ride' | 'order', replace = false) {
    if (s.bike || s.walk || fly() || Math.abs(s.speed) > 0.8 || p.active) return
    const first = offered[kind]?.steps[0]
    if (replace || (first && dist(position(), [first[0], first[1]]) > 7)) delete offered[kind]
    offered[kind] ??= endlessJob(position(), lines, Math.random, kind === 'ride')
    return offered[kind]
  }
  function accept(kind: 'ride' | 'order') {
    const j = offer(kind)
    if (!j) return false
    offered = {}
    begin(j)
    save()
    menu.resume()
    return true
  }
  function recordLine() {
    const rows = list
      .filter((j) => j.seconds)
      .map((j) => j.name.split(' · ')[1] + '　最佳 ' + (p.best[j.id] != null ? fmt(p.best[j.id]) : '—'))
    return rows.length ? '<p>' + rows.join('　·　') + '</p>' : ''
  }
  function careers() {
    menu.content(
      '职业中心',
      '<p>体验班次　·　游戏内模拟　 /　 余额 ' +
        p.coins +
        ' 元</p>' +
        (job.current()
          ? '<p>进行中　' +
            job.current()!.name +
            '</p>' +
            btn('continue', '继续工作') +
            btn('board', '任务详情')
          : '<p>选择职业前往上岗点。到达光圈后停稳互动，完成两项工作后结算。</p><div class="workList">' +
            shifts
              .map((v, i) => btn('role' + i, v.role + '　·　' + v.pay + ' 元<small>' + v.detail + '</small>'))
              .join('') +
            '</div>'),
    )
  }
  function challenge(wrong = false) {
    const j = job.current()
    if (j?.shift == null || !p.active) return
    const task = shifts[j.shift].tasks[p.active.i]
    menu.content(
      task[0],
      '<p>' +
        shifts[j.shift].role +
        '　 /　 ' +
        (p.active.i + 1) +
        ' · 2</p><p>' +
        task[1] +
        '</p>' +
        (wrong ? '<p class="retry">请重新核对，尚未结算。</p>' : '') +
        '<div class="workList">' +
        task
          .slice(2)
          .map((t, i) => btn('answer' + i, t))
          .join('') +
        '</div>' +
        btn('continue', '暂时离开'),
    )
  }
  function show() {
    refreshOffers()
    const j = job.current()
    menu.content(
      '城市任务',
      '<p>余额　' +
        p.coins +
        ' 元　 ·　 完成 ' +
        p.wins +
        '　 ·　 连击 ×' +
        p.streak +
        (p.streak > 1 ? '（下一单 +' + comboBonus(p.streak + 1) + '）' : '') +
        '　 ·　 打卡 ' +
        p.stamps.length +
        '/6</p>' +
        (j
          ? '<p>' + j.name + '</p>' + btn('continue', '继续任务') + btn('cancel', '放弃任务')
          : btn('careers', '职业中心　·　选择上岗') +
            '<p>固定线路在黄兴中路起点接取；配送与接送可在任意位置停稳接单，按路程计酬。</p>' +
            list.map((a, i) => btn('start' + i, a.name + '　+' + a.reward + ' 元')).join('') +
            (offered.order
              ? '<p>街头订单　·　随时换一单</p>' +
                btn('order', offered.order.name + '　+' + offered.order.reward + ' 元') +
                btn('refreshOrder', '换一单')
              : '') +
            (offered.ride
              ? '<p>扬招乘客</p>' +
                btn('ride', offered.ride.name + '　+' + offered.ride.reward + ' 元') +
                btn('refreshRide', '换一位')
              : '') +
            '<p>停稳换车　 /　 当前 ' +
            cars[s.model].name +
            '　·　改装 ' +
            upgrade +
            '/3</p><div class="choices">' +
            cars.map((c, i) => btn('car' + i, c.name + (unlocked(c) ? '' : ' · 完成精准停车解锁'))).join('') +
            '</div>' +
            btn('repair', '维修车辆　·　' + Math.ceil(s.damage) + ' 元') +
            (upgrade < 3
              ? btn(
                  'upgrade',
                  '动力改装 ' + (upgrade + 1) + ' 阶　·　' + stageCost[upgrade] + ' 元　加速+9% 极速+5%',
                )
              : '<p>动力改装已满级</p>') +
            recordLine() +
            '<p>到达地标后互动打卡 +' +
            stampPay +
            ' 元，集齐 6 处再奖 150 元。连续完成任务有连击加成，超时、放弃或撞到行人会中断。步行靠近行人可问路。</p>' +
            p.stamps.join(' · ')),
    )
  }
  function saves() {
    menu.content(
      '本地存档',
      slots
        .map(
          (v, i) =>
            '<p>' +
            (i === 3 ? '快速' : i ? '手动 ' + i : '自动') +
            '　' +
            (v ? v.date + '　' + v.progress.coins + ' 元' : '空') +
            '</p><div class="choices">' +
            (v ? btn('load' + i, '读取') + btn('export' + i, '导出') : '') +
            (i ? btn('save' + i, '写入') : '') +
            '</div>',
        )
        .join(''),
    )
  }
  function begin(j: Job) {
    if (j.taxi) change(cars.findIndex((v) => v.taxi))
    life(p).messages.unshift('调度 · ' + j.name + '，首站 ' + j.steps[0][2])
    life(p).messages.splice(30)
    job.start(j)
    if (j.gateAxes && p.active) {
      p.active.staged = true
      p.active.last = position()
    }
    route()
  }
  menu.main.addEventListener('click', async (e) => {
    const k = (e.target as Element).closest('button')?.dataset.job
    if (!k) return
    const i = Number(k.at(-1)),
      id = k.replace(/\d+$/, '')
    if (id === 'unlock') {
      const scanButton = (e.target as Element).closest('button')!
      if (!nearBike() || scanButton.disabled) return
      scanButton.disabled = true
      const valid = await readTicket().catch(() => false)
      if (!scanButton.isConnected || menu.page !== 'custom' || !nearBike()) return
      if (!valid) {
        scanButton.disabled = false
        scanButton.textContent = '无法识别，请重试'
        return
      }
      rental(true)
      reset(scooterPark.at, scooterPark.yaw, false)
      confirmPulse()
      save()
      route()
      menu.resume()
      toast('已解锁 CS01　·　还车请先停稳')
      return
    }
    if (id === 'findBike') {
      findBike()
      return
    }
    if (s.bike && ['start', 'repair', 'upgrade', 'car', 'return', 'order', 'ride'].includes(id)) {
      menu.content('请先归还电动车', btn('continue', '返回骑行'))
      return
    }
    if (id === 'careers') {
      careers()
      return
    }
    if (id === 'role' && shifts[i] && !p.active) {
      if (s.bike) {
        menu.content('请先还车', '<p>停稳后还车，再选择班次。</p>')
        return
      }
      if (Math.abs(s.speed) > 0.8 && !s.walk) {
        menu.content('请先停稳', '<p>停稳车辆再上岗。</p>')
        return
      }
      const shift = shifts[i],
        drive = shift.travel === 'drive'
      parked()
      offered = {}
      if (drive) change(i === 2 ? 1 : 0)
      reset(shift.from, drive ? Math.PI + 0.024 : i === 0 ? Math.PI : 0, !drive)
      begin(shiftJob(i))
      menu.resume()
      toast(shift.tasks[0][0] + '　·　使用互动开始')
      return
    }
    if (id === 'answer') {
      const j = job.current()
      if (j?.shift == null || !p.active) return
      if (answers[j.shift][p.active.i] !== i) {
        challenge(true)
        return
      }
      menu.resume()
      tick(0, true, true)
      return
    }
    if (id === 'save') {
      save(i)
      saves()
      return
    }
    if (id === 'load') {
      restore(i)
      return
    }
    if (id === 'export') {
      platform.export('xiang-save.json', slots[i])
      return
    }
    if (id === 'board') {
      show()
      return
    }
    if (id === 'cancel') {
      job.cancel()
      route()
      save()
    }
    if (id === 'start') {
      const j = list[Number(k.slice(5))]
      if (!j) return
      if (
        s.bike ||
        s.walk ||
        fly() ||
        dist(position(), [-126, -129]) > 16 ||
        (j.seconds && j.parkingYaw == null && (groundSpeed() > 0.3 || dist(position(), [-125.9, -129]) > 2))
      ) {
        menu.content(
          '前往起点',
          '<p>计时赛请在黄兴中路起点两米内停稳。固定线路需驾驶汽车。</p>' +
            btn('return', '回到出发点') +
            btn('board', '看看街头订单'),
        )
        return
      }
      begin(j)
    }
    if (id === 'order' || id === 'ride') {
      if (s.bike || s.walk || fly() || Math.abs(s.speed) > 0.8) {
        menu.content('请先停稳', '<p>街头订单需要驾驶车辆停稳后接取。</p>' + btn('board', '返回任务'))
        return
      }
      accept(id)
      return
    }
    if (id === 'refreshOrder' || id === 'refreshRide') {
      if (id === 'refreshOrder') offered.order = endlessJob(position(), lines)
      else offered.ride = endlessJob(position(), lines, Math.random, true)
      show()
      return
    }
    if (id === 'return') {
      parked()
      reset([-125.9, -129], Math.PI + 0.024, false)
      show()
      return
    }
    if (id === 'car' || id === 'repair' || id === 'upgrade') {
      if (Math.abs(s.speed) > 0.8 || s.walk || fly()) {
        menu.content('请先停稳', '<p>请驾驶车辆停稳后再使用车库。</p>')
        return
      }
      if (id === 'car') {
        const index = Number(k.slice(3))
        if (!cars[index]) return
        if (!unlocked(cars[index])) {
          menu.content(
            '湘江旅行版',
            '<p>在黄兴中路完成精准停车，车头朝箭头，整车入框后停稳 1.2 秒。</p>' + btn('board', '返回任务'),
          )
          return
        }
        change(index)
        save()
      } else if (id === 'upgrade') {
        const cost = stageCost[upgrade]
        if (upgrade >= 3 || cost == null) return
        if (p.coins < cost) {
          menu.content(
            '余额不足',
            '<p>改装需要 ' + cost + ' 元，当前 ' + p.coins + '。</p>' + btn('board', '查看任务'),
          )
          return
        }
        account(p, '动力改装', -cost)
        upgrade++
        change(s.model)
        toast('动力改装 ' + upgrade + ' 阶完成')
      } else if (p.coins >= Math.ceil(s.damage)) {
        account(p, '车辆维修', -Math.ceil(s.damage))
        s.damage = 0
      } else {
        menu.content('余额不足', btn('board', '查看任务'))
        return
      }
      show()
      return
    }
    menu.resume()
  })
  function settle(o: Outcome) {
    const j = o.job!
    route()
    save()
    menu.audio?.click()
    if (o.result === '完成') {
      const best = j.seconds && p.best[j.id] != null ? '　·　最佳 ' + fmt(p.best[j.id]) : ''
      menu.content(
        '任务完成' + (o.medal ? ' · ' + o.medal + '牌' : ''),
        '<p>' +
          j.name +
          '</p><p>' +
          (j.seconds ? '用时 ' + fmt(o.time!) + best + (o.record ? '　新纪录！' : '') + '<br>' : '') +
          (o.splits ? '<br>过门累计　' + o.splits.map((t) => t.toFixed(3)).join(' · ') + ' s<br>' : '') +
          (j.parkingYaw != null ? '湘江旅行版已可在车库选用<br>' : '') +
          '本次 +' +
          o.reward +
          ' 元' +
          (o.combo ? '　连击 ×' + p.streak + ' 再 +' + o.combo + ' 元' : '') +
          '　 ·　 余额 ' +
          p.coins +
          ' 元</p>' +
          btn('continue', '继续探索') +
          btn('board', '再接一单'),
      )
    } else
      menu.content(
        o.result === '超时' ? '计时结束' : '已放弃任务',
        '<p>' +
          j.name +
          '</p><p>本次 +0 元　连击中断　 ·　 余额 ' +
          p.coins +
          ' 元</p>' +
          btn('continue', '继续探索') +
          btn('board', '任务列表'),
      )
  }
  function tick(dt: number, interact = false, confirmed = false) {
    if (dt) {
      playing = true
      clock += dt
      if (clock > 15) save()
    }
    if (s.pedHits > lastPeds) {
      const fine = pedFine * (s.pedHits - lastPeds)
      lastPeds = s.pedHits
      account(p, '碰撞罚金', -Math.min(p.coins, fine))
      p.streak = 0
      toast('碰撞行人　罚款 ' + fine + ' 元　连击中断')
    }
    const j = job.current()
    if (j?.gateAxes && p.active?.staged) {
      if (groundSpeed() < 0.3 && dist(position(), p.active.last ?? [-125.9, -129]) < 0.35) return
      delete p.active.staged
    }
    if (interact && !confirmed && offerBike()) {
      scan()
      return
    }
    if (
      interact &&
      j?.shift != null &&
      !confirmed &&
      !fly() &&
      s.y < 2 &&
      dist(position(), job.target()!) <= 3.5
    ) {
      if (!allows(j, !s.walk, s.bike)) {
        toast(j.travel === 'walk' ? '请步行到岗' : '请驾驶指定车辆')
        return
      }
      if (groundSpeed() > 0.8) {
        toast('请停稳后再互动')
        return
      }
      challenge()
      return
    }
    const o = job.update(
      dt,
      position(),
      s.speed,
      !s.walk && !fly(),
      interact,
      s.yaw,
      j?.parkingYaw != null ? groundSpeed() : undefined,
      s.bike,
      confirmed,
    )
    if (o && j) {
      if (interact) confirmPulse()
      if (o.result === '继续') {
        menu.audio?.click()
        toast(
          j.shift != null
            ? '已完成　·　下一站 ' + j.steps[1][2]
            : j.parkingYaw != null
              ? '整车入框 · 停稳 1.2 秒'
              : j.taxi
                ? '乘客已上车'
                : j.seconds
                  ? j.gateAxes
                    ? '过门　' + p.active!.i + ' / ' + j.steps.length + '　' + p.active!.time.toFixed(2) + ' s'
                    : '已通过检查点'
                  : j.id.startsWith('endless')
                    ? '取货成功'
                    : '取件成功',
        )
      } else settle(o)
      return
    }
    if (!interact) return
    if (j) {
      toast(
        j.shift != null
          ? '进入目标 3.5 米内停稳后互动'
          : j.parkingYaw != null
            ? label()
            : j.seconds
              ? '驾驶通过下一个检查点'
              : '在目标 7 米内停稳，再互动',
      )
      return
    }
    if (fly()) return
    const place = stops.find((a) => Math.min(dist(a.p, position()), dist(a.at, position())) < 26)
    if (place && job.stamp(place.name)) {
      if (p.stamps.length === stops.length) {
        account(p, '六处地标', 150)
        toast('六处地标全部打卡　通关奖励 +150 元')
      } else toast(place.name + '　打卡成功　+' + stampPay + ' 元　' + p.stamps.length + '/6')
      save()
      return
    }
    if (s.walk && npc()) {
      menu.content(
        '街坊 · 你好',
        '<p>去老街逛逛？向西可以到太平街。想跑一趟配送，停稳后在任务页接街头订单。</p>' +
          btn('taiping', '带我去太平街 · 导航') +
          btn('board', '看看附近的工作'),
      )
      return
    }
    toast(place ? '此处已打卡' : '靠近地标打卡，或步行靠近行人问路')
  }
  const canBoard = () => !!park && s.y <= 1.4 && dist(position(), park.at) <= 6
  function board() {
    if (!s.walk) {
      if (Math.abs(s.speed) > 1) {
        toast('请停车后再下车')
        return
      }
      const a = sim.exitPoint()
      if (!a) {
        toast('两侧空间不足')
        return
      }
      const at = position(),
        yaw = s.yaw
      if (s.bike) {
        scooterPark = { at, yaw }
        reset(a, yaw, true)
        rental(false)
        route()
        save()
        confirmPulse()
        toast('已还车　·　CS01 停在身旁，可再次扫码')
        return
      }
      reset(a, yaw, true)
      parked({ at, yaw })
    } else {
      if (s.y > 1.4) {
        toast('请先返回街面')
        return
      }
      if (!canBoard()) {
        toast(park ? '请走近车辆再上车' : promptFor('lights', '先呼叫车辆'))
        return
      }
      const a = park
      parked()
      reset(a?.at ?? position(), a?.yaw ?? s.yaw, false)
    }
  }
  function groundSpeed() {
    const v = sim.body.linvel()
    return Math.hypot(v.x, v.z)
  }
  function parking() {
    const j = job.current(),
      a = p.active
    if (j?.parkingYaw == null || !a || a.i !== j.steps.length - 1) return
    const to = job.target()!,
      yaw = j.parkingYaw
    return { to, yaw, m: alignment(position(), to, yaw, s.yaw, groundSpeed()), hold: a.hold ?? 0 }
  }
  function offerBike() {
    const j = job.current(),
      target = job.target()
    return nearBike() && (!j || ((p.active?.i ?? 0) > 0 && !!target && dist(position(), target) > 3.5))
  }
  function label() {
    const j = job.current(),
      a = p.active
    const spot = parking()
    if (spot && j && a)
      return (
        (s.walk ? '请上车' : parkingHint(spot.m, spot.hold)) + '　·　' + Math.ceil(j.seconds! - a.time) + ' s'
      )
    if (j?.gateAxes && a?.staged) return '起步即计时　·　' + promptFor('KeyW', '加速')
    if (offerBike()) return promptFor('Interact', '扫码骑行')
    if (s.bike && !j)
      return '共享电动车　·　' + Math.round(Math.abs(s.speed) * 3.6) + ' km/h　' + promptFor('F', '停稳还车')
    return j && a
      ? j.steps[a.i][2] +
          '　' +
          (a.i + 1) +
          ' / ' +
          j.steps.length +
          (j.seconds
            ? '　' + Math.ceil(j.seconds - a.time) + ' s'
            : '　' + promptFor('Interact', j.shift != null ? '到点互动' : '停车互动'))
      : s.walk && npc()
        ? promptFor('Interact', '与街坊交谈')
        : s.walk && park
          ? canBoard()
            ? promptFor('F', '上车')
            : '距车辆 ' + Math.round(dist(park.at, position())) + ' m'
          : s.damage > 1
            ? '损伤 ' + Math.ceil(s.damage) + '%　·　' + promptFor('missions', '维修')
            : ''
  }
  return {
    job,
    careers,
    scan,
    nearBike,
    findBike,
    offer,
    accept,
    show,
    saves,
    save,
    restore,
    cars,
    change,
    tick,
    label,
    parking,
    board,
    canBoard,
    nearNpc: () => s.walk && !!npc(),
    parked,
    get scooterPark() {
      return scooterPark
    },
    get park() {
      return park
    },
  }
}
