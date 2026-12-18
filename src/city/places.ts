import * as T from 'three/webgpu'
import { canvas, map } from '../render/atlas'
import { scene } from '../render/render'
import { Instances, Batch } from '../render/batch'
import { dist, center, type Segment, type City } from '../geo/geo'
import { nearest } from '../geo/navigation'
import type { Simulation } from '../physics/physics'
import { checkModel } from '../geo/contributions'
import { foliage, crown } from './trees'

export async function places(city: City, lines: Segment[], obs: Simulation['obstacle']) {
  const items = new Instances(),
    leaves = new Instances(),
    labels = new Batch(),
    rows = Math.max(
      1,
      Math.ceil(
        ((city.facilities || []).filter((f) => f.k === 'bus' || f.k === 'metro' || f.k === 'shop').length +
          city.buildings.filter((b) => b.shop).length +
          1) /
          8,
      ),
    ),
    tex = canvas(2048, rows * 64)
  let n = 0
  function sign(
    text: string,
    x: number,
    z: number,
    y: number,
    dx: number,
    dz: number,
    w: number,
    h: number,
    bg: string,
  ) {
    if (!text || n >= rows * 8) return
    const u = (n % 8) * 256,
      v = Math.floor(n / 8) * 64
    tex.fillStyle = bg
    tex.fillRect(u, v, 256, 64)
    tex.fillStyle = '#ffefcc'
    tex.font = 'bold 37px Microsoft YaHei, sans-serif'
    tex.textAlign = 'center'
    tex.fillText(text.trim(), u + 128, v + 46, 243)
    for (const i of [-1, 1]) {
      const a = (w * dx * i) / 2,
        b = (w * dz * i) / 2
      labels.quad(
        [x - a, y, z - b],
        [x + a, y, z + b],
        [x + a, y + h, z + b],
        [x - a, y + h, z - b],
        0xffffff,
        254 / 2048,
        62 / (rows * 64),
        (u + 1) / 2048,
        1 - (v + 63) / (rows * 64),
      )
    }
    n++
  }
  // Approximate traditional south portal along the surveyed Taiping axis.
  const gateX = -576.36,
    gateZ = 1.5
  sign('太 平 老 街', gateX, gateZ + 0.42, 4.25, 1, 0, 4.85, 1.13, '#41261a')
  for (const s of [-1, 1]) {
    const x = gateX + 3.07 * s
    items.add(x, 2.81, gateZ, 0.41, 5.63, 0.42, 0x712d22)
    items.add(x, 0.55, gateZ, 0.74, 1.1, 0.76, 0x989691)
    obs(x, gateZ, 0.74, 0.76, 0, 5.8)
    for (let j = 0; j < 4; j++)
      items.add(x, 4.4 + j * 0.26, gateZ, 0.48 + j * 0.26, 0.18, 0.53 + j * 0.27, 0x633523)
  }
  items.add(gateX, 4.88, gateZ, 6.41, 1.41, 0.64, 0x673624)
  for (let j = -20; j <= 20; j++) {
    const x = gateX + j * 0.199,
      y = 5.6 + 0.56 * (j / 20) ** 6
    for (const s of [-1, 1])
      for (let i = 0; i < 5; i++)
        items.add(x, y + i * 0.13, gateZ + s * (1 - i * 0.21), 0.212, 0.19, 0.3, 0x343536)
    items.add(x, y + 0.65, gateZ, 0.22, 0.19, 0.18, 0xd3cbbd)
  }
  const edges: Segment[] = []
  for (const b of city.buildings) {
    let largest: Segment | undefined
    for (let i = 0; i < b.p.length; i++) {
      const a = b.p[i],
        v = b.p[(i + 1) % b.p.length],
        l = dist(a, v)
      if (l < 4) continue
      const s = { a, b: v, l, dx: (v[0] - a[0]) / l, dz: (v[1] - a[1]) / l, r: city.roads[0] }
      edges.push(s)
      if (!largest || l > largest.l) largest = s
    }
    if (largest && b.shop) {
      const { a, b: v, dx, dz, l } = largest,
        [x, z] = center([a, v])
      sign(b.shop, x + dz * 0.85, z - dx * 0.85, 3.71, dx, dz, Math.min(l, 10), 1.6, '#24413d')
    }
    if (b.model) {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js')
      const manager = new T.LoadingManager()
      manager.setURLModifier((url) => {
        if (!/^(blob:|data:)/.test(url)) throw Error('仅允许内嵌资源')
        return url
      })
      const model = (await new GLTFLoader(manager).parseAsync(checkModel(b.model), '')).scene
      const bounds = new T.Box3().setFromObject(model),
        size = bounds.getSize(new T.Vector3()),
        pivot = bounds.getCenter(new T.Vector3())
      const span = (i: number) => Math.max(...b.p.map((q) => q[i])) - Math.min(...b.p.map((q) => q[i]))
      const [x, z] = center(b.p),
        group = new T.Group()
      model.position.set(-pivot.x, -bounds.min.y, -pivot.z)
      group.add(model)
      group.scale.set(
        span(0) / Math.max(0.01, size.x),
        b.h / Math.max(0.01, size.y),
        span(1) / Math.max(0.01, size.z),
      )
      group.rotation.y = ((b.modelYaw || 0) * Math.PI) / 180
      group.position.set(x, 0, z)
      group.name = 'model:' + b.id
      scene.add(group)
    }
  }
  const way = lines.filter((s) => !s.r.walk)
  for (const f of city.facilities || []) {
    if (f.id === 12985710259 && f.k === 'metro' && !f.modified) continue // covered by the dedicated metro canopy
    if (f.id === 12987075915 && city.buildings.some((b) => b.stationExit)) continue
    const p = f.p[0]
    if (f.k === 'shop') {
      // Indoor POIs have neither facade orientation nor floor information. Never project them onto the nearest street.
      if (!f.modified) continue
      const { s, d, point } = nearest(p, edges)
      if (!s || d > 28) continue
      const [x, z] = point
      if (
        !f.modified &&
        x < -74 &&
        x > -81 &&
        Math.abs(z + 44) < 13.5 &&
        city.buildings.some((b) => b.id === 527545435 && !b.modified)
      )
        continue
      sign(f.n, x + s.dz * 0.74, z - s.dx * 0.74, 3.76, s.dx, s.dz, Math.min(s.l, 6.3), 1.52, '#182431')
      continue
    }
    const { s, point, d } = nearest(p, way)
    let [x, z] = p
    if (!f.modified && s && d < s.r.w / 2 + 0.65) {
      const side = (x - point[0]) * s.dz - (z - point[1]) * s.dx >= 0 ? 1 : -1
      x = point[0] + s.dz * side * (s.r.w / 2 + 1.4)
      z = point[1] - s.dx * side * (s.r.w / 2 + 1.4)
    }
    const a = f.angle != null ? (f.angle * Math.PI) / 180 : -Math.atan2(s.dz, s.dx),
      dx = Math.cos(a),
      dz = -Math.sin(a)
    const add = (t: number, y: number, w: number, h: number, d: number, col: number) =>
      items.add(x + t * dx, y, z + t * dz, w, h, d, col, a)
    if (f.k === 'tree') {
      add(0, 2, 0.38, 4, 0.38, 0x43352b)
      obs(x, z, 0.42, 0.42)
      for (let i = 0; i < 9; i++)
        leaves.add(x + Math.sin(i), 5 + Math.sin(i * 3), z + Math.cos(i), 1.3, 1.36, 1, 0x799a4d, i)
    } else if (f.k === 'barrier') {
      add(0, 0.5, 3, 1, 0.21, 0x888e91)
      obs(x, z, 3, 0.21, a)
    } else if (f.k === 'signal') {
      add(0, 2, 0.2, 4, 0.2, 0x485158)
      obs(x, z, 0.23, 0.23)
      add(0, 4.2, 0.6, 1.6, 0.5, 0x242528)
    } else {
      const metro = f.k === 'metro',
        w = metro ? 4.6 : 3.7
      for (const j of [-1, 1]) {
        const t = j * (w / 2 - 0.24)
        add(t, 1.51, 0.15, 3, 0.2, 0x323941)
        obs(x + dx * t, z + dz * t, 0.22, 0.22, a)
      }
      add(0, 3.23, w, 0.17, metro ? 3.6 : 1.9, 0x525d64)
      add(0, 3.11, w, 0.05, 1.85, 0xe9dbbf)
      const entry =
        !f.modified && [12987075915, 12987075916].includes(f.id)
          ? '黄兴广场站　' + (f.id === 12987075915 ? 1 : 2) + '口'
          : (metro ? '地铁 · ' : '公交 · ') + f.n
      sign(entry, x, z, 2.45, dx, dz, w, 0.63, metro ? '#004988' : '#116451')
      if (!metro) {
        add(0, 0.46, 2.38, 0.18, 0.5, 0x845642)
        obs(x, z, 2.38, 0.5, a, 0.57)
      }
    }
  }
  if (items.a.length)
    scene.add(items.mesh(new T.MeshStandardMaterial({ roughness: 0.68 }), new T.BoxGeometry()))
  if (leaves.a.length) scene.add(leaves.mesh(foliage, crown, false))
  if (n) scene.add(labels.mesh(new T.MeshBasicMaterial({ map: map(tex) }), false, false))
}
