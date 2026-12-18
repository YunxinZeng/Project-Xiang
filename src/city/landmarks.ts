import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import * as T from 'three/webgpu'
import { Instances, Batch } from '../render/batch'
import { scene } from '../render/render'
import { canvas, map } from '../render/atlas'
import { foliage, crown } from './trees'
import { rng, type City } from '../geo/geo'
import type { Simulation } from '../physics/physics'

export async function landmarks(obstacle: Simulation['obstacle'], city: City) {
  const frame = new Instances(),
    light = new Instances(),
    fol = new Instances(),
    round = new Instances()
  const names = canvas(1024, 1024),
    rand = rng(9011)
  for (const [i, n] of ['坡 子 街', '五 一 广 场', '黄兴南路步行商业街', '五一广场站　②'].entries()) {
    const g = names,
      y = i * 256
    g.fillStyle = ['#361f1c', '#1a3833', '#501d17', '#1a374c'][i]
    g.fillRect(0, y, 1024, 256)
    g.lineWidth = 8
    g.strokeStyle = '#e7bb73'
    g.strokeRect(17, y + 17, 990, 222)
    g.fillStyle = i === 3 ? '#f4f7fc' : '#ffdc91'
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.font = 'bold 136px KaiTi, STKaiti, serif'
    g.fillText(n, 512, y + 130, 920)
  }
  const boards = new Batch()
  function board(id: number, x: number, y: number, z: number, w: number, h: number, dx: number, dz: number) {
    const a = (w * dx) / 2,
      b = (w * dz) / 2
    boards.quad(
      [x - a, y, z - b],
      [x + a, y, z + b],
      [x + a, y + h, z + b],
      [x - a, y + h, z - b],
      0xffffff,
      0.99,
      0.244,
      0.005,
      0.753 - id * 0.25,
    )
  }
  // Pozi Street gate. Alternating stepped eaves, timber posts and lanterns.
  const clay = 0x712e21,
    stone = 0x908276,
    brass = 0xb68c55,
    ink = 0x202934
  for (const s of [-1, 1])
    for (const r of [4.3, 7.7]) {
      const z = 238.9 + s * r,
        h = r < 5 ? 7.9 : 5.7
      frame.add(-151, h / 2, z, 0.58, h, 0.58, clay)
      frame.add(-151, 0.58, z, 1.06, 1.16, 1.06, stone)
      obstacle(-151, z, 1.06, 1.06)
      for (let i = 0; i < 4; i++)
        frame.add(-151, h - i * 0.28, z, 0.8 + i * 0.14, 0.18, 0.74 + i * 0.24, i % 2 ? brass : clay)
      for (const t of [-1, 1]) {
        const x = -151 + t * 0.84
        round.add(x, h - 1.44, z, 0.41, 0.55, 0.41, 0xe12515)
        light.add(x, h - 1.96, z, 0.21, 0.12, 0.21, 0xffb243)
        frame.add(x, h - 2.22, z, 0.12, 0.52, 0.12, clay)
      }
    }
  function eave(z0: number, y: number, w: number) {
    frame.add(-151, y - 0.55, z0, 1.33, 0.74, w, clay)
    for (let i = 0; i < 32; i++) {
      const z = ((i - 15.5) / 32) * w
      const h = y + 0.71 * ((2 * z) / w) ** 6
      for (const side of [-1, 1]) {
        frame.add(-151 + side * 0.74, h, z0 + z, 1.8, 0.19, w / 31, ink, 0, -side * 0.29)
        frame.add(-151 + side * 1.58, h - 0.23, z0 + z, 0.13, 0.11, w / 31, brass)
        light.add(-151 + side * 1.49, h - 0.31, z0 + z, 0.045, 0.045, w / 31, 0xffab43)
      }
    }
  }
  eave(238.9, 8.22, 11.4)
  eave(232.46, 6.2, 5.66)
  eave(245.34, 6.2, 5.66)
  frame.add(-151, 6.89, 238.9, 1.16, 1.8, 8.81, clay)
  board(0, -150.27, 6, 238.9, 5.61, 1.99, 0, -1)
  board(0, -151.73, 6, 238.9, 5.61, 1.99, 0, 1)
  for (let j = 0; j < 7; j++) {
    const x = -163 - j * 13,
      z = 238.22 - j * 0.8
    for (const s of [-1, 1]) {
      frame.add(x, 2.81, z + 6 * s, 0.1, 5.65, 0.1, ink)
      obstacle(x, z + 6 * s, 0.14, 0.14, 0, 5.65)
    }
    for (let k = -4; k <= 4; k++) {
      const y = 4.6 + 0.056 * k * k
      frame.add(x, y, z + k * 1.26, 0.038, 0.037, 1.28, ink)
      round.add(x, y - 0.32, z + k * 1.26, 0.21, 0.275, 0.21, 0xe8481d)
      light.add(x, y - 0.62, z + k * 1.26, 0.11, 0.05, 0.11, 0xffad39)
    }
  }
  // Huangxing pedestrian entrance, bronze figure on a plinth and planted avenue.
  frame.add(-121, 6.85, 126, 21, 1.95, 0.61, 0x4e291b)
  board(2, -121, 5.96, 125.64, 16, 1.79, -1, 0)
  for (const s of [-1, 1]) {
    frame.add(-121 + 9.8 * s, 3.58, 126, 0.51, 7.15, 0.61, clay)
    obstacle(-121 + 9.8 * s, 126, 0.51, 0.61)
  }
  const monument = (await new GLTFLoader().loadAsync(import.meta.env.BASE_URL + 'people/huangxing.glb')).scene
  monument.rotation.y = Math.PI
  monument.position.set(-109.2, 2.8, 83.68)
  monument.traverse((o) => {
    o.castShadow = true
    o.receiveShadow = true
  })
  // Give the cast bronze a warm, localized upward wash, including on wet evenings.
  const uplight = new T.PointLight(0xffe4be, 72, 11, 2)
  uplight.position.set(-108.7, 5.4, 79.6)
  scene.add(monument, uplight)
  for (const [y, w, h, color] of [
    [0.1, 4.8, 0.2, stone],
    [0.29, 4.12, 0.18, stone],
    [0.47, 3.53, 0.18, 0x59514a],
    [1.56, 2.85, 2, 0x594944],
    [2.6, 3.05, 0.11, 0x78665b],
    [2.72, 2.47, 0.16, 0x3e342b],
  ]) {
    frame.add(-109.2, y, 83.68, w, h, w, color)
    obstacle(-109.2, 83.68, w, w, 0, h, y - h / 2)
  }
  const inscription = canvas(256, 512)
  inscription.fillStyle = '#56443c'
  inscription.fillRect(0, 0, 256, 512)
  inscription.fillStyle = '#ebce90'
  inscription.textAlign = 'center'
  inscription.font = 'bold 176px serif'
  inscription.fillText('黄', 128, 215)
  inscription.fillText('兴', 128, 423)
  const plaque = new T.Mesh(
    new T.PlaneGeometry(0.83, 1.66),
    new T.MeshStandardMaterial({ map: map(inscription) }),
  )
  plaque.position.set(-109.2, 1.56, 82.249)
  plaque.rotation.y = Math.PI
  scene.add(plaque)
  obstacle(-109.2, 83.68, 2.5, 1.55, 0, 5.7, 2.8)
  obstacle(-57, -393, 23, 1.4, 0, 3.2)
  // Wuyi Square occupies the actual park outline. Paths and furniture are illustrative.
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 10; i++) {
      const x = -90 + j * 67,
        z = -406 - i * 16
      obstacle(x, z, 0.41, 0.41, 0, 5.66)
      frame.add(x, 2.81, z, 0.39, 5.66, 0.39, 0x533932)
      for (let k = 0; k < 12; k++)
        fol.add(
          x + rand() * 3.8 - 1.9,
          5.6 + rand() * 2.9,
          z + rand() * 3.8 - 1.9,
          1.91,
          1.83,
          1.91,
          0x65853d,
          rand() * 6.3,
        )
    }
  frame.add(-57, 0.025, -489, 11, 0.096, 198, 0xb5a799)
  frame.add(-57, 1.59, -393, 23, 3.2, 1.4, 0x685749)
  board(1, -57, 0.31, -392.27, 12, 2.62, 1, 0)
  for (let j = 0; j < 16; j++) {
    const a = (j * Math.PI) / 8,
      x = -56 + Math.cos(a) * 23,
      z = -450 + Math.sin(a) * 23
    obstacle(x, z, 1.14, 8.4, -a, 0.65)
    frame.add(x, 0.27, z, 1.14, 0.55, 8.4, stone, -a)
    light.add(x, 0.59, z, 0.08, 0.13, 7.9, 0xffca7c, -a)
  }
  // Wuyi Square exit 2. Preserve user-edited facilities. Ventilation and entrance share one shell.
  const exit = city.facilities?.find((f) => f.id === 12985710259 && f.k === 'metro')
  if (exit && !exit.modified) {
    const yaw = -Math.PI + 0.39,
      c = Math.cos(yaw),
      s = Math.sin(yaw)
    const pos = (u: number, v: number): [number, number] => [
      exit.p[0][0] - 6.8 + c * u + s * v,
      exit.p[0][1] - s * u + c * v,
    ]
    function piece(
      u: number,
      v: number,
      y: number,
      w: number,
      h: number,
      d: number,
      color: number,
      solid = false,
      glow = false,
    ) {
      const [x, z] = pos(u, v)
      ;(glow ? light : frame).add(x, y, z, w, h, d, color, yaw)
      if (solid) obstacle(x, z, w, d, yaw, h, y - h / 2)
    }
    piece(0, 0, 3.66, 4.57, 0.3, 7.84, 0x27353a, true)
    piece(0, 0, 3.847, 4.23, 0.096, 7.45, 0x89969a)
    piece(0, -2.68, 1.74, 4.08, 3.48, 2.06, 0x26373e, true)
    for (let i = 0; i < 19; i++) piece(0, -3.75, 0.43 + i * 0.147, 4.11, 0.068, 0.13, 0x839596)
    for (const side of [-1, 1]) {
      piece(side * 1.99, 0.9, 0.49, 0.21, 0.98, 5.2, 0x85857e, true)
      piece(side * 1.99, 0.9, 1.1, 0.108, 0.126, 5.2, 0xb5b9b3)
      for (const z of [-1.63, 1, 3.43]) piece(side * 1.99, z, 2.23, 0.147, 2.52, 0.169, 0x41515b, true)
      for (let i = 0; i < 20; i++) piece(side * 2.07, -2.68, 0.43 + i * 0.147, 0.128, 0.06, 2.08, 0x97a3a8)
      piece(side * 1.75, 0.87, 3.472, 0.091, 0.064, 5.3, 0xffebbe, false, true)
    }
    piece(0, 3.55, 2.941, 4.19, 1.02, 0.25, 0x172e3e, true)
    const [x, z] = pos(0, 3.695)
    board(3, x, 2.49, z, 4.04, 0.91, c, -s)
    piece(0, 3.69, 3.499, 4.11, 0.041, 0.08, 0xa9ebff, false, true)
  }
  const cube = new T.BoxGeometry(),
    solid = new T.MeshStandardMaterial({ roughness: 0.68, metalness: 0.16 })
  scene.add(
    frame.mesh(solid, cube),
    round.mesh(solid, new T.SphereGeometry(1, 12, 9)),
    light.mesh(new T.MeshBasicMaterial({ color: new T.Color(2.6, 2.6, 2.6) }), cube, false),
    fol.mesh(foliage, crown, false),
    boards.mesh(new T.MeshBasicMaterial({ map: map(names), side: T.DoubleSide }), false),
  )
}
