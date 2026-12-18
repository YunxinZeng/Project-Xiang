import * as T from 'three/webgpu'
import { canvas, map } from '../render/atlas'
import { scene } from '../render/render'
import { Batch, type Instances, type V } from '../render/batch'
import type { Simulation } from '../physics/physics'

// Street-level design studies. Keep the surveyed podium, towers and west lift intact.
export function mallCorner(blocks: Instances, lights: Instances, obstacle: Simulation['obstacle']) {
  const lettering = canvas(768, 640)
  lettering.textAlign = 'center'
  lettering.fillStyle = '#fff'
  lettering.font = 'bold 362px Arial'
  lettering.fillText('IFS', 384, 352, 694)
  lettering.font = 'bold 132px sans-serif'
  lettering.fillText('国 金 中 心', 384, 530, 675)
  const letters = new T.MeshBasicMaterial({ map: map(lettering), alphaTest: 0.46 })
  const bill = canvas(2048, 512)
  const sky = bill.createLinearGradient(0, 0, 200, 512)
  ;['#331f60', '#e64569', '#ffbb59', '#ca3747'].forEach((v, i) => sky.addColorStop(i / 3, v))
  bill.fillStyle = sky
  bill.fillRect(0, 0, 2048, 512)
  bill.fillStyle = '#fff3b8'
  bill.beginPath()
  bill.arc(1050, 284, 184, 0, 7)
  bill.fill()
  for (let i = 0; i < 10; i++) {
    bill.fillStyle = ['#ffac57', '#cc3848', '#ff5655', '#652453', '#361f53'][i % 5]
    bill.beginPath()
    bill.moveTo(0, 310 + i * 24)
    bill.bezierCurveTo(660, 86 + i * 37, 927, 642 - i * 15, 1600, 176 + i * 20)
    bill.lineTo(2048, 220 + i * 22)
    bill.lineTo(2048, 512)
    bill.lineTo(0, 512)
    bill.fill()
    bill.strokeStyle = '#ffcf99'
    bill.lineWidth = 2
    bill.stroke()
  }
  bill.fillStyle = '#fff7d5'
  bill.font = 'bold 122px serif'
  bill.fillText('湘 江 落 日', 128, 236)
  bill.fillText('星 城 之 夜', 1350, 202)
  bill.font = '34px Arial'
  bill.fillText('C H A N G S H A      /      2 8 ° N', 154, 313)
  bill.fillText('X I A N G     R I V E R', 1380, 276)
  for (let i = 0; i < 512; i += 5) {
    bill.fillStyle = '#361e451a'
    bill.fillRect(0, i, 2048, 1)
  }
  const film = new Batch()
  for (const west of [true, false]) {
    const yaw = west ? -Math.PI / 2 : 0
    const at = (u: number, y: number, out: number): V =>
      west ? [-77.7 - out, y, 26 - u] : [-77.7 + u, y, 26 + out]
    function bar(
      u: number,
      y: number,
      out: number,
      w: number,
      h: number,
      d: number,
      tint: number,
      lit = false,
    ) {
      ;(lit ? lights : blocks).add(...at(u, y, out), w, h, d, tint, yaw)
    }
    // Deep graphite cantilever, limestone wing and a recessed band of transoms.
    bar(23, 32, -2.1, 46, 56, 3.75, 0x25262c)
    for (let i = 0; i < 16; i++) {
      const stone = i >= 10,
        u = 1.45 + 2.9 * i
      bar(u, 33.4, 0.01, 2.865, 26.64, 0.52, stone ? 0xebe8df : [0x39383e, 0x3e3d41, 0x38373b][i % 3])
      bar(u, 53.38, -0.08, 2.87, 13.21, 0.36, 0xe7e6df)
      if (i % 3 !== 1) bar(u, 49.4 + (i % 4) * 2, 0.12, 2.69, 0.48, 0.09, 0x6f818c)
      bar(u, 60.6, 0, 0.08, 1.3, 0.08, 0xa1adb1)
      if (i >= 7) {
        bar(u, 14, 0.04, 2.83, 11.7, 0.48, stone ? 0xdad4c8 : 0x35505c)
        for (let j = 0; j < 8; j++) bar(u, 9 + j * 1.4, 0.29, 2.9, 0.043, 0.05, 0x716a6b)
      }
      // Lit ceiling, deep reveals and window display plinths at eye level.
      bar(u, 7.65, -0.68, 2.89, 0.26, 1.9, 0x111722)
      for (const height of [1.1, 4.2]) {
        bar(u, height, -1, 2.38, 0.076, 0.04, 0x68747d)
        for (const sign of [-1, 1]) {
          bar(u + 0.67 * sign, height + 0.65, -1, 0.035, 1.36, 0.05, 0x536673)
          bar(u + 0.67 * sign, height + 1.29, -0.98, 0.71, 0.065, 0.05, i % 3 ? 0xffdc96 : 0x91bfdf, true)
        }
      }
      bar(u, 4, -1.17, 2.88, 8, 0.15, i % 3 ? 0x192933 : 0x293840)
      for (const y of [2.9, 5.9]) bar(u, y, -1.04, 2.9, 0.09, 0.15, 0x918678)
      bar(u, 4, -1.03, 0.1, 8, 0.21, 0x9b958d)
      if (i % 2 === 0) {
        bar(u, 4, -0.48, 0.68, 8, 0.66, 0xafaaa3)
        const [x, , z] = at(u, 0, -0.48)
        obstacle(x, z, 0.68, 0.68, 0, 8)
      }
    }
    for (const y of [8, 20, 46.7, 60, 61.3]) bar(23, y, 0.04, 46, 0.21, 0.78, 0x21222a)
    for (const y of [7.8, 20.22, 46.9]) bar(23, y, 0.39, 46, 0.066, 0.08, 0xffdfa7, true)
    bar(10.2, 14, 0.32, 20.5, 11.86, 0.72, 0x181921)
    const a = west ? 20.15 : 0,
      b = west ? 0 : 20.15
    film.quad(
      at(a, 8.36, 0.71),
      at(b, 8.36, 0.71),
      at(b, 19.64, 0.71),
      at(a, 19.64, 0.71),
      0xffffff,
      0.5,
      1,
      west ? 0 : 0.5,
    )
    if (west) {
      for (let k = 0; k < 7; k++) bar(37.4, 22.1 + k * 3.57, 0.28, 17, 0.042, 0.05, 0xabaaa0)
      for (let k = 0; k < 10; k++) bar(1.45 + k * 2.9, 33.4, 0.29, 0.041, 26.5, 0.05, 0x1e2028)
    }
    const shadow = new T.Mesh(new T.PlaneGeometry(13, 11), letters.clone())
    shadow.material.color.setHex(0x16161e)
    shadow.position.set(...at(12.3, 33.3, 0.3))
    shadow.rotation.y = yaw
    const logo = new T.Mesh(shadow.geometry, letters)
    logo.rotation.y = yaw
    logo.position.set(...at(12, 33.8, 0.78))
    scene.add(shadow, logo)
    if (west) {
      logo.material = letters.clone()
      logo.material.color.setHex(0x1f2130)
      logo.position.set(...at(37.8, 36, 0.72))
      shadow.position.set(...at(38.05, 35.6, 0.41))
      shadow.material.color.setHex(0x878287)
    }
  }
  scene.add(film.mesh(new T.MeshBasicMaterial({ map: map(bill) }), false))
}

