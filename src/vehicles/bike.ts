import * as T from 'three/webgpu'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { scene } from '../render/render'
import { canvas, map } from '../render/atlas'
import type { Simulation } from '../physics/physics'
import type { Pt } from '../geo/geo'

import { code } from './code'
const g = canvas(code.length * 10, code.length * 10)
g.fillStyle = 'white'
g.fillRect(0, 0, g.canvas.width, g.canvas.height)
g.fillStyle = 'black'
code.forEach((r, y) =>
  [...r].forEach((c, x) => {
    if (c === '1') g.fillRect(x * 10, y * 10, 10, 10)
  }),
)
export const ticket = g.canvas.toDataURL()
export async function readTicket() {
  const { default: decode } = await import('jsqr')
  const { width, height } = g.canvas
  return (
    decode(g.getImageData(0, 0, width, height).data, width, height, { inversionAttempts: 'dontInvert' })
      ?.data === 'XIANG:BIKE:CS01'
  )
}
export function scooter() {
  const frame = new T.Group(),
    fork = new T.Group(),
    wheels = [new T.Group(), new T.Group()]
  scene.add(frame)
  frame.add(fork, wheels[0])
  fork.add(wheels[1])
  fork.position.z = -0.56
  const black = new T.MeshStandardMaterial({ color: 0x1a2029, roughness: 0.75 })
  const alloy = new T.MeshStandardMaterial({ color: 0xa5b4ba, roughness: 0.26, metalness: 0.74 })
  const paint = new T.MeshPhysicalMaterial({
    color: 0xffc400,
    roughness: 0.29,
    metalness: 0.21,
    clearcoat: 0.65,
  })
  const red = new T.MeshBasicMaterial({ color: 0xff3622 }),
    lamp = new T.MeshBasicMaterial({ color: 0xfffbd9 })
  function mesh(p: T.Group, geo: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) {
    const part = new T.Mesh(geo, m)
    part.position.set(x, y, z)
    p.add(part)
    return part
  }
  function box(p: T.Group, m: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    return mesh(p, new RoundedBoxGeometry(w, h, d, 1, 0.028), m, x, y, z)
  }
  function rod(p: T.Group, m: T.Material, a: number[], b: number[], r: number) {
    const start = new T.Vector3(...a),
      end = new T.Vector3(...b),
      center = start.clone().lerp(end, 0.5)
    const part = mesh(
      p,
      new T.CylinderGeometry(r, r, start.distanceTo(end), 9),
      m,
      center.x,
      center.y,
      center.z,
    )
    part.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), end.sub(start).normalize())
  }
  wheels.forEach((p, i) => {
    p.position.set(0, 0.325, i ? 0 : 0.56)
    for (const [r, t, m] of [
      [0.251, 0.05, black],
      [0.199, 0.016, alloy],
      [0.17, 0.009, paint],
    ] as const)
      mesh(p, new T.TorusGeometry(r, t, 9, 36), m, 0, 0, 0).rotation.y = Math.PI / 2
    rod(p, black, [-0.075, 0, 0], [0.075, 0, 0], i ? 0.044 : 0.104)
    for (let n = 0; n < 12; n++) {
      const a = (n * Math.PI) / 6
      rod(p, alloy, [0, 0, 0], [0, 0.197 * Math.cos(a), 0.197 * Math.sin(a)], 0.009)
    }
    mesh(
      i ? fork : frame,
      new T.TorusGeometry(0.332, 0.031, 7, 26, Math.PI * 0.91),
      paint,
      0,
      0.325,
      i ? 0 : 0.56,
    ).rotation.set(0.09, Math.PI / 2, 0)
  })
  for (const s of [-1, 1]) {
    rod(frame, black, [s * 0.077, 0.325, 0.56], [s * 0.098, 0.218, 0.107], 0.035)
    rod(frame, alloy, [s * 0.077, 0.345, 0.55], [s * 0.1, 0.7, 0.335], 0.017)
    rod(fork, alloy, [s * 0.072, 0.32, 0], [s * 0.057, 0.811, 0.115], 0.023)
    rod(fork, black, [0, 1.09, 0.146], [s * 0.324, 1.12, 0.24], 0.021)
    rod(fork, black, [s * 0.229, 1.112, 0.215], [s * 0.334, 1.12, 0.247], 0.033)
    box(frame, paint, s * 0.157, 0.234, -0.045, 0.046, 0.071, 0.451)
  }
  box(frame, black, 0, 0.232, -0.03, 0.328, 0.103, 0.5)
  box(frame, paint, 0, 0.464, 0.218, 0.306, 0.468, 0.302).rotation.x = 0.12
  box(frame, black, 0, 0.566, 0.235, 0.324, 0.093, 0.315)
  rod(frame, paint, [0, 0.221, -0.249], [0, 0.87, -0.458], 0.072)
  rod(frame, alloy, [0, 0.66, 0.23], [0, 0.82, 0.255], 0.041)
  box(frame, black, 0, 0.81, 0.262, 0.291, 0.112, 0.395)
  box(frame, paint, 0, 0.716, 0.593, 0.31, 0.086, 0.39)
  box(frame, red, 0, 0.71, 0.794, 0.202, 0.056, 0.036)
  box(frame, black, 0, 0.619, 0.773, 0.186, 0.168, 0.028)
  mesh(frame, new T.PlaneGeometry(0.151, 0.151), new T.MeshBasicMaterial({ map: map(g) }), 0, 0.62, 0.791)
  rod(fork, paint, [0, 0.642, 0.072], [0, 1.092, 0.144], 0.043)
  box(fork, paint, 0, 1.043, 0.102, 0.23, 0.156, 0.168)
  box(fork, lamp, 0, 1.046, 0.017, 0.154, 0.094, 0.032)
  box(fork, black, 0, 0.736, -0.129, 0.395, 0.026, 0.258)
  for (const y of [0.764, 0.828, 0.908]) {
    for (const s of [-1, 1]) {
      rod(fork, black, [s * 0.192, y, 0.003], [s * 0.192, y, -0.252], 0.011)
      rod(fork, black, [s * 0.19, 0.73, -0.248], [s * 0.19, 0.914, -0.248], 0.01)
    }
    rod(fork, black, [-0.192, y, -0.249], [0.192, y, -0.249], 0.01)
  }
  for (const group of [frame, fork, ...wheels]) {
    const bins = new Map<T.Material, T.BufferGeometry[]>()
    for (const part of [...group.children]) {
      if (!(part instanceof T.Mesh)) continue
      part.updateMatrix()
      const geo = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry
      geo.applyMatrix4(part.matrix)
      if (!bins.has(part.material)) bins.set(part.material, [])
      bins.get(part.material)!.push(geo)
      group.remove(part)
    }
    for (const [m, parts] of bins) {
      const a = mesh(group, mergeGeometries(parts), m, 0, 0, 0)
      a.castShadow = true
      a.receiveShadow = true
    }
  }
  const ring = new T.Mesh(
    new T.RingGeometry(1.14, 1.29, 56),
    new T.MeshBasicMaterial({ color: 0x63f7ce, transparent: true, opacity: 0.88, depthWrite: false }),
  )
  ring.rotation.x = -Math.PI / 2
  scene.add(ring)
  return (
    s: Simulation['state'],
    at: Pt,
    yaw: number,
    dt: number,
    target: Pt | undefined,
    light: boolean,
    parked: { at: Pt; yaw: number },
  ) => {
    ring.visible = !!target
    if (target) ring.position.set(target[0], 0.084, target[1])
    const p = s.bike ? at : parked.at
    frame.position.set(p[0], 0.016, p[1])
    frame.rotation.order = 'YXZ'
    frame.rotation.y = s.bike ? -yaw : -parked.yaw
    frame.rotation.z = s.bike ? -s.turn * Math.min(0.128, Math.abs(s.speed) * 0.021) : 0
    lamp.color.setScalar(s.bike && light ? 4 : 0.25)
    fork.rotation.y = s.bike ? -s.turn * 0.49 : 0
    if (s.bike) for (const w of wheels) w.rotation.x -= (s.speed * dt) / 0.298
  }
}
