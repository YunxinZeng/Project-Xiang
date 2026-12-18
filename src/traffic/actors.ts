import { pc } from '../platform/runtime'
import { suspension } from '../physics/suspension'
import * as T from 'three/webgpu'
import { canvas, map } from '../render/atlas'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { H, interpolateAngle } from '../physics/step'
import type { Simulation } from '../physics/physics'
import { type Pt, type Segment, rng, dist } from '../geo/geo'
import { scene, opt, camera } from '../render/render'
import { crowd } from './people'
import { shadowMat, bodySurface, type sportsCar } from '../vehicles/car'

const flatStreet = () => 0
const rand = rng(23),
  obj = new T.Object3D(),
  color = new T.Color()
const colors = [0xf2f2ee, 0x313644, 0xb6c0c7, 0x942e27, 0x1f4b66, 0x287359, 0xe0bc82]
function carShape(estate = false) {
  const parts: T.BufferGeometry[] = []
  function part(geo: T.BufferGeometry, col: number, x: number, y: number, z: number) {
    const g = geo.index ? geo.toNonIndexed() : geo
    g.deleteAttribute('uv')
    g.translate(x, y, z)
    color.setHex(col)
    const c = new Float32Array(g.attributes.position.count * 3)
    for (let k = 0; k < c.length; k += 3) c.set([color.r, color.g, color.b], k)
    g.setAttribute('color', new T.BufferAttribute(c, 3))
    parts.push(g)
  }
  part(bodySurface(false, false), 0xffffff, 0, 0, 0)
  part(bodySurface(true, false, estate), 0x35465b, 0, 0, 0)
  for (const s of [-1, 1]) part(new T.BoxGeometry(1.71, 0.38, 0.11), 0xdbdadd, 0, 0.48, 2.18 * s)
  part(new T.BoxGeometry(1.64, 0.19, 0.08), 0x222126, 0, 0.41, -2.133)
  for (const s of [-1, 1]) {
    part(new T.BoxGeometry(0.22, 0.13, 0.16), 0xdedcdc, s * 0.938, 1.021, -0.82)
    for (const z of [-1.34, 1.38]) {
      part(new T.CylinderGeometry(0.34, 0.34, 0.21, 14).rotateZ(Math.PI / 2), 0x1c1c1c, s * 0.881, 0.36, z)
      part(new T.CylinderGeometry(0.21, 0.21, 0.223, 14).rotateZ(Math.PI / 2), 0xbac0c4, s * 0.881, 0.36, z)
    }
  }
  return mergeGeometries(parts)
}
const forward = (s: Segment, t: number, o: number): Pt => [
  s.a[0] + s.dx * t - s.dz * o,
  s.a[1] + s.dz * t + s.dx * o,
]
const angle = (s: Segment) => Math.atan2(s.dx, -s.dz)
function instance(geo: T.BufferGeometry, mat: T.Material, n: number, cast = true) {
  const m = new T.InstancedMesh(geo, mat, n)
  m.frustumCulled = false
  m.setColorAt(0, new T.Color(0xffffff))
  m.count = 0
  m.castShadow = cast
  m.receiveShadow = true
  scene.add(m)
  return m
}
function update(m: T.InstancedMesh, count: number) {
  m.visible = count > 0
  m.count = count
  if (!count) return
  m.instanceMatrix.needsUpdate = true
  if (m.instanceColor) m.instanceColor.needsUpdate = true
}
export function actors(lines: Segment[], sim: Simulation, prototype: ReturnType<typeof sportsCar>) {
  // Each side has identical front/rear wheel geometry. Batch the two transforms together.
  const layers = [prototype.body, prototype.wheels[0], prototype.wheels[2], ...prototype.roofs].flatMap(
    (part, k) =>
      part.children
        .filter((o) => o instanceof T.Mesh && o !== prototype.taxi && o.material !== prototype.registration)
        .map((o) => {
          const mesh = o as T.Mesh
          const painted = mesh.material === prototype.paint
          const brake = mesh.material === prototype.red,
            lamp = mesh.material === prototype.white
          const mat =
            brake || lamp
              ? new T.MeshBasicMaterial()
              : painted
                ? prototype.paint.clone()
                : (mesh.material as T.Material)
          if (mat instanceof T.MeshPhysicalMaterial && painted) mat.color.set(0xffffff)
          const wheel = k === 1 || k === 2
          return {
            roof: k - 3,
            k: wheel ? k : 0,
            painted,
            brake,
            lamp,
            m: instance(mesh.geometry, mat, wheel ? 96 : 48),
          }
        }),
  )
  // Front and rear plates share an atlas, keyed by the vehicle, independent of draw order.
  const atlas = canvas(2048, 1536)
  atlas.font = 'bold 92px sans-serif'
  atlas.textAlign = 'center'
  for (let i = 0; i < 48; i++) {
    const x = (i % 4) * 512,
      y = Math.floor(i / 4) * 128
    atlas.fillStyle = '#16489c'
    atlas.fillRect(x, y, 512, 128)
    atlas.strokeStyle = 'white'
    atlas.lineWidth = 4
    atlas.strokeRect(x + 8, y + 7, 496, 114)
    atlas.fillStyle = 'white'
    atlas.fillText('湘A·' + String.fromCharCode(66 + (i % 6)) + String(1027 + i * 151), x + 256, y + 97, 476)
  }
  const plateGeo = new T.BufferGeometry(),
    platePos = new T.BufferAttribute(new Float32Array(48 * 8 * 3), 3),
    plateUV = new T.BufferAttribute(new Float32Array(48 * 8 * 2), 2)
  plateGeo.setAttribute('position', platePos)
  plateGeo.setAttribute('uv', plateUV)
  plateGeo.setIndex(Array.from({ length: 96 }, (_, i) => [0, 1, 2, 0, 2, 3].map((j) => 4 * i + j)).flat())
  const plates = new T.Mesh(plateGeo, new T.MeshBasicMaterial({ map: map(atlas) }))
  plates.frustumCulled = false
  scene.add(plates)
  const taxiRoof = instance(prototype.taxi.geometry, prototype.taxi.material as T.Material, 8)
  const taxiLabel = prototype.taxi.children[0] as T.Mesh
  const taxiText = instance(taxiLabel.geometry, taxiLabel.material as T.Material, 8, false)
  const wheelPose = new T.Matrix4()
  const wheelTurn = new T.Matrix4(),
    sprung = new T.Matrix4(),
    bodyAngles = new T.Euler()
  const drivable = lines.filter((s) => !s.r.walk && s.r.w >= 5 && s.l > 1)
  const pool = drivable.filter((s) => s.l > 26)
  const paths = lines.filter((s) => s.l > 26 && (s.r.walk || s.r.w > 6))
  const bodies = instance(
    carShape(),
    new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.19 }),
    48,
  )
  const wagons = instance(carShape(true), bodies.material as T.Material, 48)
  const lights = instance(new T.BoxGeometry(), new T.MeshBasicMaterial(), 48 * 4, false)
  const shadows = instance(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadowMat, 176, false)
  const people = crowd(sim)
  const cars = Array.from({ length: 48 }, (_, i) => ({
    id: i,
    s: pool[i],
    p: [10000, 10000] as Pt,
    t: 0,
    v: 0,
    o: 0,
    yaw: 0,
    max: 6 + rand() * 6,
    unit: sim.npc(),
    prev: [0, 0] as Pt,
    prevYaw: 0,
    stop: false,
    blocked: 0,
    spin: 0,
    ride: suspension(),
    lastSpeed: 0,
    tint: i % 6 === 0 ? 0xe0bd3a : colors[i % 7],
    live: false,
  }))
  const walkers = Array.from({ length: 120 }, (_, i) => ({
    s: paths[i],
    unit: sim.npc(true),
    prev: [0, 0] as Pt,
    live: false,
    phase: 0,
    mode: 'walk',
    a: 0,
    stuck: 0,
    p: [10000, 10000] as Pt,
    t: 0,
    dir: rand() > 0.5 ? 1 : -1,
    v: 1.02 + rand() * 0.71,
    o: 0,
  }))
  const crossings: Segment[] = [41, -320].map((z) => ({
    a: [-136, z],
    b: [-104, z],
    dx: 1,
    dz: 0,
    l: 32,
    r: { ...paths[0].r, walk: true, k: 'crossing', w: 2 },
  }))
  paths.push(...crossings)
  const count = { detailedWalkers: 0, nearCars: 0, nearPeople: 0, people: 0, cars: 0, yielding: 0, stagger: 0 }
  let elapsed = 0
  const decel = (v: number, to: number) => v + Math.max(-11 * H, Math.min(3.5 * H, to - v))
  function step(focus: Pt, player: Pt, red: boolean, horn: boolean, seedOnly = false) {
    if (!seedOnly) elapsed += H
    for (const a of cars) if (a.live) a.spin += (a.v * H) / 0.365
    count.yielding = count.stagger = 0
    for (const [i, c] of cars.entries()) {
      const { unit } = c
      if (i >= opt.traffic) {
        if (c.live) unit.rigid.setEnabled(false)
        c.live = false
        continue
      }
      if (!c.live || dist(c.p, focus) > 295) {
        const local = pool.filter((s) => dist(s.a, focus) < 202)
        if (!local.length) continue
        const s = local[Math.floor(rand() * local.length)],
          t = rand() * s.l,
          o = s.r.one ? 0 : s.r.w * 0.23
        const p = forward(s, t, o)
        if (
          dist(p, player) < 28 ||
          cars.some((a) => a.live && dist(a.p, p) < 13) ||
          walkers.some((w) => w.live && dist(w.p, p) < 3)
        )
          continue
        Object.assign(c, { s, o, t, p, prev: p, v: 0, live: true, blocked: 0, yaw: angle(s) })
        c.ride.reset()
        c.lastSpeed = 0
        unit.spawn(p, c.yaw)
      }
      if (seedOnly) {
        c.prevYaw = c.yaw
        continue
      }
      const b = unit.rigid.translation(),
        q = unit.rigid.rotation(),
        vel = unit.rigid.linvel()
      c.p = [b.x, b.z]
      c.prev = c.p
      c.prevYaw = c.yaw = -2 * Math.atan2(q.y, q.w)
      let s = c.s
      c.t = (b.x - s.a[0]) * s.dx + (b.z - s.a[1]) * s.dz
      if (c.t > s.l - 1.1) {
        const next = drivable.filter((n) => dist(n.a, s.b) < 0.6 && n.dx * s.dx + n.dz * s.dz > -0.42)
        if (next.length) {
          s = c.s = next[Math.floor(rand() * next.length)]
          c.t = 0
          c.o = s.r.one ? 0 : s.r.w * 0.23
        } else if (dist(c.p, player) > 110) {
          unit.rigid.setEnabled(false)
          c.live = false
          continue
        }
      }
      const target = forward(s, Math.min(s.l, c.t + 5), c.o)
      const heading = Math.atan2(target[0] - b.x, b.z - target[1])
      const clearance = sim.ahead(unit.rigid, Math.sin(c.yaw), -Math.cos(c.yaw), 20)
      const signal =
        red &&
        s.dz > 0.85 &&
        ((b.x > -134 && b.x < -121 && b.z > 10 && b.z < 32) ||
          (b.x > -126 && b.x < -113 && b.z > -354 && b.z < -330))
      const speed = Math.hypot(vel.x, vel.z)
      const goal = Math.min(signal || c.t > s.l - 1.1 ? 0 : c.max, Math.sqrt(Math.max(0, clearance - 1.7) * 13))
      c.stop = goal < speed - 0.15 || goal < 0.5
      if (dist(c.p, focus) < opt.detail + 24) {
        const acceleration = Math.max(-12, Math.min(8, (speed - c.lastSpeed) / H))
        c.ride.step(acceleration, speed * unit.rigid.angvel().y, flatStreet)
      }
      c.lastSpeed = speed
      c.v = decel(speed, goal)
      unit.drive(c.v, heading)
      c.blocked = c.v < 0.3 && !signal ? c.blocked + H : 0
      if (c.blocked > 18 && dist(c.p, player) > 100) {
        unit.rigid.setEnabled(false)
        c.live = false
      }
    }
    for (const [i, w] of walkers.entries()) {
      const { unit } = w
      if (i >= opt.crowd) {
        if (w.live) unit.rigid.setEnabled(false)
        w.live = false
        continue
      }
      if (!w.live || dist(w.p, focus) > 190) {
        const local = paths.filter((s) => dist(s.a, focus) < 125)
        if (!local.length) continue
        const street =
          pc && i % 3 === 2 && Math.abs(focus[0] + 119) < 96
            ? local.find((a) => a.r.id === 15988592 && Math.abs(a.a[1] - focus[1]) < 65)
            : undefined
        const s =
          street ??
          (i < 2 && dist(crossings[0].a, focus) < 182 ? crossings[0] : local[Math.floor(rand() * local.length)])
        const t = s.r.k === 'crossing' ? (w.dir > 0 ? 0 : s.l) : rand() * s.l
        const o = s.r.walk
          ? (rand() - 0.5) * s.r.w * 0.63
          : (s.r.w / 2 + 2.85 + rand() * 1.85) * (s.r.one ? 1 : w.dir)
        const p = forward(s, t, o)
        if (
          dist(p, player) < 5 ||
          walkers.some((a) => a.live && dist(a.p, p) < 0.87) ||
          cars.some((a) => a.live && dist(a.p, p) < 3)
        )
          continue
        Object.assign(w, { p, prev: p, live: true, s, o, t, stuck: 0 })
        unit.spawn(p)
      }
      if (seedOnly) continue
      const b = unit.rigid.translation()
      w.prev = w.p = [b.x, b.z]
      const s = w.s
      w.t = (b.x - s.a[0]) * s.dx + (b.z - s.a[1]) * s.dz
      if (w.t < 0.2) w.dir = 1
      else if (w.t > s.l - 0.2) w.dir = -1
      const target = forward(s, w.t + w.dir * 1.9, w.o)
      const range = dist(player, w.p)
      let dx = target[0] - b.x,
        dz = target[1] - b.z,
        rate = w.v
      w.mode = 'walk'
      if (s.r.k === 'crossing' && !red && (w.t < 2 || w.t > s.l - 2)) {
        rate = 0
        w.mode = 'wait'
      }
      const near = cars.find((c) => c.live && c.v > 1 && dist(c.p, w.p) < 5)
      if (near || (!sim.state.walk && range < (horn ? 17 : 5.8))) {
        const p = near?.p ?? player
        dx = b.x - p[0]
        dz = b.z - p[1]
        rate = horn ? 3.8 : 2.65
        w.mode = horn ? 'horn' : 'avoid'
        count.yielding++
      }
      const n = Math.hypot(dx, dz) || 1
      if (unit.move((rate * dx) / n, (rate * dz) / n)) {
        w.mode = 'recover'
        count.stagger++
      }
      w.a = Math.atan2(dx, -dz)
      const vel = unit.rigid.linvel(),
        v = Math.hypot(vel.x, vel.z)
      w.phase += Math.min(3, v) * H * 5
      w.stuck = rate > 0 && v < 0.2 ? w.stuck + H : 0
      if (w.stuck > 1.4) {
        w.dir *= -1
        w.stuck = 0
      }
    }
  }
  function point(a: { prev: Pt; unit: ReturnType<Simulation['npc']> }, t: number): Pt {
    const b = a.unit.rigid.translation()
    return [a.prev[0] + (b.x - a.prev[0]) * t, a.prev[1] + (b.z - a.prev[1]) * t]
  }
  const duration = 1.23
  // A short visual transfer between the last verified exit point and the sill.
  // Occupancy and collision stay under the simulation's control.
  let transfer: { start: number; at: Pt; car: Pt; enter: boolean } | undefined
  function changeSeat(at: Pt, car: Pt, enter: boolean) {
    transfer = { start: elapsed, at, car, enter }
  }
  function draw(
    alpha: number,
    player: Pt,
    yaw: number,
    walk: boolean,
    driver = false,
    handset = false,
    selfie = false,
  ) {
    let sh = 0,
      cc = 0,
      lc = 0
    function shade(x: number, z: number, w: number, l: number, yaw: number) {
      obj.rotation.set(0, -yaw, 0)
      obj.position.set(x, 0.064, z)
      obj.scale.set(w, 1, l)
      obj.updateMatrix()
      shadows.setMatrixAt(sh++, obj.matrix)
    }
    let wagonCount = 0
    const roofCounts = [0, 0]
    let nearCount = 0,
      taxiCount = 0
    for (const car of cars) {
      if (!car.live) continue
      const q = car.unit.rigid.rotation()
      const a = interpolateAngle(car.prevYaw, -2 * Math.atan2(q.y, q.w), alpha)
      const [x, z] = point(car, alpha),
        s = Math.sin(a),
        c = Math.cos(a),
        stop = car.stop
      shade(x, z, 3.5, 6.67, a)
      obj.position.set(x, 0.03, z)
      obj.rotation.set(0, -a, 0)
      obj.scale.set(1, 1, 1)
      obj.updateMatrix()
      const roof = car.id % 3 === 0 ? 1 : 0
      if (car.id % 6 === 0) {
        taxiRoof.setMatrixAt(taxiCount, wheelPose.makeTranslation(0, 1.641, 0.12).premultiply(obj.matrix))
        taxiText.setMatrixAt(taxiCount++, wheelPose.makeTranslation(0, 1.641, 0.243).premultiply(obj.matrix))
      }
      if (Math.hypot(camera.position.x - x, camera.position.z - z) < opt.detail + 12) {
        const pose = car.ride.pose
        sprung
          .makeRotationFromEuler(bodyAngles.set(pose.pitch, 0, pose.roll))
          .setPosition(0, pose.heave, 0)
          .premultiply(obj.matrix)
        for (let k = 0; k < 8; k++) {
          const u = k % 4 === 1 || k % 4 === 2 ? 1 : 0,
            v = k % 4 >= 2 ? 1 : 0
          const i = nearCount * 8 + k,
            off = k < 4 ? 2.292 : -2.319,
            dx = (u - 0.5) * 0.486 * (k < 4 ? 1 : -1)
          platePos.setXYZ(
            i,
            x + c * dx - s * off,
            0.03 + (k < 4 ? 0.52 : 0.38) + (v - 0.5) * 0.143,
            z + s * dx + c * off,
          )
          plateUV.setXY(
            i,
            ((car.id % 4) + 0.006 + 0.988 * u) / 4,
            1 - (Math.floor(car.id / 4) + 0.982 - 0.964 * v) / 12,
          )
        }
        for (const l of layers) {
          if (l.k) {
            for (let j = 0; j < 2; j++) {
              const pos = prototype.wheels[2 * (l.k - 1) + j].position
              const steer = j === 0 ? Math.atan2(car.unit.rigid.angvel().y * 2.79, Math.max(1, car.v)) : 0
              wheelPose
                .makeRotationX(-car.spin)
                .premultiply(wheelTurn.makeRotationY(steer))
                .setPosition(pos.x, 0.395, pos.z)
                .premultiply(obj.matrix)
              l.m.setMatrixAt(nearCount * 2 + j, wheelPose)
            }
            continue
          }
          if (l.roof >= 0 && roof !== l.roof) continue
          const idx = l.roof >= 0 ? roofCounts[roof] : nearCount
          l.m.setMatrixAt(idx, sprung)
          if (l.brake) l.m.setColorAt(idx, color.setRGB(stop ? 7 : 1.45, 0.015, 0.009))
          if (l.lamp) l.m.setColorAt(idx, color.setRGB(3.2, 3.5, 4.1))
          if (l.painted) l.m.setColorAt(idx, color.setHex(car.tint))
        }
        roofCounts[roof]++
        nearCount++
        continue
      }
      const far = roof ? wagons : bodies,
        idx = roof ? wagonCount++ : cc++
      far.setMatrixAt(idx, obj.matrix)
      far.setColorAt(idx, color.setHex(car.tint))
      for (const side of [-1, 1])
        for (const end of [-1, 1]) {
          obj.position.set(x + c * 0.619 * side - s * end * 2.26, 0.721, z + s * 0.619 * side + c * end * 2.26)
          obj.scale.set(0.411, 0.096, 0.065)
          obj.updateMatrix()
          lights.setMatrixAt(lc, obj.matrix)
          lights.setColorAt(
            lc++,
            end === 1 ? color.setRGB(stop ? 7 : 2, 0.013, 0.012) : color.setRGB(3.2, 3.5, 4.1),
          )
        }
    }
    count.nearCars = nearCount
    count.cars = cars.filter((c) => c.live).length
    count.people = 0
    people.begin(handset, selfie, walkers)
    for (const [i, w] of walkers.entries()) {
      if (!w.live) continue
      const p = point(w, alpha)
      const v = w.unit.rigid.linvel()
      people.draw(
        i,
        p,
        w.a,
        w.phase,
        Math.hypot(v.x, v.z),
        0.96 + (i % 5) * 0.018,
        w.unit.rigid.translation().y - 0.805,
        w.mode === 'wait',
      )
      shade(...p, 1.1, 0.85, w.a)
      count.people++
    }
    if (
      transfer &&
      (elapsed - transfer.start >= duration || dist(player, transfer.at) > 3.6 || sim.state.airborne)
    )
      transfer = undefined
    if (sim.state.bike) {
      transfer = undefined
      people.draw(
        -1,
        [player[0] - 0.24 * Math.sin(yaw), player[1] + 0.24 * Math.cos(yaw)],
        yaw,
        elapsed,
        0,
        1,
        0,
      )
      shade(...player, 0.88, 1.92, yaw)
    } else if (transfer && (!sim.state.walk || walk)) {
      const f = T.MathUtils.smoothstep(elapsed - transfer.start, 0, duration),
        k = transfer.enter ? f : 1 - f
      const at = transfer.enter ? transfer.at : player
      const dx = transfer.car[0] - at[0],
        dz = transfer.car[1] - at[1]
      const blend = T.MathUtils.smoothstep(k, 0.29, 0.79)
      const settle = T.MathUtils.smoothstep(k, 0.21, 0.84)
      const clear = 0.55 * T.MathUtils.smoothstep(k, 0, 0.19) * (1 - T.MathUtils.smoothstep(k, 0.32, 0.61))
      const dxSeat = -0.34 * Math.cos(yaw) - 0.23 * Math.sin(yaw)
      const dzSeat = -0.34 * Math.sin(yaw) + 0.23 * Math.cos(yaw)
      const foot: Pt = [
        at[0] + (dx + dxSeat) * blend - clear * Math.sin(yaw),
        at[1] + (dz + dzSeat) * blend + clear * Math.cos(yaw),
      ]
      const towards = Math.atan2(dx, -dz)
      people.draw(
        -1,
        foot,
        interpolateAngle(yaw, towards, Math.sin(k * Math.PI) * 0.83),
        elapsed,
        1.2,
        1 - 0.06 * settle,
        0,
        false,
        settle,
      )
      shade(...foot, 1.1, 0.85, yaw)
    } else if (driver && !sim.state.walk) {
      const c = Math.cos(yaw),
        s = Math.sin(yaw)
      people.draw(
        -1,
        [player[0] - 0.34 * c - 0.23 * s, player[1] - 0.34 * s + 0.23 * c],
        yaw,
        elapsed,
        0,
        0.94,
        0,
        false,
        1,
      )
    } else if (walk) {
      people.draw(-1, player, yaw, elapsed, sim.state.speed, 1, sim.state.y - 0.805)
      shade(...player, 1.1, 0.85, yaw)
    }
    count.nearPeople = people.end()
    count.detailedWalkers = people.enhanced()
    update(shadows, sh)
    for (const l of layers) update(l.m, l.roof >= 0 ? roofCounts[l.roof] : nearCount * (l.k ? 2 : 1))
    plates.visible = nearCount > 0
    update(wagons, wagonCount)
    plateGeo.setDrawRange(0, nearCount * 12)
    platePos.needsUpdate = plateUV.needsUpdate = true
    update(taxiRoof, taxiCount)
    update(taxiText, taxiCount)
    update(bodies, cc)
    update(lights, lc)
  }
  function seatView() {
    if (!transfer) return
    const f = T.MathUtils.smoothstep(elapsed - transfer.start, 0, duration)
    return { from: transfer.at, to: transfer.car, k: transfer.enter ? f : 1 - f }
  }
  return {
    populate: (p: Pt) => step(p, p, false, false, true),
    step,
    draw,
    count,
    cars,
    walkers,
    changeSeat,
    seatView,
    interact: () => people.interact(elapsed),
  }
}