export function arcade(blocks: Instances, lights: Instances, obstacle: Simulation['obstacle']) {
  const roof = new Batch(),
    glass = new Batch(),
    signs = new Batch(),
    atlas = canvas(2048, 1024)
  function beam(a: V, b: V, size: number, c: number, light = false) {
    const d = b.map((v, i) => v - a[i])
    ;(light ? lights : blocks).add(
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
      Math.hypot(...d) + 0.025,
      size,
      size,
      c,
      -Math.atan2(d[2], d[0]),
      Math.atan2(d[1], Math.hypot(d[0], d[2])),
    )
  }
  // The canopy follows the bend in the pedestrian axis. Posts alone touch the ground.
  const arch = (i: number, j: number): V => [
    -111.4 + i * 1.26 - j * 0.27,
    4.4 + 2.55 * Math.cos((i * Math.PI) / 8),
    88.5 + j * 1.45 + i * 0.24,
  ]
  for (let j = 0; j < 10; j++) {
    for (let i = -4; i < 4; i++) {
      const a = arch(i, j),
        b = arch(i + 1, j),
        c = arch(i + 1, j + 1),
        d = arch(i, j + 1)
      glass.quad(a, b, c, d, (i + j) % 3 ? 0x94b9c1 : 0xf6dfb6)
      if ((i + j) % 2) beam(b, d, 0.156, 0xb2bac9, true)
      else beam(a, c, 0.156, 0xe3c68e, true)
      if (j === 0 || j === 9) beam(j === 0 ? a : d, j === 0 ? b : c, 0.145, 0xffe4ac, true)
    }
    for (const i of [-4, 4]) beam(arch(i, j), arch(i, j + 1), 0.19, 0xffcc8d, true)
  }
  for (const j of [0, 5, 10])
    for (const i of [-4, 4]) {
      const a = arch(i, j),
        [x, , z] = a
      beam([x, 0, z], a, 0.26, 0xbab6ac)
      obstacle(x, z, 0.26, 0.26, 0, 4.4)
    }
  // Eaves on the west corner, with a curved profile and an eight-sided lantern.
  const ring = (n: number, r: number, y: number): V => [
    -148 + Math.cos((n * Math.PI) / 4) * r,
    y,
    111 + Math.sin((n * Math.PI) / 4) * r,
  ]
  for (let i = 0; i < 8; i++) {
    const a = ring(i, 6, 11),
      b = ring(i + 1, 6, 11)
    beam(a, ring(i, 6, 21), 0.52, 0x91281a)
    beam(ring(i, 6.33, 11), ring(i, 6.33, 21), 0.13, 0xff5f21, true)
    glass.quad(a, b, ring(i + 1, 6, 20), ring(i, 6, 20), 0xffb569)
    for (let k = 1; k <= 6; k++) {
      const start = ring(i, 6.25, 12.9),
        end = ring(i + 1, 6.25, 12.9)
      const x = start[0] + ((end[0] - start[0]) * k) / 7,
        z = start[2] + ((end[2] - start[2]) * k) / 7
      beam([x, 12.86, z], [x, 19.25, z], 0.083, k % 3 ? 0xaf2820 : 0xff4e13, true)
    }
    for (const y of [11, 12.6, 19.5, 20.3]) beam(ring(i, 6.24, y), ring(i + 1, 6.24, y), 0.165, 0xff8b29, true)
    for (const [r, y] of [
      [8, 10.8],
      [9.4, 20.5],
    ]) {
      const edge = (k: number, t: number): V => {
        const p = ring(i, r * (1 - 0.91 * t), y + 5 * t * t + 1.4 * t),
          q = ring(i + 1, r * (1 - 0.91 * t), y + 5 * t * t + 1.4 * t)
        return [
          p[0] + (q[0] - p[0]) * k,
          p[1] + (1 - t) ** 2 * (2 * k - 1) ** 4 * 1.5,
          p[2] + (q[2] - p[2]) * k,
        ]
      }
      for (let k = 0; k < 6; k++) {
        const u = k / 6,
          v = (k + 1) / 6
        beam(edge(u, 0), edge(v, 0), 0.2, 0xff6e20, true)
        for (let m = 0; m < 4; m++)
          roof.quad(edge(u, m / 4), edge(v, m / 4), edge(v, (m + 1) / 4), edge(u, (m + 1) / 4), 0x31232b)
      }
    }
  }
  // Soft spill is projected onto the pedestrian paving in a single batch.
  const spill = new Batch(),
    tex = canvas(128, 128)
  const radial = tex.createRadialGradient(64, 64, 0, 64, 64, 64)
  radial.addColorStop(0, '#ffffffd1')
  radial.addColorStop(0.45, '#ffffff69')
  radial.addColorStop(1, '#ffffff00')
  tex.fillStyle = radial
  tex.fillRect(0, 0, 128, 128)
  const pool = (x: number, z: number, w: number, h: number, tint: number) =>
    spill.quad([x - w, 0.045, z + h], [x + w, 0.045, z + h], [x + w, 0.045, z - h], [x - w, 0.045, z - h], tint)
  pool(-112.5, 94, 9, 11, 0xffbc6a)
  // One text atlas and one emissive draw for the shop fronts.
  const names = ['湘江剧场', '老街米粉', '星城夜市', '茶馆', '湘绣', '糖油粑粑', '岳麓书局', '剁椒鱼头']
  const colors = ['#f33239', '#fbba26', '#05a5ac', '#fb4357', '#293b61', '#e45027', '#c02f54', '#267e92']
  names.forEach((name, id) => {
    const x = id * 256
    atlas.fillStyle = colors[id]
    atlas.fillRect(x, 0, 256, 1024)
    atlas.strokeStyle = '#fff5c3'
    atlas.lineWidth = 5
    atlas.strokeRect(x + 14, 14, 228, 996)
    atlas.font = 'bold 176px serif'
    atlas.fillStyle = id === 1 ? '#372131' : '#ffffdb'
    atlas.textAlign = 'center'
    Array.from(name).forEach((n, k) => atlas.fillText(n, x + 128, 576 + 208 * (k - (name.length - 1) / 2)))
  })
  for (const side of [-1, 1]) {
    for (let i = 0; i < 10; i++) {
      const id = (i * 3 + (side > 0 ? 2 : 5)) % 8,
        z = side > 0 ? 101 + i * 7.4 : 110 + i * 6
      const x = (side > 0 ? -95.7 : -142.3) + side * Math.sin(i * 2.8 + side) * 1.58,
        h = 6.7 + ((i * 7 + 3) % 9),
        w = h / (3.6 + (i % 3) * 0.45),
        y = 4.85 + (i % 3) * 1.09
      const front = side > 0 ? -96.1 : -141.4
      // Continuous valance, trusses, sign supports and rows of suspended lanterns.
      const lamp = i % 3 === 1 ? 0x38ccdf : i % 3 === 2 ? 0xff4062 : 0xffaf4c
      blocks.add(front, 3.92, z, 3.2, 0.24, 6.9, 0x372332)
      for (const h of [3.82, 4.68]) lights.add(front - side * 1.59, h, z, 0.13, 0.082, 6.82, lamp)
      blocks.add(front - side * 1.47, 4.23, z, 0.17, 0.95, 6.9, 0x64252c)
      for (let k = -2; k <= 2; k++) {
        const a = front - side * 1.64,
          b = z + k * 1.22
        blocks.add(a, 3.68, b, 0.065, 0.57, 0.065, 0x332329)
        lights.add(a, 3.27, b, 0.44, 0.71, 0.44, k % 2 ? 0xff6943 : 0xffd083)
        blocks.add(a, 2.85, b, 0.16, 0.17, 0.16, 0x973521)
        lights.add(a, 4.2, b, 0.085, 0.092, 0.81, 0xffdfb6)
      }
      pool(front - side * 4, z, 11, 6.4, lamp)
      if (i % 2 === 0) pool(-120 + side * 9, z, 5.2, 6.3, lamp)
      blocks.add(x, y + h / 2, z, w + 0.25, h + 0.25, 0.58, 0x46251c)
      for (const t of [0.11, 0.77]) blocks.add(x + side * 2.7, y + h * t, z, 5.78, 0.21, 0.22, 0x41352d)
      lights.add(x - side * (w * 0.5 + 0.16), y + h * 0.5, z, 0.09, h, 0.65, lamp)
      signs.quad(
        [x + w / 2, y, z - 0.32],
        [x - w / 2, y, z - 0.32],
        [x - w / 2, y + h, z - 0.32],
        [x + w / 2, y + h, z - 0.32],
        0xffffff,
        0.124,
        1,
        id / 8 + 0.0005,
      )
      lights.add(x + side * 1.35, 4.43, z, 1.6, 0.13, 6.6, i % 2 ? 0xff6a38 : 0xffc64d)
    }
  }
  scene.add(
    spill.mesh(
      new T.MeshBasicMaterial({
        map: map(tex),
        vertexColors: true,
        blending: T.AdditiveBlending,
        transparent: true,
        opacity: 0.29,
        depthWrite: false,
      }),
      false,
      false,
    ),
    glass.mesh(
      new T.MeshStandardMaterial({
        side: T.DoubleSide,
        vertexColors: true,
        transparent: true,
        opacity: 0.39,
        depthWrite: false,
        roughness: 0.24,
        metalness: 0.28,
      }),
      false,
    ),
    roof.mesh(new T.MeshStandardMaterial({ side: T.DoubleSide, vertexColors: true })),
    signs.mesh(new T.MeshBasicMaterial({ map: map(atlas), side: T.DoubleSide }), false),
  )
}
