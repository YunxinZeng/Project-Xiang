import * as T from 'three/webgpu'
import { canvas, map } from '../render/atlas'
import { scene } from '../render/render'
import { Instances } from '../render/batch'
import type { Simulation } from '../physics/physics'
import { dist, type Pt, type City } from '../geo/geo'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { arcade, mallCorner } from './district'
import { platform, pc } from '../platform/runtime'
export const entrance: Pt = [-84, -44],
  terrace: Pt = [-40, -44],
  overlook: Pt = [-72, -44],
  clockSite: Pt = [-144, -877]
export function lift(at: Pt, level: number) {
  return level > 50 ? dist(at, [-36, -44]) < 5.5 : dist(at, entrance) < 5.5
}
export async function coreSites(city: City, obstacle: Simulation['obstacle']) {
  let syncClock: ((hour: number) => void) | undefined
  const sites = await platform.content<{
    features: { id: string; art?: { file?: string; height: number; yaw: number } }[]
  }>('content/landmarks.json')
  const blocks = new Instances(),
    lights = new Instances(),
    plants = new Instances()
  const add = blocks.add.bind(blocks),
    lit = lights.add.bind(lights)
  function text(s: string) {
    const c = canvas(1024, 192)
    c.fillStyle = '#16252b'
    c.fillRect(0, 0, 1024, 192)
    c.fillStyle = '#f7d8a1'
    c.font = 'bold 106px sans-serif'
    c.textAlign = 'center'
    c.fillText(s, 512, 133, 942)
    return new T.MeshBasicMaterial({ map: map(c) })
  }
  function panel(mat: T.Material, x: number, y: number, z: number, w: number, h: number, yaw = 0) {
    const m = new T.Mesh(new T.PlaneGeometry(w, h), mat)
    m.position.set(x, y, z)
    m.rotation.y = yaw
    scene.add(m)
  }
  const stone = 0xcec2a7,
    ink = 0x223539,
    brass = 0xba9859
  if (city.buildings.some((b) => b.id === 640440238 && !b.modified)) {
    // South-facing projection in the captured ground plan.
    const x = -144.3,
      z = -915,
      a = -0.088
    const sy = 16 / 23.075
    const local = (u: number, y: number, v: number, w: number, h: number, d: number, c: number) =>
      add(
        x + u * Math.cos(a) + v * Math.sin(a),
        y * sy,
        z - u * Math.sin(a) + v * Math.cos(a),
        w,
        h * sy,
        d,
        c,
        a,
      )
    const masonry = 0xb5b5ae
    local(0.3, 4.6, -3.4, 21.6, 9.2, 8, masonry)
    local(0, 10.2, 1.55, 7.25, 20.4, 6.6, masonry)
    for (const s of [-1, 1]) {
      for (const u of [4, 5.99, 8.16, 10.18]) {
        local(s * u, 4.5, 0.76, 0.19, 8.86, 0.24, 0xcecfc9)
        local(s * u, 8.71, 0.84, 0.38, 0.34, 0.34, 0xdedfdc)
      }
      local(s * 3.19, 19.85, 5, 0.81, 0.55, 0.66, 0xe2dfd4)
      local(s * 3.19, 1.1, 5, 0.94, 2.2, 0.67, 0x84837a)
    }
    for (let i = 0; i < 3; i++) {
      local(0, 20.31 + 0.23 * i, 1.55, 7.58 + 0.28 * i, 0.19, 7.03 + 0.28 * i, 0xd6d4cd)
      local(0, 0.16 + 0.31 * i, 5.87 - 0.33 * i, 5.48 - 0.32 * i, 0.34, 1.93 - 0.5 * i, 0x7d7f7e)
    }
    local(0, 2.79, 5.15, 2.31, 4.03, 0.21, 0x40342a)
    for (const s of [-1, 1]) {
      local(s * 0.528, 3, 5.28, 0.85, 2.72, 0.08, 0x203239)
      local(s * 0.099, 2.32, 5.346, 0.052, 0.79, 0.049, brass)
    }
    for (const y of [1, 4.6, 9.25, 13.45, 15.1, 20.4, 21]) {
      local(0, y, 1.55, 7.87, 0.32, 7.1, 0x918269)
      if (y < 10) local(0, y, -3.4, 22.2, 0.3, 8.55, 0x8e7860)
    }
    for (const s of [-1, 1]) {
      local(s * 3.18, 10.4, 4.97, 0.56, 20.8, 0.52, 0xebe1c5)
      for (const y of [2.6, 6.9])
        for (let i = 0; i < 3; i++) {
          const u = s * (4.9 + i * 2.18)
          local(u, y, 0.67, 1.3, 2.6, 0.19, ink)
          for (const d of [-0.72, 0, 0.72]) local(u + d, y, 0.79, 0.11, 2.85, 0.14, 0xf2d9ac)
          local(u, y, 0.79, 1.6, 0.15, 0.14, stone)
        }
    }
    for (const y of [2.2, 6.75, 11.3])
      for (const d of [-1, 0, 1]) {
        local(d * 1.51, y, 4.93, 1.11, 3.14, 0.14, ink)
        local(d * 1.51, y, 5.04, 0.09, 3.16, 0.08, brass)
      }
    const clock = canvas(512, 512)
    clock.fillStyle = '#302a25'
    clock.beginPath()
    clock.arc(256, 256, 254, 0, Math.PI * 2)
    clock.fill()
    clock.fillStyle = '#95825e'
    clock.beginPath()
    clock.arc(256, 256, 248, 0, Math.PI * 2)
    clock.fill()
    clock.fillStyle = '#f7edd1'
    clock.beginPath()
    clock.arc(256, 256, 238, 0, Math.PI * 2)
    clock.fill()
    clock.translate(256, 256)
    clock.fillStyle = '#191e22'
    for (let j = 0; j < 60; j++) {
      clock.fillRect(-3, 200, 6, j % 5 ? 12 : 29)
      clock.rotate(Math.PI / 30)
    }
    clock.textAlign = 'center'
    clock.textBaseline = 'middle'
    clock.font = 'bold 42px Georgia, serif'
    for (let i = 1; i <= 12; i++) {
      const a = (i * Math.PI) / 6
      clock.fillText(String(i), 165 * Math.sin(a), -165 * Math.cos(a))
    }
    const hands = canvas(512, 512)
    const face = new T.MeshBasicMaterial({ map: map(hands), transparent: true })
    let last = -1
    syncClock = (hour) => {
      const minutes = Math.floor(hour * 60) % 720
      if (minutes === last) return
      last = minutes
      hands.clearRect(0, 0, 512, 512)
      hands.drawImage(clock.canvas, 0, 0)
      hands.save()
      hands.translate(256, 256)
      hands.fillStyle = '#191e22'
      for (const [period, width, len] of [
        [60, 6, 188],
        [720, 10, 129],
      ]) {
        hands.save()
        hands.rotate((2 * Math.PI * minutes) / period)
        hands.fillRect(-width, -len, 2 * width, len + 20)
        hands.restore()
      }
      hands.fillStyle = '#93552c'
      hands.beginPath()
      hands.arc(0, 0, 14, 0, Math.PI * 2)
      hands.fill()
      hands.restore()
      face.map!.needsUpdate = true
    }
    for (let i = 0; i < 4; i++) {
      const r = a + (i * Math.PI) / 2
      panel(
        face,
        x - 0.13 + Math.sin(r) * (i % 2 ? 3.67 : 3.36),
        17.75 * sy,
        z + 1.55 + Math.cos(r) * (i % 2 ? 3.67 : 3.36),
        4.18 * sy,
        4.18 * sy,
        r,
      )
    }
    local(0, 21.8, 1.55, 5.7, 1.5, 5.7, stone)
    local(0, 22.8, 1.55, 4.9, 0.55, 4.9, ink)
    panel(text('中 山 亭'), x - 0.5, 14.27 * sy, z + 5.16, 5.1, sy, a)
    for (let i = 0; i < 66; i++) {
      const t = (i * Math.PI) / 33,
        px = -145 + Math.sin(t) * 16,
        pz = -921 + Math.cos(t) * 16
      if (pz > -912 && Math.abs(px + 144) < 4) continue
      plants.add(px, 0.5, pz, 1.46, 0.68, 1.15, 0x58763c, t)
      obstacle(px, pz, 1.6, 1.6, 0, 0.85)
    }
  }
  if (city.buildings.some((b) => b.id === 527545435 && !b.modified)) {
    if (pc) mallCorner(blocks, lights, obstacle)
    // Local artwork for the west screens. No real tenant advertisements are bundled.
    const display = canvas(512, 896)
    const sky = display.createLinearGradient(0, 0, 0, 896)
    sky.addColorStop(0, '#142238')
    sky.addColorStop(0.52, '#9f5863')
    sky.addColorStop(0.69, '#f1a675')
    sky.addColorStop(1, '#134259')
    display.fillStyle = sky
    display.fillRect(0, 0, 512, 896)
    display.fillStyle = '#ffda9f'
    display.beginPath()
    display.arc(259, 539, 108, 0, Math.PI * 2)
    display.fill()
    for (let i = 0; i < 18; i++) {
      display.beginPath()
      display.moveTo(0, 454 + i * 16)
      display.bezierCurveTo(170, 680 - i * 3, 295, 341 + i * 24, 512, 571 + i * 8)
      display.lineTo(512, 896)
      display.lineTo(0, 896)
      display.fillStyle = i % 3 === 0 ? '#36546a' : i % 3 === 1 ? '#1e3e54' : '#28485e'
      display.fill()
      display.strokeStyle = '#e6bd82'
      display.lineWidth = 2
      display.stroke()
    }
    display.textAlign = 'center'
    display.fillStyle = '#ffedc9'
    display.font = 'bold 78px serif'
    display.fillText('湘 江 暮 色', 256, 204)
    display.font = '24px sans-serif'
    display.fillText('X I A N G    /    C H A N G S H A', 256, 263)
    display.font = 'bold 34px serif'
    display.fillText('L7    ·    城 市 取 景', 256, 803)
    const art = new T.MeshBasicMaterial({ map: map(display) })
    for (const side of [-1, 1]) {
      const z = -44 + side * 17
      add(-80.34, 17.53, z, 0.65, 20.06, 11.62, 0x1c242f)
      panel(art, -80.68, 17.53, z, 11.14, 19.49, -Math.PI / 2)
      for (const t of [-1, 1]) lit(-80.7, 17.53, z + t * 5.72, 0.08, 19.94, 0.066, 0xffe2b4)
      for (let j = 0; j < 12; j++) {
        const off = -44 + side * (0.46 + j * 0.9)
        add(-80.12, 5.34, off, 4.06, 0.1, 0.072, 0x9d8a68)
        add(-79.39, 16.73, off, 0.62, 19.7, 0.124, 0x9e9585)
        if (j % 2 === 0) lit(-79.719, 16.7, off, 0.037, 19.48, 0.043, 0xffe2b4)
      }
    }
    // West lift lobby. Set back panels leave the usable entrance and kerb clear.
    for (const side of [-1, 1]) {
      const z = -44 + side * 6.6
      add(-79.2, 2.95, z, 0.42, 5.9, 7.1, 0x284451)
      obstacle(-79.2, z, 0.42, 7.1, 0, 5.9)
      for (let i = -2; i <= 2; i++) add(-79.46, 2.92, z + i * 1.44, 0.09, 5.84, 0.07, brass)
      // Keep the two glazed bays and navigable lift opening at their existing positions.
      // Detail within their existing collision envelope only.
      for (const y of [0.16, 3.48, 5.12]) add(-79.47, y, z, 0.075, 0.065, 7.09, brass)
      for (const sign of [-1, 1]) {
        const pull = z + sign * 0.115
        add(-79.56, 1.36, pull, 0.05, 1.19, 0.041, brass)
        for (const y of [0.86, 1.86]) add(-79.5, y, pull, 0.16, 0.04, 0.041, brass)
        add(-79.46, 2.95, z + sign * 3.495, 0.07, 5.82, 0.1, ink)
      }
      lit(-79.5, 4.72, z, 0.05, 0.07, 7.12, 0xfad696)
      add(-79.5, 3, z + side * 3.63, 1.6, 6, 0.45, stone)
      obstacle(-79.5, z + side * 3.63, 1.6, 0.45, 0, 6)
    }
    add(-79.8, 5.6, -44, 4.6, 0.43, 21.4, ink)
    lit(-82.13, 5.53, -44, 0.08, 0.06, 21.4, 0xffecba)
    panel(text('长 沙   I F S'), -82.14, 6.45, -44, 7.5, 1.4, -Math.PI / 2)
    const glass = new Instances()
    add(-52, 60.13, -44, 42, 0.24, 46, 0xb4a99b)
    obstacle(-52, -44, 42, 46, 0, 0.29, 59.96)
    for (let i = 0; i < 22; i++) add(-73 + i * 2, 60.26, -44, 0.046, 0.02, 46, 0x826858)
    for (const [x, z, w, d] of [
      [-73, -44, 0.22, 46],
      [-31, -44, 0.22, 46],
      [-52, -67, 42, 0.22],
      [-52, -21, 42, 0.22],
    ]) {
      obstacle(x, z, w, d, 0, 1.65, 60.2)
      glass.add(x, 60.99, z, w, 1.21, d, 0xc0e9ed)
      add(x, 61.65, z, w, 0.12, d, ink)
      lit(x, 60.54, z, w, 0.06, d, 0xffce87)
      for (let i = 0; i < 22; i++)
        add(x + (w > 1 ? i * 2 - 21 : 0), 60.96, z + (d > 1 ? i * 2 - 21 : 0), 0.085, 1.45, 0.085, ink)
    }
    for (const s of [-1, 1])
      for (let j = 0; j < 4; j++) {
        const x = -66 + j * 9,
          z = -44 + s * 16
        add(x, 60.66, z, 7.4, 0.82, 2.2, stone)
        obstacle(x, z, 7.4, 2.2, 0, 1.1, 60.2)
        for (let i = 0; i < 9; i++)
          plants.add(x + i * 0.8 - 3.2, 61.27, z, 1.12, 0.72 + 0.34 * Math.cos(i), 1.2, 0x638348)
        add(x, 60.52, z - s * 1.56, 5, 0.51, 0.76, 0x8d5934)
        obstacle(x, z - s * 1.56, 5, 0.76, 0, 0.6, 60.2)
      }
    for (const [x, y] of [
      [-80, 0],
      [-31.6, 60.24],
    ]) {
      add(x, y + 2.3, -44, 1.2, 4.6, 6, ink)
      obstacle(x, -44, 1.2, 6, 0, 4.6, y)
      for (const s of [-1, 1]) add(x - 0.64, y + 1.55, -44 + s * 0.81, 0.15, 3.1, 1.54, 0x877864)
      lit(x - 0.8, y + 3.25, -44, 0.1, 0.09, 4.7, 0xffdfae)
      for (const side of [-1, 1]) {
        add(x - 0.736, y + 1.62, -44 + side * 1.72, 0.24, 3.24, 0.195, brass)
        add(x - 0.748, y + 1.4, -44 + side * 2.11, 0.16, 0.48, 0.22, 0x1d262a)
        lit(x - 0.84, y + 1.435, -44 + side * 2.11, 0.022, 0.077, 0.075, 0xffd995)
        add(x - 0.702, y + 1.76, -44 + side * 0.815, 0.033, 2.05, 0.93, 0x403d39)
        add(x - 0.728, y + 1.76, -44 + side * 0.815, 0.024, 1.98, 0.881, 0x978878)
      }
      add(x - 0.704, y + 0.034, -44, 0.22, 0.062, 3.61, 0xd8c6b3)
      panel(text(y ? '1F   街面   ↓' : 'L7   雕塑花园   ↑'), x - 0.74, y + 3.9, -44, 4.9, 0.92, -Math.PI / 2)
    }
    scene.add(
      glass.mesh(
        new T.MeshStandardMaterial({
          transparent: true,
          opacity: 0.23,
          depthWrite: false,
          roughness: 0.15,
          metalness: 0.28,
        }),
        new T.BoxGeometry(),
      ),
    )
    for (let j = -10; j <= 10; j++) add(-52, 60.26, -44 + j * 2, 42, 0.021, 0.032, 0x958270)
    for (const side of [-1, 1]) {
      const z = -44 + side * 8.9
      add(-68, 60.48, z, 1.9, 0.48, 4.6, stone)
      obstacle(-68, z, 1.9, 4.6, 0, 0.51, 60.25)
      for (let i = 0; i < 12; i++) add(-68.83 + i * 0.15, 60.78, z, 0.12, 0.09, 4.62, 0x986644)
      for (let i = 0; i < 3; i++) lit(-70 + i * 9, 60.28, z, 0.17, 0.035, 0.17, 0xffdb9e)
    }
    // Only admitted, self-contained GLBs are present in this build. No phantom collider.
    const variant = sites.features.find((a) => a.id === 'ifs.garden')?.art
    if (variant?.file && /^art\/[a-z0-9.-]+\.glb$/.test(variant.file)) {
      const model = (await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + variant.file)).scene
      model.rotation.y = variant.yaw
      const bounds = () => new T.Box3().setFromObject(model)
      const size = () => bounds().getSize(new T.Vector3())
      model.scale.multiplyScalar(variant.height / size().y)
      const box = bounds(),
        c = box.getCenter(new T.Vector3()),
        d = size()
      model.position.add(new T.Vector3(-65 - c.x, 60.25 - box.min.y, -44 - c.z))
      model.traverse((o) => {
        o.castShadow = true
        o.receiveShadow = true
      })
      scene.add(model)
      obstacle(-65, -44, d.x, d.z, 0, d.y, 60.25)
    }
  }
  if (
    pc &&
    city.roads.some((r) => r.id === 15988592 && !r.modified) &&
    !city.buildings.some((b) => b.modified && [1527815411, 1527815412, 1548202891].includes(b.id))
  )
    arcade(blocks, lights, obstacle)
  // Street-level enclosure only. The body keeps its surveyed solid footprint in Rapier.
  if (city.buildings.some((b) => b.stationExit)) {
    const yaw = -0.039,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const local = (u: number, v: number): Pt => [-112.67 + u * c + v * s, 237.31 - u * s + v * c]
    const piece = (
      u: number,
      v: number,
      y: number,
      w: number,
      d: number,
      h: number,
      color: number,
      glow = false,
    ) => {
      const [x, z] = local(u, v)
      ;(glow ? lit : add)(x, y, z, w, h, d, color, yaw)
    }
    piece(0, 0, 1.92, 7.14, 15.55, 3.84, 0x183039)
    piece(0, 0, 3.96, 7.65, 15.98, 0.46, 0x34464e)
    piece(0, 0, 3.7, 7.6, 16, 0.074, 0xffe7ae, true)
    piece(0, 0, 0.46, 7.19, 15.6, 0.92, 0x9a968b)
    for (const side of [-1, 1]) {
      for (let k = -5; k <= 5; k++) {
        piece(side * 3.59, k * 1.53, 2.22, 0.093, 0.087, 3.08, 0xacbfc5)
        if (k < 5) piece(side * 3.59, k * 1.53 + 0.765, 2.98, 0.064, 1.19, 0.077, 0xe6d9c2, true)
      }
      for (let k = -2; k <= 2; k++) piece(k * 1.7, side * 7.82, 1.45, 0.15, 0.16, 2.91, 0xb8b3aa)
      const [x, z] = local(0, side * 7.97)
      panel(text('地铁   黄兴广场站   ①'), x, 3.06, z, 7.07, 1.16, yaw + (side < 0 ? Math.PI : 0))
      const [u, v] = local(side * 3.7, 0)
      panel(text('黄兴广场站    ①    HUANGXING SQUARE'), u, 2.12, v, 11.46, 1.29, yaw + (side * Math.PI) / 2)
    }
  }
  const mat = new T.MeshStandardMaterial({ roughness: 0.58 })
  scene.add(
    blocks.mesh(mat, new T.BoxGeometry()),
    lights.mesh(new T.MeshBasicMaterial(), new T.BoxGeometry()),
    plants.mesh(mat, new T.IcosahedronGeometry(1, 1)),
  )
  return syncClock
}
