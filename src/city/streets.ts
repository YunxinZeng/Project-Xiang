import * as T from 'three/webgpu'
import { Batch, Instances } from '../render/batch'
import { scene, night } from '../render/render'
import { sign } from './city'
import { signMat, canvas, map } from '../render/atlas'
import { canopy } from './foliage'
import { ultra } from '../packs/runtime'
import { rng } from '../geo/geo'

const grey = 0x3c4852
// The central islands and gantries are authored in the local metre frame.
export function streetLife(
  obstacle: import('../physics/physics').Simulation['obstacle'],
  city: import('../geo/geo').City,
) {
  const frame = new Instances(),
    color = new Instances(),
    lit = new Instances(),
    stripe = new Batch(),
    panels = new Batch(),
    planter = new Instances(),
    leaves = new Instances(),
    blooms = new Instances()
  const random = rng(8836),
    sphere = new T.IcosahedronGeometry(1, ultra ? 1 : 0)
  const foliage = new T.MeshStandardMaterial({ roughness: 0.82, vertexColors: true, side: T.DoubleSide })
  const mat = new T.MeshStandardMaterial({ roughness: 0.6, metalness: 0.18 })
  const lights = new T.MeshBasicMaterial({ color: new T.Color(2.4, 2.4, 2.4) })
  const globe = new T.SphereGeometry(1, 10, 8)
  const lamp = canvas(128, 128)
  const glow = lamp.createRadialGradient(64, 64, 0, 64, 64, 64)
  glow.addColorStop(0, '#fff2baec')
  glow.addColorStop(0.24, '#ffc87955')
  glow.addColorStop(1, '#ff782500')
  lamp.fillStyle = glow
  lamp.fillRect(0, 0, 128, 128)
  const glowMat = new T.MeshBasicMaterial({
    map: map(lamp),
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const pools = new Instances()
  // Huangxing Rd centre median follows the space between OSM carriageways.
  function mid(z: number) {
    return z < -160 ? -116.4 - (z + 160) * 0.022 : -118.1 - (z + 85) * 0.017
  }
  for (let z = -305; z < 29; z += 2.55) {
    const x = mid(z)
    frame.add(x, 0.145, z, 1.74, 0.29, 2.58, 0x8c8580, -0.018)
    frame.add(x, 0.39, z, 1.54, 0.29, 2.58, 0x29482f, -0.018)
    if (ultra) {
      // Recessed joints, coping and reflector strips along the existing median.
      for (const sign of [-1, 1]) {
        frame.add(x + sign * 0.809, 0.293, z, 0.114, 0.068, 2.529, 0xb6b5a9, -0.018)
        frame.add(x + sign * 0.868, 0.144, z, 0.012, 0.158, 0.192, 0xd7b05b, -0.018)
      }
      frame.add(x, 0.166, z + 1.269, 1.743, 0.249, 0.012, 0x584e47, -0.018)
    }
    for (let k = 0; k < 8; k++) {
      const px = x + random() - 0.5,
        pz = z + random() * 2.6 - 1.3
      const h = 0.24 + random() * 0.28,
        yaw = random()
      if (ultra) {
        const green = [0x446537, 0x557139, 0x536b31, 0x385938][k % 4]
        planter.add(px, 0.54, pz, 0.399, h * 0.7, 0.427, 0x294722, yaw)
        leaves.add(px, 0.531, pz, 0.517, h, 0.536, green, yaw * 6.28)
        if (k % 3 !== 0)
          blooms.add(px, 0.519 + h * 1.05, pz, 0.139, 0.113, 0.144, k % 2 ? 0xe54559 : 0xff906c, yaw * 6.28)
      } else {
        planter.add(px, 0.55, pz, 0.52, h, 0.58, k % 2 ? 0x3b5b31 : 0x586b33, yaw)
        planter.add(px, 0.865, pz, 0.14, 0.1, 0.14, k % 2 ? 0xb93243 : 0xff8462)
      }
    }
    frame.add(x, 0.83, z, 0.062, 0.96, 0.062, grey)
    for (const y of [1, 1.25]) frame.add(x, y, z, 0.072, 0.062, 2.59, 0x858783, -0.018)
    lit.add(x, 1.33, z, 0.092, 0.067, 0.092, 0xffbf64)
  }
  for (const z of [-277, -208, -121, -54, 14]) {
    const x = mid(z)
    frame.add(x, 5.24, z, 0.212, 10.46, 0.212, grey)
    for (const s of [-1, 1]) {
      frame.add(x + 1.28 * s, 10.6, z, 2.9, 0.15, 0.18, grey, 0, 0.22 * s)
      lit.add(x + 2.65 * s, 10.84, z, 1.13, 0.11, 0.47, 0xffe5bd)
      pools.add(x + 2.65 * s, 10.85, z, 4.1, 4.1, 1, 0xffffff)
      // Paired red lanterns with gilt collars and tassels.
      for (let i = 0; i < 2; i++) {
        const y = 8.39 - i * 0.95
        color.add(x + s * 0.78, y, z, 0.42, 0.51, 0.42, 0xbb281b)
        lit.add(x + s * 0.78, y - 0.47, z, 0.28, 0.082, 0.28, 0xffaa49)
        lit.add(x + s * 0.78, y + 0.47, z, 0.29, 0.08, 0.29, 0xffb357)
      }
      frame.add(x + s * 0.78, 6.52, z, 0.13, 0.94, 0.13, 0xc02e19)
    }
    frame.add(x, 8.99, z, 2, 0.13, 0.1, grey)
  }
  // Surface direction markings.
  for (const z of [-235, -114, -51, 8]) {
    for (const dx of [-3.35, 0, 3.35]) {
      const x = (z < -160 ? -124.3 : -125.6 - (z + 104) * 0.016) + dx
      stripe.strip(x, z, 0, 1, 0.2, 3.9, 0.057, 0xf5f4e9)
      for (const s of [-1, 1])
        stripe.strip(x + s * 0.39, z + 1.51, 0.51 * s, -0.86, 0.21, 1.72, 0.057, 0xf5f4e9)
    }
  }
  const signalRed = new T.MeshBasicMaterial(),
    signalGreen = new T.MeshBasicMaterial(),
    bulbs = [new Instances(), new Instances()]
  for (const z of [-327, 34]) {
    const x = z > 0 ? -135 : -127
    obstacle(x, z, 0.36, 0.36, 0, 7.3)
    frame.add(x, 3.67, z, 0.32, 7.3, 0.33, grey)
    frame.add(x + 5.5, 7.16, z, 11.26, 0.25, 0.27, grey)
    frame.add(x + 5.4, 6.46, z, 2.3, 0.93, 0.37, 0x19242e)
    for (let i = 0; i < 3; i++) {
      const u = x + 4.72 + i * 0.68
      frame.add(u, 6.47, z - 0.25, 0.541, 0.56, 0.29, 0x11191f)
      if (i !== 1) bulbs[i === 2 ? 0 : 1].add(u, 6.47, z - 0.42, 0.218, 0.218, 0.079, 0xffffff)
      else color.add(u, 6.47, z - 0.42, 0.218, 0.218, 0.079, 0x735433)
    }
    sign(panels, z > 0 ? 20 : 22, x + 1.86, 5.32, z - 0.16, -1, 0, 3.69, 1.71)
    sign(panels, z > 0 ? 20 : 22, x + 1.86, 5.32, z + 0.16, 1, 0, 3.69, 1.71)
  }
  const podium = city.buildings.find((b) => b.id === 527545435)
  if (podium && !podium.modified) {
    // Podium marquee and fins at the west entrance.
    frame.add(-78.36, 7.76, -39, 8.3, 0.5, 35.5, 0x504435)
    lit.add(-82.56, 7.68, -39, 0.19, 0.2, 35.5, 0xffbc62)
    for (const z of [-54, -47, -41, -34, -24]) {
      frame.add(-81, 3.91, z, 0.44, 7.7, 0.44, 0xc6a775)
      obstacle(-81, z, 0.46, 0.46, 0, 7.7)
    }
    frame.add(-80.83, 19.97, -44, 2.4, 22, 21.6, 0x101725)
    sign(panels, 25, -82.12, 10, -44, 0, 1, 21.2, 20)
    for (let i = 0; i < 26; i++) {
      const z = -55 + i * 1.3,
        y = 35 + Math.sin(i * 0.28) * 1.19
      frame.add(-80.6, y, z, 3.2, 4.2, 0.41, 0xdfb785)
      lit.add(-82.26, y, z, 0.11, 4.15, 0.09, 0xffb761)
    }
    // Repeated roof vents and uplights on the measured IFS podium.
    for (let x = -45; x < 280; x += 24)
      for (let z = -80; z < 7; z += 27) {
        // The playable roof terrace and tower footprints supersede the generic vent grid.
        if ((x < -28 && z > -72 && z < -16) || (x >= 116 && x <= 183 && z >= -12) || (x >= 234 && z <= -41))
          continue
        frame.add(x, 60.93, z, 6.4, 1.85, 8.45, 0x899095)
        for (let i = 0; i < 6; i++) frame.add(x, 61.98, z - 3.2 + i * 1.25, 6, 0.21, 0.58, 0x404e51)
      }
  }
  for (const [x, z, h] of [
    [149.5, 16, 452],
    [264.5, -67, 315],
  ]) {
    if (city.buildings.find((b) => b.id === (h === 452 ? 527545453 : 527545451))?.modified) continue
    frame.add(x, h + 1.2, z, 24, 2.4, 23, 0x535965)
    for (const i of [-1, 1])
      for (const j of [-1, 1]) lit.add(x + i * 11, h + 2.6, z + j * 10, 0.65, 1, 0.68, 0xff1616)
    sign(panels, 25, x, h - 49, z + (h === 452 ? 21.63 : 22.92), 1, 0, 23, 13)
  }
  const box = new T.BoxGeometry()
  const group = new T.Group()
  group.add(
    frame.mesh(mat, box),
    lit.mesh(lights, box, false),
    color.mesh(mat, globe),
    stripe.mesh(new T.MeshStandardMaterial({ vertexColors: true }), false),
    panels.mesh(signMat, false),
    planter.mesh(mat, sphere, false),
    bulbs[0].mesh(signalRed, globe, false),
    bulbs[1].mesh(signalGreen, globe, false),
    pools.mesh(glowMat, new T.PlaneGeometry(), false),
  )
  if (ultra) group.add(leaves.mesh(foliage, canopy(false), false), blooms.mesh(foliage, canopy(true), false))
  scene.add(group)
  return function signals(t: number) {
    const red = t % 28 > 19
    signalRed.color.setRGB(red ? 6 : 0.13, 0.008, 0.003)
    signalGreen.color.setRGB(0.002, red ? 0.13 : 4, red ? 0.04 : 1.8)
    glowMat.opacity = 0.22 + 0.52 * night.value
    return red
  }
}
